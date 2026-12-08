// ═══════════════════════════════════════════════════════════════════════════
// 🚀 AI Service: Centralized Provider Routing & Fallback
// ═══════════════════════════════════════════════════════════════════════════
// Delegated to AIProviderRouter for Groq -> Gemini failover and priority queue.
// Double-layered caching is automatically applied for generic trend/inspiration queries.
// ═══════════════════════════════════════════════════════════════════════════

import dotenv from "dotenv";
import { generateCompletion, PriorityTier } from "./AIProviderRouter";
import { getCachedGeneration, setCachedGeneration } from "./AICache";
import { getAdminDb } from "./firebaseAdmin";

dotenv.config();

// ── In-Memory Tier Cache (60s TTL) to prevent database hammering under load ──
const userTierCache = new Map<string, { tier: PriorityTier; expiresAt: number }>();

/**
 * Resolves the priority tier ('free' | 'pro' | 'teams') from a user's ID using Firestore.
 * Caches results in memory for 60 seconds to support 20,000+ concurrent requests.
 */
async function getUserTier(userId?: string): Promise<PriorityTier> {
  if (!userId) return "free";

  const cached = userTierCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.tier;
  }

  try {
    const db = getAdminDb();
    const userDoc = await db.collection("users").doc(userId).get();
    
    if (userDoc.exists) {
      const data = userDoc.data();
      const adminEmails = (process.env.ADMIN_EMAILS || "")
        .split(",")
        .map(e => e.trim().toLowerCase())
        .filter(Boolean);

      const userEmail = (data?.email || "").toLowerCase();
      let tier: PriorityTier = "free";

      if (userEmail && adminEmails.includes(userEmail)) {
        tier = "teams";
      } else if (data?.isPro === true || data?.planType === "pro" || data?.planType === "teams") {
        // Verify plan hasn't expired
        const planExpiresAt = data?.planExpiresAt?.toDate?.() || (data?.planExpiresAt ? new Date(data.planExpiresAt) : null);
        if (!planExpiresAt || planExpiresAt.getTime() > Date.now()) {
          tier = data?.planType === "teams" ? "teams" : "pro";
        }
      }

      userTierCache.set(userId, { tier, expiresAt: Date.now() + 60000 });
      return tier;
    }
  } catch (err: any) {
    console.warn(`[AI Service] Failed to lookup Firestore user plan for ${userId}:`, err.message || err);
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
    !prompt.includes("VOICE PROFILE") &&
    !prompt.includes("CREATOR IDENTITY");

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

export interface UserIdentityProfile {
  whoAreYou?: string;
  writingStyle?: string;
  vibeMix?: string[];
  emojiStyleNum?: number;
  emojiStyle?: number | string;
  defaultSignoff?: string;
  customInstructions?: string;
}

export async function synthesizePost(
  topic: string,
  takeaway: string,
  audience: string,
  tone: string,
  voiceProfile?: any,
  hashtagCount = 5,
  userId?: string,
  identityProfile?: UserIdentityProfile | null
): Promise<string> {
  // Build voice + onboarding identity instructions from profile
  let voiceInstructions = "";
  const identityParts: string[] = [];
  if (identityProfile) {
    if (identityProfile.whoAreYou?.trim()) {
      identityParts.push(`CREATOR BIO: ${identityProfile.whoAreYou.trim()}`);
    }
    if (identityProfile.writingStyle?.trim()) {
      identityParts.push(`PREFERRED STYLE: ${identityProfile.writingStyle.trim()}`);
    }
    if (Array.isArray(identityProfile.vibeMix) && identityProfile.vibeMix.length > 0) {
      identityParts.push(`VIBES: ${identityProfile.vibeMix.join(", ")}`);
    }
    const emojiLevel = typeof identityProfile.emojiStyleNum === "number"
      ? identityProfile.emojiStyleNum
      : typeof identityProfile.emojiStyle === "number"
        ? identityProfile.emojiStyle
        : undefined;
    if (emojiLevel === 0) {
      identityParts.push("EMOJI PREFERENCE: Do NOT include emojis.");
    } else if (emojiLevel === 1) {
      identityParts.push("EMOJI PREFERENCE: Use minimal emojis (1-2 max).");
    }
    if (identityProfile.customInstructions?.trim()) {
      identityParts.push(`PERSONALIZATION NOTES: ${identityProfile.customInstructions.trim()}`);
    }
    if (identityProfile.defaultSignoff?.trim()) {
      identityParts.push(`DEFAULT SIGNOFF: End with "${identityProfile.defaultSignoff.trim()}" before hashtags.`);
    }
  }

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
  if (identityParts.length > 0) {
    voiceInstructions = `${voiceInstructions}\n    CREATOR IDENTITY:\n    ${identityParts.join("\n    ")}`;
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
 * Parse generated hooks from the raw completion text.
 * Robustly handles JSON array output, HTML/XML <hook> tags, and numbered lists as fallbacks.
 */
function parseHooks(aiText: string): string[] {
  try {
    const jsonMatch = aiText.match(/\[\s*".*?"\s*\]/s) || aiText.match(/\[\s*'.*?'\s*\]/s) || aiText.match(/\[.*\]/s);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(h => String(h).trim()).slice(0, 4);
      }
    }
  } catch (e) {
    console.warn("[aiService] Failed to parse hooks as JSON, falling back to line/tag parsing:", e);
  }

  const hooks: string[] = [];
  const tagMatches = aiText.match(/<hook>([\s\S]*?)<\/hook>/gi);
  if (tagMatches) {
    tagMatches.forEach(match => {
      const clean = match.replace(/<\/?hook>/gi, "").trim();
      if (clean) hooks.push(clean);
    });
  }

  if (hooks.length === 0) {
    const lines = aiText.split(/\n+/);
    for (const line of lines) {
      const clean = line.replace(/^\d+\.\s*/, "").replace(/^-\s*/, "").trim().replace(/^"/, "").replace(/"$/, "");
      if (clean && clean.length > 10 && hooks.length < 4) {
        hooks.push(clean);
      }
    }
  }

  return hooks.slice(0, 4);
}

export async function generateHooks(currentContent: string, userId?: string): Promise<string[]> {
  const prompt = `
    You are an expert LinkedIn copywriter and hook psychologist. 
    I have a draft post, and I need you to write exactly 4 high-converting, irresistible opening hooks for this post.
    Each hook must match the exact tone, topic, and vocabulary of the draft post. 
    Do NOT generate generic template hooks like "Have you ever wondered..." or "Here is what I learned...".
    Instead, write punchy, specific hooks tailored 100% to this content.
    
    Here is the draft post:
    """
    ${currentContent}
    """

    Write exactly 4 hooks in these different styles:
    1. The Pattern Interrupt (bold, unexpected statement, or shocking stat)
    2. The Story Setup (tension, curiosity, or starting in the middle of action)
    3. The Direct Value (clear, high-impact promise of what reader gains)
    4. The Open Loop (highly intriguing question or thought-provoking insight)

    Return them strictly in a JSON array format (an array of strings).
    Do NOT add markdown, triple backticks (\`\`\`), or any extra text. Return ONLY the raw JSON.
    Example:
    [
      "First hook here",
      "Second hook here",
      "Third hook here",
      "Fourth hook here"
    ]
  `;

  const tier = await getUserTier(userId);
  const rawResult = await callRouterWithCache(prompt, tier, 0.8, 512);
  
  return parseHooks(rawResult);
}

/**
 * Enhance trending articles into professional, highly natural, LinkedIn-native hook headlines.
 * Strict system prompts reject clickbait guru formulas.
 */
export async function enhanceTrendHeadlines(
  articles: Array<{ title: string; description: string; source: string }>,
  userId?: string
): Promise<string[]> {
  const articlesJson = JSON.stringify(articles.slice(0, 5));
  const today = new Date().toISOString().slice(0, 10);
  const prompt = `
    You are an expert LinkedIn ghostwriter. Today is ${today}. Below are today's real breaking tech and business news articles.
    Your task is to select and translate these exact stories into 3 to 5 concise, high-signal LinkedIn hook headlines.
    
    Here are the raw trending articles:
    ${articlesJson}

    RULES FOR CREATING HOOKS:
    1. Base EVERY headline strictly on the actual news articles above (include real companies, people, or shifts mentioned in them).
    2. Do NOT write generic clickbait or "fake guru" guru-speak (e.g., "10x your productivity", "Secrets they don't want you to know", "Unleash your potential").
    3. Write natural, professional, punchy statements under 14 words.
    4. Cover the varied topics present in the articles: AI, startups, software engineering, career, SaaS, or productivity.
    
    Return the hooks strictly as a JSON array of strings. Do NOT include markdown code blocks, backticks (\`\`\`), or extra commentary. Return ONLY the raw JSON.
  `;

  const tier = userId ? "pro" : await getUserTier(userId);
  const rawResult = await callRouterWithCache(prompt, tier, 0.7, 512);
  
  try {
    const jsonMatch = rawResult.match(/\[\s*".*?"\s*\]/s) || rawResult.match(/\[\s*'.*?'\s*\]/s) || rawResult.match(/\[.*\]/s);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(h => String(h).trim()).slice(0, 5);
      }
    }
  } catch (e) {
    console.warn("[aiService] Failed to parse trend hooks as JSON:", e);
  }

  // Fallback line parsing
  const lines = rawResult.split(/\n+/);
  const hooks: string[] = [];
  for (const line of lines) {
    const clean = line.replace(/^\d+\.\s*/, "").replace(/^-\s*/, "").trim().replace(/^"/, "").replace(/"$/, "");
    if (clean && clean.length > 10 && hooks.length < 5) {
      hooks.push(clean);
    }
  }
  return hooks;
}
