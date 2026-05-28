// ═══════════════════════════════════════════════════════════════════════════
// 🚀 AI Service: Google Gemini (Hybrid Free + Paid Rotation)
// ═══════════════════════════════════════════════════════════════════════════
// Free keys are loaded from GEMINI_API_KEY (comma-separated).
// Paid key is loaded from GEMINI_PAID_KEY and kept last in the pool.
// ═══════════════════════════════════════════════════════════════════════════

import { GoogleGenAI } from "@google/genai";
import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

// ── Multi-Key Configuration ───────────────────────────────────────────────
const pollinationsApiKey = process.env.POLLINATIONS_API_KEY;
const KEY_EXHAUSTION_WINDOW_MS = 23 * 60 * 60 * 1000;

// Parse free keys from GEMINI_API_KEY (comma-separated)
const rawFreeKeys = process.env.GEMINI_API_KEY || "";
const API_KEYS = rawFreeKeys
  .split(",")
  .map((k) => k.trim())
  .filter((k) => k.length > 0);

const PAID_KEY = process.env.GEMINI_PAID_KEY?.trim() || null;

const aiClients = API_KEYS.map((key) => new GoogleGenAI({ apiKey: key }));
const paidClient = PAID_KEY ? new GoogleGenAI({ apiKey: PAID_KEY }) : null;
const keyExhaustedAt = new Map<number, number>();

if (PAID_KEY) {
  console.log("✅ Gemini: Paid key loaded as emergency fallback");
} else {
  console.log("⚠️  Gemini: No paid key found. Running on free keys only.");
}

console.log(`
╔══════════════════════════════════╗
║     Gemini Key System Ready      ║
╠══════════════════════════════════╣
║ Free keys:  ${API_KEYS.length} loaded
║ Paid key:   ${PAID_KEY ? "Yes ✅" : "No ⚠️ "}
║ Model order: 1.5 → 2.0 → 2.5
║ Daily capacity: ${API_KEYS.length * 1500} req/day
╚══════════════════════════════════╝
`);

// Round-robin index for free keys only
let currentKeyIndex = 0;

function isKeyFresh(keyIndex: number): boolean {
  const exhaustedAt = keyExhaustedAt.get(keyIndex) ?? null;
  if (exhaustedAt === null) return true;
  return Date.now() - exhaustedAt >= KEY_EXHAUSTION_WINDOW_MS;
}

function markKeyExhausted(keyIndex: number): void {
  keyExhaustedAt.set(keyIndex, Date.now());
}

function getNextClient(usedKeys: Set<number>): { client: GoogleGenAI; keyIndex: number } | null {
  if (aiClients.length === 0) return null;

  for (let offset = 0; offset < aiClients.length; offset += 1) {
    const keyIndex = (currentKeyIndex + offset) % aiClients.length;
    if (usedKeys.has(keyIndex)) continue;
    if (!isKeyFresh(keyIndex)) continue;

    currentKeyIndex = (keyIndex + 1) % aiClients.length;
    return { client: aiClients[keyIndex], keyIndex };
  }

  return null;
}

// Models in priority order — optimized for free-tier limits
const MODELS = [
  "gemini-1.5-flash",
  "gemini-2.0-flash",
  "gemini-2.5-flash",
];

function isRetryableError(err: unknown): boolean {
  if (err && typeof err === "object" && "status" in err) {
    const status = (err as any).status;
    return status === 429 || status === 503;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|quota|rate.?limit/i.test(msg);
}

function isQuotaExhausted(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as any)?.status ?? (err as any)?.code ?? (err as any)?.httpCode ?? 0;
  return (
    code === 429 ||
    code === 503 ||
    /429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|quota|rate.?limit|overloaded|capacity|exceeded/i.test(msg)
  );
}

async function callWithRotationAndFallback(
  promptFn: (ai: GoogleGenAI, model: string) => Promise<string>,
  maxRetries = 0, // No retries — just rotate to next model/key instantly
): Promise<string> {
  if (aiClients.length === 0 && !paidClient) {
    throw new Error("AI service is not configured. GEMINI_API_KEY / GEMINI_PAID_KEY is missing.");
  }

  let lastError: any = null;
  const freeKeysAttempted = new Set<number>();

  async function runModelsForKey(client: GoogleGenAI, keyIndex: number, isPaid: boolean): Promise<string | null> {
    const paidIndex = API_KEYS.length;
    const displayIndex = isPaid ? "PAID" : `${keyIndex + 1}/${API_KEYS.length}`;

    for (const model of MODELS) {
      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        try {
          const result = await promptFn(client, model);
          if (!result) {
            throw new Error("Empty response from Gemini");
          }

          if (isPaid) {
            console.log(`[Gemini] PAID Key | ${model} ✓`);
          } else {
            console.log(`[Gemini] FREE Key ${displayIndex} | ${model} ✓`);
          }
          return result;
        } catch (err: any) {
          lastError = err;
          const errMsg = err instanceof Error ? err.message : String(err);
          const httpStatus = err?.status ?? err?.code ?? err?.httpCode ?? 0;
          console.error(`[Gemini] Key ${displayIndex} | ${model} | Error (${httpStatus}): ${errMsg.slice(0, 200)}`);

          if (isQuotaExhausted(err)) {
            markKeyExhausted(isPaid ? paidIndex : keyIndex);
            if (isPaid) {
              console.log("[Gemini] ❌ Paid key also failed. All options exhausted.");
            } else {
              console.log(`[Gemini] FREE Key ${displayIndex} quota exhausted → trying next...`);
            }
            return null;
          }

          // If the API returned a 4xx/5xx that isn't quota, skip to next model
          if (httpStatus >= 400 && httpStatus < 500) {
            console.log(`[Gemini] Key ${displayIndex} | ${model} | Client error ${httpStatus}, skipping model...`);
            break;
          }

          if (isRetryableError(err) && attempt < maxRetries) {
            continue;
          }
          break;
        }
      }
    }

    return null;
  }

  // Step 1: Free keys only (round-robin), skipping keys in 23h cooldown.
  while (freeKeysAttempted.size < aiClients.length) {
    const entry = getNextClient(freeKeysAttempted);
    if (!entry) {
      break;
    }

    freeKeysAttempted.add(entry.keyIndex);
    const result = await runModelsForKey(entry.client, entry.keyIndex, false);
    if (result) {
      return result;
    }
  }

  // Step 2: Paid fallback only after all free keys are exhausted/unavailable.
  const allFreeExhausted = aiClients.every((_, index) => !isKeyFresh(index));
  if (!allFreeExhausted) {
    // A free key may still be available but failed for non-quota reasons.
    if (lastError) throw lastError;
    throw new Error("Gemini request failed before fallback");
  }

  if (!paidClient) {
    console.log("[Gemini] ❌ All keys exhausted");
    throw new Error("quota: All free Gemini keys exhausted. Please try again tomorrow or upgrade to Pro for priority access.");
  }

  const paidIndex = API_KEYS.length;
  if (!isKeyFresh(paidIndex)) {
    console.log("[Gemini] ❌ All keys exhausted");
    throw new Error("quota: All free and paid Gemini keys are exhausted. Please try again tomorrow.");
  }

  console.log("[Gemini] ⚠️  All free keys exhausted. Using PAID key.");
  console.log("[Gemini] ⚠️  Using PAID fallback key");

  const paidResult = await runModelsForKey(paidClient, paidIndex, true);
  if (paidResult) {
    return paidResult;
  }

  console.log("[Gemini] ❌ All keys exhausted");
  if (lastError && isQuotaExhausted(lastError)) {
    throw new Error("quota: All free and paid Gemini keys are exhausted. Please try again tomorrow.");
  }
  if (lastError) throw lastError;
  throw new Error("All Gemini keys and models failed. Please try again later.");
}


export async function synthesizePost(
  topic: string,
  takeaway: string,
  audience: string,
  tone: string,
  voiceProfile?: any,
  hashtagCount = 5,
): Promise<string> {
  // Build voice instructions from profile
  let voiceInstructions = "";
  if (voiceProfile) {
    const parts: string[] = [];

    if (voiceProfile.prefersCasual) {
      parts.push("IMPORTANT: Write CASUALLY. Sound like a college student sharing with friends, not a corporate exec. Use simple words and short sentences.");
    }
    if (voiceProfile.prefersSpecific) {
      parts.push("IMPORTANT: Be VERY SPECIFIC. Use concrete details, numbers, names. Remove any generic advice that could apply to anyone.");
    }
    if (voiceProfile.prefersStrongStance) {
      parts.push("IMPORTANT: Make the opinion LOUD and PROVOCATIVE. The reader should feel the author's conviction. Don't hedge or soften the stance.");
    }

    if (voiceProfile.postsAnalyzed >= 2) {
      if (voiceProfile.avgSentenceLength === "short") {
        parts.push("Use SHORT, punchy sentences (under 10 words on average). Be direct.");
      } else if (voiceProfile.avgSentenceLength === "long") {
        parts.push("Use flowing, detailed sentences. The user writes in longer form.");
      }
      if (voiceProfile.usesEmojis) {
        parts.push("Include a few relevant emojis naturally — the user likes them.");
      } else {
        parts.push("Do NOT use emojis — the user doesn't use them.");
      }
      if (voiceProfile.perspective === "first-person") {
        parts.push("Write in strong first-person voice. Use 'I' frequently.");
      }
      if (voiceProfile.asksQuestions) {
        parts.push("Include 1-2 rhetorical questions — the user's style includes them.");
      }
    }

    if (parts.length > 0) {
      const postsInfo = voiceProfile.postsAnalyzed ? ` from ${voiceProfile.postsAnalyzed} posts` : " from profile analysis";
      voiceInstructions = `\n    VOICE PROFILE (learned${postsInfo}):\n    ${parts.join("\n    ")}`;
    }
  }

  const prompt = `
    You are an expert LinkedIn copywriter. Write authentic, human-sounding posts centered on the author's PERSONAL TAKEAWAY.

    TOPIC: ${topic}
    TAKEAWAY: ${takeaway}
    AUDIENCE: ${audience}
    TONE: ${tone}
    ${voiceInstructions}

    FORMATTING RULES:
    1. Use **bold** for hook, key phrases, and CTA
    2. Strategic emojis (3-5 total)
    3. Generous line breaks
    4. 150-250 words
    5. Premium feel

    CONTENT RULES:
    - Center on takeaway
    - NO generic summaries
    - NO fluff: "delve", "tapestry", "game-changer", etc.
    - Hook → Context → Insight → CTA
    - Short, punchy sentences
    - First-person voice
    
    HashTags: Generate exactly ${hashtagCount} relevant hashtags.
  `;

  return callWithRotationAndFallback(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.8,
      },
    });
    return response.text || "";
  });
}

export async function iteratePost(
  currentContent: string,
  instruction: string,
  existingHashtags: string[] = [],
  hashtagCount = 5,
): Promise<string> {
  const prompt = `
    You are an expert LinkedIn copywriter editing an existing post.

    Current Post:
    """
    ${currentContent}
    """

    Instruction for iteration: ${instruction}
    Current hashtags: ${existingHashtags.join(" ")}

    RULES:
    1. Apply instruction
    2. No new facts
    3. No robotic fluff
    4. Maintain LinkedIn formatting
    5. Keep exactly ${hashtagCount} hashtags.
    6. Return ONLY updated content.
  `;

  return callWithRotationAndFallback(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.7,
      },
    });
    return response.text || "";
  });
}

export async function generateImage(prompt: string, size: "1K" | "2K" | "4K"): Promise<string> {
  let width = 1024;
  let height = 1024;

  if (size === "2K") {
    width = 2048;
    height = 2048;
  } else if (size === "4K") {
    width = 3840;
    height = 3840;
  }

  const encodedPrompt = encodeURIComponent(prompt);
  const baseUrl = `https://gen.pollinations.ai/image/${encodedPrompt}?model=flux&width=${width}&height=${height}&seed=0&enhance=false`;
  const url = pollinationsApiKey ? `${baseUrl}&key=${pollinationsApiKey}` : baseUrl;

  return url;
}
