// ═══════════════════════════════════════════════════════════════════════════
// 🚀 PostAura Centralized AI Provider Router
// ═══════════════════════════════════════════════════════════════════════════
// Priority Routing: Primary (Groq: llama-3.3-70b-versatile) ➔ Fallback (Gemini: gemini-2.0-flash)
// High-grade SaaS resilient error classification, queue protection, and caching.
// ═══════════════════════════════════════════════════════════════════════════

import axios from "axios";
import { GoogleGenAI } from "@google/genai";
import { getAdminDb, FieldValue } from "./firebaseAdmin";
import dotenv from "dotenv";

dotenv.config();

// ── Types & Interfaces ──────────────────────────────────────────────────────
export type PriorityTier = "free" | "pro" | "teams";

export interface KeyStatus {
  key: string;
  maskedKey: string;
  provider: "groq" | "gemini";
  index: number;
  cooldownUntil: Date | null;
  permanentlyDisabled: boolean;
  successes: number;
  failures: number;
  totalRequests: number;
  totalLatencyMs: number;
  lastFailureTime: Date | null;
  lastFailureReason: string | null;
}

export interface RouterOptions {
  temperature?: number;
  maxTokens?: number;
}

interface PendingStats {
  successes: number;
  failures: number;
  totalRequests: number;
  totalLatencyMs: number;
  estimatedCostUsd: number;
  totalWords: number;
}

// ── Environment Parsing ─────────────────────────────────────────────────────
const GROQ_KEYS = (process.env.GROQ_API_KEYS || process.env.GROQ_API_KEY || "")
  .split(",")
  .map(k => k.trim())
  .filter(Boolean);

const GEMINI_KEYS = (process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "")
  .split(",")
  .map(k => k.trim())
  .filter(Boolean);

// Initialize Key Pools
const groqPool: KeyStatus[] = GROQ_KEYS.map((key, i) => ({
  key,
  maskedKey: maskApiKey(key),
  provider: "groq",
  index: i,
  cooldownUntil: null,
  permanentlyDisabled: false,
  successes: 0,
  failures: 0,
  totalRequests: 0,
  totalLatencyMs: 0,
  lastFailureTime: null,
  lastFailureReason: null,
}));

const geminiPool: KeyStatus[] = GEMINI_KEYS.map((key, i) => ({
  key,
  maskedKey: maskApiKey(key),
  provider: "gemini",
  index: i,
  cooldownUntil: null,
  permanentlyDisabled: false,
  successes: 0,
  failures: 0,
  totalRequests: 0,
  totalLatencyMs: 0,
  lastFailureTime: null,
  lastFailureReason: null,
}));

// Round-robin tracking indexes
let nextGroqIndex = 0;
let nextGeminiIndex = 0;

// ── Queue & Concurrency Limits (Priority Semaphore) ─────────────────────────
const MAX_CONCURRENT_GENERATIONS = Number(process.env.MAX_CONCURRENT_AI) || 25;
const MAX_QUEUE_SIZE = 100;
let currentConcurrent = 0;

interface QueuedRequest {
  tier: PriorityTier;
  resolve: () => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}
const waitingQueue: QueuedRequest[] = [];

// ── Telemetry & Aggregated Analytics Buffer ──────────────────────────────────
const statsBuffer = new Map<string, PendingStats>(); // keyed by provider ("groq" | "gemini")

// Start flushing stats every 60 seconds to Firestore
let statsFlushInterval: NodeJS.Timeout | null = null;
if (process.env.NODE_ENV !== "test") {
  statsFlushInterval = setInterval(flushStatsToFirestore, 60000);
  // Prevent node process from hanging on active intervals
  statsFlushInterval.unref?.();
}

// ── Core Router Implementation ──────────────────────────────────────────────

/**
 * Main completion entrypoint. Cycles through Groq, fails over to Gemini, handles retries/cooldowns.
 * Uses priority queuing to guarantee service quality under high concurrency (100 to 20,000+ users).
 */
export async function generateCompletion(
  prompt: string,
  tier: PriorityTier = "free",
  options: RouterOptions = {}
): Promise<string> {
  const isPaid = tier === "pro" || tier === "teams";

  // 1. Concurrency Queue Protection & Fair Scheduling
  if (currentConcurrent >= MAX_CONCURRENT_GENERATIONS) {
    if (waitingQueue.length >= MAX_QUEUE_SIZE && !isPaid) {
      console.warn(`[AI Router] Peak load queue full (${waitingQueue.length}/${MAX_QUEUE_SIZE}). Throttling free request.`);
      throw new Error("PostAura is experiencing exceptionally high AI traffic right now. Please try again in a few moments.");
    }

    const waitTimeoutMs = isPaid ? 20000 : 10000; // 20s for Pro/Teams, 10s for free

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        const index = waitingQueue.findIndex(q => q.resolve === resolve);
        if (index !== -1) {
          waitingQueue.splice(index, 1);
        }
        reject(new Error("PostAura AI generation timed out due to high platform demand. Please try again."));
      }, waitTimeoutMs);

      const item: QueuedRequest = { tier, resolve, reject, timer };

      if (isPaid) {
        // Priority insert: paid requests jump ahead of free requests in queue
        const firstFreeIndex = waitingQueue.findIndex(q => q.tier === "free");
        if (firstFreeIndex === -1) {
          waitingQueue.push(item);
        } else {
          waitingQueue.splice(firstFreeIndex, 0, item);
        }
      } else {
        waitingQueue.push(item);
      }
    });
  }

  currentConcurrent += 1;

  try {
    // 2. Iterate Groq keys, fall back to Gemini keys
    let result: string | null = null;
    const attemptedKeys = new Set<string>();

    // Step A: Attempt Groq Keys
    result = await attemptKeyPool(prompt, groqPool, "groq", attemptedKeys, tier, options);

    // Step B: Fallback to Gemini Keys if Groq fails
    if (!result) {
      console.warn("[AI Router] ⚠️ All Groq keys failed or cooled down. Fallback activated to Gemini!");
      result = await attemptKeyPool(prompt, geminiPool, "gemini", attemptedKeys, tier, options);
    }

    // Step C: All providers failed
    if (!result) {
      throw new Error("PostAura is experiencing high AI traffic right now. Please try again in a few moments.");
    }

    return result;
  } finally {
    currentConcurrent -= 1;
    // Release next in queue according to priority
    if (waitingQueue.length > 0) {
      const next = waitingQueue.shift();
      if (next) {
        clearTimeout(next.timer);
        next.resolve();
      }
    }
  }
}

/**
 * Attempts generation within a specific provider key pool.
 */
async function attemptKeyPool(
  prompt: string,
  pool: KeyStatus[],
  provider: "groq" | "gemini",
  attemptedKeys: Set<string>,
  tier: PriorityTier,
  options: RouterOptions
): Promise<string | null> {
  const isPaid = tier === "pro" || tier === "teams";
  const maxRetries = isPaid ? 2 : 0; // Free gets 0 retries on failure to failover instantly

  if (pool.length === 0) return null;

  for (let offset = 0; offset < pool.length; offset += 1) {
    const keyIndex = provider === "groq"
      ? (nextGroqIndex + offset) % pool.length
      : (nextGeminiIndex + offset) % pool.length;

    const keyStatus = pool[keyIndex];
    if (keyStatus.permanentlyDisabled) continue;
    if (attemptedKeys.has(keyStatus.key)) continue;

    // Check cooldown status
    if (keyStatus.cooldownUntil && keyStatus.cooldownUntil > new Date()) {
      continue;
    }

    // Advance round-robin tracker
    if (provider === "groq") {
      nextGroqIndex = (keyIndex + 1) % pool.length;
    } else {
      nextGeminiIndex = (keyIndex + 1) % pool.length;
    }

    attemptedKeys.add(keyStatus.key);

    // Call key with retry loop for temporary failures
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const startTime = Date.now();
      keyStatus.totalRequests += 1;

      try {
        if (attempt > 0) {
          const delay = Math.pow(2, attempt) * 500; // Exponential backoff: 1s, 2s
          console.log(`[AI Router] Retrying temporary failure on ${provider.toUpperCase()} Key ${keyStatus.index + 1} (Attempt ${attempt}/${maxRetries}) after ${delay}ms...`);
          await sleep(delay);
        }

        let content = "";
        if (provider === "groq") {
          content = await callGroqAPI(prompt, keyStatus.key, options);
        } else {
          content = await callGeminiSDK(prompt, keyStatus.key, options);
        }

        const latency = Date.now() - startTime;

        // Update Key Metrics
        keyStatus.successes += 1;
        keyStatus.totalLatencyMs += latency;
        keyStatus.cooldownUntil = null; // reset cooldown on success

        console.log(`[AI Router] [${provider.toUpperCase()}] Key ${keyStatus.index + 1} success | Latency: ${latency}ms`);

        // Record Analytics
        recordTelemetry(provider, true, latency, content);

        return content;
      } catch (err: any) {
        const errMsg = err.message || String(err);
        const status = err.response?.status ?? err.status ?? 0;

        keyStatus.failures += 1;
        keyStatus.lastFailureTime = new Date();
        keyStatus.lastFailureReason = `HTTP ${status}: ${errMsg}`;

        console.error(`[AI Router] [${provider.toUpperCase()}] Key ${keyStatus.index + 1} failed | HTTP ${status} | Error: ${errMsg.slice(0, 150)}`);

        // 3. Error Classification
        const isPermanent = status === 401 || status === 403 || /invalid.api.key|auth.failed|key.not.found|revoked/i.test(errMsg);

        if (isPermanent) {
          keyStatus.permanentlyDisabled = true;
          console.error(`[AI Router] ❌ Key ${keyStatus.index + 1} permanently disabled due to authentication failure.`);
          break; // Don't retry, skip to next key immediately
        }

        // Temporary overload / quota issues
        const isTemporary = status === 429 || status === 503 || /overloaded|resource_exhausted|quota|limit|unavailable/i.test(errMsg);

        if (isTemporary) {
          if (attempt === maxRetries) {
            // Apply cooldown (Free tier cooled down longer to prevent heavy thrashing)
            const cooldownMinutes = isPaid ? 5 : 15;
            keyStatus.cooldownUntil = new Date(Date.now() + cooldownMinutes * 60000);
            console.warn(`[AI Router] ⚠️ Key ${keyStatus.index + 1} temporary error limit reached. Cooling down for ${cooldownMinutes} minutes.`);
          }
          continue; // Retry standard backoff if attempts remain
        }

        // Standard network or unclassified error
        if (attempt === maxRetries) {
          keyStatus.cooldownUntil = new Date(Date.now() + 5 * 60000); // 5 min cooldown
        }
      }
    }
  }

  return null;
}

// ── API Call Wrappers ────────────────────────────────────────────────────────

/**
 * Standard HTTP call to Groq Endpoint (avoiding library bloat)
 */
async function callGroqAPI(prompt: string, apiKey: string, options: RouterOptions): Promise<string> {
  const response = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model: "qwen/qwen3.8-27b",
      messages: [{ role: "user", content: prompt }],
      temperature: options.temperature ?? 0.7,
      max_completion_tokens: options.maxTokens ?? 1024,
    },
    {
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 25000, // 25 seconds timeout
    }
  );

  const text = response.data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty response from Groq API");
  return text;
}

/**
 * Standard SDK call using GoogleGenAI package
 */
async function callGeminiSDK(prompt: string, apiKey: string, options: RouterOptions): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: prompt,
    config: {
      temperature: options.temperature ?? 0.7,
      maxOutputTokens: options.maxTokens ?? 1024,
    },
  });

  const text = response.text || "";
  if (!text) throw new Error("Empty response from Gemini SDK");
  return text;
}

// ── Telemetry & Analytics Aggregation ───────────────────────────────────────

/**
 * Records performance telemetry to the in-memory buffer.
 */
function recordTelemetry(provider: "groq" | "gemini", success: boolean, latencyMs: number, content: string) {
  const wordCount = content ? content.split(/\s+/).filter(Boolean).length : 0;
  const tokenEst = wordCount * 1.33; // standard approximation

  // Prices: Groq: $0.59 / million tokens; Gemini 2.0: $0.075 / million tokens
  const ratePerToken = provider === "groq" ? 0.59 / 1000000 : 0.075 / 1000000;
  const estimatedCost = tokenEst * ratePerToken;

  let providerStats = statsBuffer.get(provider);
  if (!providerStats) {
    providerStats = { successes: 0, failures: 0, totalRequests: 0, totalLatencyMs: 0, estimatedCostUsd: 0, totalWords: 0 };
    statsBuffer.set(provider, providerStats);
  }

  providerStats.totalRequests += 1;
  if (success) {
    providerStats.successes += 1;
  } else {
    providerStats.failures += 1;
  }
  providerStats.totalLatencyMs += latencyMs;
  providerStats.estimatedCostUsd += estimatedCost;
  providerStats.totalWords += wordCount;
}

/**
 * Periodically flushes buffered stats from memory to a single daily document in Firestore.
 */
export async function flushStatsToFirestore(): Promise<void> {
  if (statsBuffer.size === 0) return;

  const todayStr = new Date().toISOString().split("T")[0]; // "YYYY-MM-DD"
  const statsDocRef = getAdminDb().collection("ai_analytics").doc(todayStr);

  const updates: Record<string, any> = {};

  for (const [provider, stats] of statsBuffer.entries()) {
    if (stats.totalRequests === 0) continue;

    updates[provider] = {
      successes: FieldValue.increment(stats.successes),
      failures: FieldValue.increment(stats.failures),
      totalRequests: FieldValue.increment(stats.totalRequests),
      totalLatencyMs: FieldValue.increment(stats.totalLatencyMs),
      estimatedCostUsd: FieldValue.increment(parseFloat(stats.estimatedCostUsd.toFixed(6))),
      totalWords: FieldValue.increment(stats.totalWords),
    };

    // Reset buffer for this provider
    statsBuffer.set(provider, {
      successes: 0,
      failures: 0,
      totalRequests: 0,
      totalLatencyMs: 0,
      estimatedCostUsd: 0,
      totalWords: 0,
    });
  }

  try {
    await statsDocRef.set(updates, { merge: true });
    console.log(`[AI Router Analytics] Batched stats successfully flushed to Firestore: ai_analytics/${todayStr}`);
  } catch (err: any) {
    console.error("[AI Router Analytics] Failed to flush stats to Firestore:", err.message || err);
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function maskApiKey(key: string): string {
  if (!key) return "N/A";
  if (key.length <= 8) return "***";
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Export Key Pools for monitoring purposes
export function getRouterHealthStatus() {
  return {
    groq: groqPool.map(k => ({ ...k, key: undefined })),
    gemini: geminiPool.map(k => ({ ...k, key: undefined })),
    activeConcurrency: currentConcurrent,
    waitingQueueSize: waitingQueue.length
  };
}
