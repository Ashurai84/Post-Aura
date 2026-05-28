// ═══════════════════════════════════════════════════════════════════════════
// 🚀 AI Service: Centralized Provider Routing & Fallback
// ═══════════════════════════════════════════════════════════════════════════
// Delegated to AIProviderRouter for Groq -> Gemini failover and priority queue.
// Double-layered caching is automatically applied for generic trend/inspiration queries.
// ═══════════════════════════════════════════════════════════════════════════

import dotenv from "dotenv";
import { generateCompletion, PriorityTier } from "./AIProviderRouter";
import { getCachedGeneration, setCachedGeneration } from "./AICache";
import { User } from "../models/User.model";

dotenv.config();

const pollinationsApiKey = process.env.POLLINATIONS_API_KEY;

// ── Priority Helper ──────────────────────────────────────────────────────────

/**
 * Resolves the priority tier ('free' | 'pro' | 'teams') from a user's ID.
 */
async function getUserTier(userId?: string): Promise<PriorityTier> {
  if (!userId) return "free";
  try {
    const userDoc = await User.findOne({ userId });
    if (userDoc && userDoc.plan === "pro") {
      const adminEmails = (process.env.ADMIN_EMAILS || "")
        .split(",")
        .map(e => e.trim().toLowerCase())
        .filter(Boolean);

      if (userDoc.email && adminEmails.includes(userDoc.email.toLowerCase())) {
        return "teams";
      }
      return "pro";
    }
  } catch (err: any) {
    console.warn(`[AI Service] Failed to lookup user plan for ${userId}:`, err.message || err);
  }
  return "free";
}

/**
 * Helper to run completions with the double-layered cache pipeline for generic/inspiration prompts.
 */
async function callRouterWithCache(
  prompt: string,
  tier: PriorityTier,
  temperature: number,
  maxTokens = 1024
): Promise<string> {
  // Check if this query is a generic inspiration, trend, hook, or starter idea (doesn't contain specific takeaways)
  const isCacheable =
    /inspiration|trend|hook.?today|creator.?hooks|starter.?idea|inspiration.?feed/i.test(prompt) &&
    !prompt.includes("TAKEAWAY:") &&
    !prompt.includes("VOICE PROFILE");

  if (isCacheable) {
    const cached = await getCachedGeneration(prompt);
    if (cached) {
      console.log("[AI Service] Caching Hit! Serving from double-layered cache.");
      return cached;
    }
  }

  try {
    const result = await generateCompletion(prompt, tier, { temperature, maxTokens });
    
    if (isCacheable && result) {
      await setCachedGeneration(prompt, result, 1800); // 30 minutes TTL
    }
    
    return result;
  } catch (err: any) {
    const errMsg = err.message || String(err);
    if (errMsg.includes("traffic") || errMsg.includes("exhausted") || errMsg.includes("failed")) {
      throw new Error("PostAura is experiencing high AI traffic right now. Please try again in a few moments.");
    }
    throw err;
  }
}

// ── Core Service Functions ───────────────────────────────────────────────────

export async function synthesizePost(
  topic: string,
  takeaway: string,
  audience: string,
  tone: string,
  voiceProfile?: any,
  hashtagCount = 5,
  userId?: string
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

  // Dynamic Priority Resolution
  const tier = await getUserTier(userId);

  // Posts use 0.7 temperature
  return callRouterWithCache(prompt, tier, 0.7);
}

export async function iteratePost(
  currentContent: string,
  instruction: string,
  existingHashtags: string[] = [],
  hashtagCount = 5,
  userId?: string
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

  // Dynamic Priority Resolution
  const tier = await getUserTier(userId);

  // Iterations use 0.7 temperature
  return callRouterWithCache(prompt, tier, 0.7);
}

/**
 * Handles image generation via Pollinations AI. Keep intact as it is independent.
 */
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
