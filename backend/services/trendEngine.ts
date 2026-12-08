import { getTrendingTopics } from "./newsService";
import { enhanceTrendHeadlines } from "./aiService";
import { getAdminDb } from "./firebaseAdmin";

export interface UserPreferenceProfile {
  topCategories: string[];
  preferredTone: string;
  topAudience: string;
  lastUpdated?: string;
}

export interface PostTemplatePrompt {
  id: string;
  emoji: string;
  label: string;
  placeholder: string;
  audience: string;
  tone: string;
  category: string;
}

export interface DynamicHookSuggestion {
  id: string;
  category: string;
  text: string;
  momentum: "high" | "medium" | "fallback";
}

// ── Static/Fallback Assets ───────────────────────────────────────────────────

const DYNAMIC_TEMPLATES: PostTemplatePrompt[] = [
  {
    id: "launch",
    emoji: "🚀",
    label: "Share your latest launch",
    placeholder: 'e.g. "Just launched a task tracker for student teams using Next.js"',
    audience: "College Students",
    tone: "Conversational",
    category: "Startups",
  },
  {
    id: "ai_workflow",
    emoji: "🧠",
    label: "Share an AI workflow",
    placeholder: 'e.g. "How I use Gemini to automate 80% of my code comments"',
    audience: "College Students",
    tone: "Professional",
    category: "AI",
  },
  {
    id: "hot_take",
    emoji: "🔥",
    label: "Share a controversial opinion",
    placeholder: 'e.g. "Relying purely on DSA won\'t get you a developer job in 2026"',
    audience: "General Public",
    tone: "Controversial",
    category: "Software Engineering",
  },
  {
    id: "growth_lesson",
    emoji: "📈",
    label: "Share a growth lesson",
    placeholder: 'e.g. "Three micro-habits that helped me focus 4 hours straight every day"',
    audience: "College Students",
    tone: "Inspirational",
    category: "Productivity",
  },
  {
    id: "event_insight",
    emoji: "🎤",
    label: "Share an event insight",
    placeholder: 'e.g. "Met the Meesho CTO today — here is their advice for young developers"',
    audience: "College Students",
    tone: "Conversational",
    category: "Career",
  },
  {
    id: "creator_hustle",
    emoji: "💡",
    label: "Share a creator workflow",
    placeholder: 'e.g. "My simple writing routine to publish 3 helpful posts weekly"',
    audience: "General Public",
    tone: "Inspirational",
    category: "Creator Economy",
  }
];

const FALLBACK_TRENDS: DynamicHookSuggestion[] = [
  {
    id: "f_layoffs",
    category: "AI",
    text: "AI infrastructure costs are reshaping engineering roadmaps",
    momentum: "high",
  },
  {
    id: "f_engineering",
    category: "Software Engineering",
    text: "Smaller focused engineering teams are shipping faster than ever",
    momentum: "high",
  },
  {
    id: "f_internships",
    category: "Career",
    text: "Why proof-of-work portfolios beat generic resumes right now",
    momentum: "medium",
  },
  {
    id: "f_productivity",
    category: "Productivity",
    text: "The trap of looking busy instead of shipping real product",
    momentum: "medium",
  },
  {
    id: "f_creators",
    category: "Creator Economy",
    text: "Why developers who write in public get inbound opportunities",
    momentum: "fallback",
  },
];

// ── Persistent SWR Cache (Memory + Firestore) for 24h Global Trend Pool ──────

interface GlobalTrendCache {
  hooks: DynamicHookSuggestion[];
  timestamp: number;
  dayKey: string;
}

let globalTrendPool: GlobalTrendCache | null = null;
let pendingRefresh: Promise<DynamicHookSuggestion[]> | null = null;
const TREND_CACHE_TTL = 6 * 60 * 60 * 1000; // Refresh every 6 hours (at least 4x per 24h)
const PERSISTED_TRENDS_COLLECTION = "system_cache";
const PERSISTED_TRENDS_DOC = "global_trends";

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function isRealTrendPool(hooks: DynamicHookSuggestion[] | undefined): hooks is DynamicHookSuggestion[] {
  return Array.isArray(hooks) && hooks.length > 0 && hooks.some((h) => !h.id.startsWith("f_"));
}

function isCacheStale(cache: GlobalTrendCache, now = Date.now(), today = getUtcDayKey()): boolean {
  return cache.dayKey !== today || now - cache.timestamp >= TREND_CACHE_TTL;
}

// Helper to classify an article's topic locally
function classifyHeadline(title: string, desc: string): string {
  const content = `${title} ${desc}`.toLowerCase();
  if (
    content.includes("ai") ||
    content.includes("artificial intelligence") ||
    content.includes("llm") ||
    content.includes("gpt") ||
    content.includes("gemini") ||
    content.includes("nvidia") ||
    content.includes("openai") ||
    content.includes("anthropic") ||
    content.includes("chip") ||
    content.includes("gpu")
  ) {
    return "AI";
  }
  if (content.includes("startup") || content.includes("saas") || content.includes("funding") || content.includes("founder") || content.includes("ceo") || content.includes("co-founder") || content.includes("vc")) {
    return "Startups";
  }
  if (
    content.includes("developer") ||
    content.includes("programmer") ||
    content.includes("code") ||
    content.includes("coding") ||
    content.includes("software") ||
    content.includes("engineering") ||
    content.includes("github") ||
    content.includes("open source") ||
    content.includes("typescript") ||
    content.includes("rust") ||
    content.includes("linux") ||
    content.includes("api")
  ) {
    return "Software Engineering";
  }
  if (content.includes("career") || content.includes("job") || content.includes("internship") || content.includes("hiring") || content.includes("interview") || content.includes("resume") || content.includes("layoff")) {
    return "Career";
  }
  if (content.includes("creator") || content.includes("linkedin") || content.includes("influencer") || content.includes("audience") || content.includes("write")) {
    return "Creator Economy";
  }
  return "Productivity";
}

async function loadPersistedGlobalTrends(): Promise<GlobalTrendCache | null> {
  try {
    const db = getAdminDb();
    const snap = await db.collection(PERSISTED_TRENDS_COLLECTION).doc(PERSISTED_TRENDS_DOC).get();
    if (!snap.exists) return null;
    const data = snap.data();
    if (!data || !isRealTrendPool(data.hooks)) return null;
    const timestamp = typeof data.timestamp === "number" ? data.timestamp : 0;
    const dayKey = typeof data.dayKey === "string" ? data.dayKey : "";
    return { hooks: data.hooks, timestamp, dayKey };
  } catch (err: any) {
    console.warn("[trendEngine] Failed to read persisted global trends:", err.message);
    return null;
  }
}

async function savePersistedGlobalTrends(cache: GlobalTrendCache): Promise<void> {
  try {
    const db = getAdminDb();
    await db.collection(PERSISTED_TRENDS_COLLECTION).doc(PERSISTED_TRENDS_DOC).set(cache);
  } catch (err: any) {
    console.warn("[trendEngine] Failed to persist global trends:", err.message);
  }
}

/**
 * Refresh the global trend pool from live news + AI enhancement and persist across restarts.
 */
export async function refreshGlobalTrends(forceNewsRefresh = false, userId?: string): Promise<DynamicHookSuggestion[]> {
  if (pendingRefresh) {
    return pendingRefresh;
  }

  pendingRefresh = buildEnhancedGlobalTrends(userId, forceNewsRefresh)
    .then(async (hooks) => {
      if (isRealTrendPool(hooks)) {
        const nextCache: GlobalTrendCache = {
          hooks,
          timestamp: Date.now(),
          dayKey: getUtcDayKey(),
        };
        globalTrendPool = nextCache;
        await savePersistedGlobalTrends(nextCache);
      }
      return hooks;
    })
    .catch((err) => {
      console.error("[trendEngine] Trend refresh failed:", err.message);
      return globalTrendPool?.hooks || FALLBACK_TRENDS;
    })
    .finally(() => {
      pendingRefresh = null;
    });

  return pendingRefresh;
}

/**
 * Non-blocking warm-up called at backend startup.
 */
export async function warmGlobalTrends(): Promise<void> {
  try {
    const hooks = await getEnhancedGlobalTrends();
    if (isRealTrendPool(hooks)) {
      console.log("[trendEngine] Global trending topics warmed.");
    } else {
      console.warn("[trendEngine] Startup warm-up deferred (network unavailable); will fetch on next online request.");
    }
  } catch (err: any) {
    console.warn("[trendEngine] Startup trend warm-up failed:", err.message);
  }
}

/**
 * Fetch and enhance trending topics from live news with Persistent Cache & SWR.
 */
export async function getEnhancedGlobalTrends(userId?: string): Promise<DynamicHookSuggestion[]> {
  const now = Date.now();
  const today = getUtcDayKey();

  // 1. Return in-memory pool if present; trigger SWR refresh if stale or day rolled over
  if (globalTrendPool && isRealTrendPool(globalTrendPool.hooks)) {
    if (isCacheStale(globalTrendPool, now, today)) {
      console.log("[trendEngine] In-memory trends stale. Refreshing in background...");
      void refreshGlobalTrends(true, userId);
    }
    return globalTrendPool.hooks;
  }

  // 2. Cold start: check Firestore persisted trend pool before hitting cold News/AI latency
  const persisted = await loadPersistedGlobalTrends();
  if (persisted && isRealTrendPool(persisted.hooks)) {
    globalTrendPool = persisted;
    if (isCacheStale(persisted, now, today)) {
      console.log("[trendEngine] Persisted trends stale (>6h or previous day). Refreshing in background...");
      void refreshGlobalTrends(true, userId);
    }
    return persisted.hooks;
  }

  // 3. No persisted cache at all: build live trends with bounded wait & clean timer teardown
  let timeoutId: NodeJS.Timeout | undefined;
  const fetchPromise = refreshGlobalTrends(true, userId);
  const timeoutPromise = new Promise<DynamicHookSuggestion[]>((resolve) => {
    timeoutId = setTimeout(() => {
      console.warn("[trendEngine] Initial trend build timed out after 7.5s. Serving fallbacks while warm-up completes.");
      resolve(FALLBACK_TRENDS);
    }, 7500);
  });

  try {
    return await Promise.race([fetchPromise, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

/**
 * Direct worker method that pulls articles, filters, classifies, and runs Light AI enhancement.
 */
async function buildEnhancedGlobalTrends(userId?: string, forceNewsRefresh = false): Promise<DynamicHookSuggestion[]> {
  const articles = await getTrendingTopics(forceNewsRefresh);
  if (articles.length === 0) {
    return FALLBACK_TRENDS;
  }

  // Local classification & Quality Filter: Classify and group articles
  const classifiedArticles = articles.map((art, idx) => ({
    ...art,
    category: classifyHeadline(art.title, art.description),
    id: `art_${idx}`
  }));

  // Group by category to ensure variety, pick top 5
  const categoriesPresent = [...new Set(classifiedArticles.map(a => a.category))];
  const selectedArticles: typeof classifiedArticles = [];

  // Round-robin selection across categories to ensure fair distribution
  let pointer = 0;
  while (selectedArticles.length < 5 && selectedArticles.length < classifiedArticles.length) {
    const cat = categoriesPresent[pointer % categoriesPresent.length];
    const match = classifiedArticles.find(a => a.category === cat && !selectedArticles.some(s => s.id === a.id));
    if (match) {
      selectedArticles.push(match);
    }
    pointer++;
    // Break safety
    if (pointer > 100) break;
  }

  if (selectedArticles.length === 0) {
    return FALLBACK_TRENDS;
  }

  try {
    // Only send the top 3-5 selected articles to AI to keep it light and current
    const aiHooks = await enhanceTrendHeadlines(selectedArticles, userId);

    if (aiHooks && aiHooks.length > 0) {
      // Map AI hooks back to their local classifications
      return aiHooks.map((hookText, index) => {
        const matchingArt = selectedArticles[index] || selectedArticles[0];
        return {
          id: `ai_${index}_${Date.now()}`,
          category: matchingArt.category,
          text: hookText,
          momentum: index === 0 ? "high" : index < 3 ? "medium" : "fallback",
        };
      });
    }
  } catch (err: any) {
    console.warn("[trendEngine] AI headline enhancement failed, mapping live headlines directly:", err.message);
  }

  // Fallback: format live article titles directly so fresh daily news is still shown even if AI is temporarily rate-limited
  return selectedArticles.map((art, idx) => {
    let hookText = art.title.replace(/\.$/, "");
    if (hookText.length > 78) {
      hookText = `${hookText.slice(0, 75)}...`;
    }
    return {
      id: `raw_${idx}_${Date.now()}`,
      category: art.category,
      text: hookText,
      momentum: idx === 0 ? "high" : idx < 3 ? "medium" : "fallback",
    };
  });
}

// ── User Preference Vector Cache Operations ──────────────────────────────────

const DEFAULT_PROFILE: UserPreferenceProfile = {
  topCategories: ["AI", "Startups", "Productivity"],
  preferredTone: "Conversational",
  topAudience: "College Students",
};

const ONBOARDING_CATEGORY_MAP: Record<string, string> = {
  AI: "AI",
  Startups: "Startups",
  SaaS: "Startups",
  Finance: "Startups",
  Coding: "Software Engineering",
  "Software Engineering": "Software Engineering",
  Career: "Career",
  "Student Life": "Career",
  "Creator Economy": "Creator Economy",
  Marketing: "Creator Economy",
  Productivity: "Productivity",
  Design: "Productivity",
};

function mapOnboardingCategories(industries: unknown): string[] {
  if (!Array.isArray(industries)) return [];
  const mapped = industries
    .map((item) => ONBOARDING_CATEGORY_MAP[String(item).trim()] || String(item).trim())
    .filter(Boolean);
  return [...new Set(mapped)].slice(0, 3);
}

async function buildInitialProfileFromUserDoc(
  db: FirebaseFirestore.Firestore,
  userId: string
): Promise<UserPreferenceProfile> {
  try {
    const userSnap = await db.collection("users").doc(userId).get();
    if (userSnap.exists) {
      const u = userSnap.data() || {};
      const mappedCats = mapOnboardingCategories(u.industries);
      return {
        topCategories: mappedCats.length > 0 ? mappedCats : DEFAULT_PROFILE.topCategories,
        preferredTone: typeof u.writingStyle === "string" && u.writingStyle.trim() ? u.writingStyle.trim() : DEFAULT_PROFILE.preferredTone,
        topAudience: typeof u.audienceType === "string" && u.audienceType.trim() ? u.audienceType.trim() : DEFAULT_PROFILE.topAudience,
        lastUpdated: new Date().toISOString(),
      };
    }
  } catch (err: any) {
    console.warn(`[trendEngine] Could not read onboarding fields for ${userId}:`, err.message);
  }
  return { ...DEFAULT_PROFILE, lastUpdated: new Date().toISOString() };
}

/**
 * Retrieve a user's cached preference profile.
 */
export async function getUserPreferenceProfile(userId: string): Promise<UserPreferenceProfile> {
  if (!userId) return DEFAULT_PROFILE;

  try {
    const db = getAdminDb();
    const docRef = db.collection("users").doc(userId).collection("preferences").doc("profile");
    const docSnap = await docRef.get();

    if (docSnap.exists) {
      const data = docSnap.data() as UserPreferenceProfile;

      // Background async update if older than 6 hours
      const lastUp = data.lastUpdated ? new Date(data.lastUpdated).getTime() : 0;
      const now = Date.now();
      if (now - lastUp > 6 * 60 * 60 * 1000) {
        console.log(`[trendEngine] Preference profile stale for ${userId}. Triggering background recalculation...`);
        recalculateUserPreferenceProfile(userId).catch(e =>
          console.warn("[trendEngine] Asynchronous profile recalculation failed:", e.message)
        );
      }

      return data;
    }
  } catch (err: any) {
    console.warn(`[trendEngine] Failed to read user preferences for ${userId}:`, err.message);
  }

  // If no document exists, calculate synchronously the first time
  return recalculateUserPreferenceProfile(userId);
}

/**
 * Asynchronously calculate and save a user's preference profile based on actual posts.
 */
export async function recalculateUserPreferenceProfile(userId: string): Promise<UserPreferenceProfile> {
  if (!userId) return DEFAULT_PROFILE;

  try {
    const db = getAdminDb();

    // Fetch last 15 posts written by the user
    const postsQuery = await db.collection("posts")
      .where("userId", "==", userId)
      .orderBy("updatedAt", "desc")
      .limit(15)
      .get();

    if (postsQuery.empty) {
      // Seed preference document from onboarding selections when available
      const seededDoc = await buildInitialProfileFromUserDoc(db, userId);
      await db.collection("users").doc(userId).collection("preferences").doc("profile").set(seededDoc);
      return seededDoc;
    }

    const tones: Record<string, number> = {};
    const audiences: Record<string, number> = {};
    const categories: Record<string, number> = {};

    postsQuery.forEach(docSnap => {
      const p = docSnap.data();

      // 1. Accumulate tones and audiences
      if (p.tone) tones[p.tone] = (tones[p.tone] || 0) + 1;
      if (p.audience) audiences[p.audience] = (audiences[p.audience] || 0) + 1;

      // 2. Classify post topic/content
      const textToClassify = `${p.topic || ""} ${p.content || ""}`;
      const classifiedCat = classifyHeadline(textToClassify, "");
      categories[classifiedCat] = (categories[classifiedCat] || 0) + (p.copiedAt ? 3 : 1); // Boost weight for copied posts!
    });

    // Sort to find tops
    const topTones = Object.entries(tones).sort((a, b) => b[1] - a[1]);
    const topAudiences = Object.entries(audiences).sort((a, b) => b[1] - a[1]);
    const topCats = Object.entries(categories).sort((a, b) => b[1] - a[1]);

    // Keep top 3 categories
    const topCategoriesList = topCats.length > 0
      ? topCats.map(entry => entry[0]).slice(0, 3)
      : DEFAULT_PROFILE.topCategories;

    const profile: UserPreferenceProfile = {
      topCategories: topCategoriesList,
      preferredTone: topTones[0]?.[0] || DEFAULT_PROFILE.preferredTone,
      topAudience: topAudiences[0]?.[0] || DEFAULT_PROFILE.topAudience,
      lastUpdated: new Date().toISOString()
    };

    // Save to database
    await db.collection("users").doc(userId).collection("preferences").doc("profile").set(profile);
    console.log(`[trendEngine] Recalculated preference profile successfully for ${userId}:`, JSON.stringify(profile));

    return profile;
  } catch (err: any) {
    console.warn(`[trendEngine] Error recalculating preferences for ${userId}:`, err.message);
    return DEFAULT_PROFILE;
  }
}

// ── Personalized Retrieval & Local Sorting ───────────────────────────────────

/**
 * Return only personalized and ranked post templates.
 * Extremely fast because it has no external API dependencies.
 */
export async function getPersonalizedTemplatesOnly(userId: string): Promise<PostTemplatePrompt[]> {
  const profile = await getUserPreferenceProfile(userId);

  const scoreItem = (cat: string) => {
    let scoreVal = 0;
    if (profile.topCategories && Array.isArray(profile.topCategories)) {
      const idx = profile.topCategories.indexOf(cat);
      if (idx === 0) scoreVal += 5;
      else if (idx === 1) scoreVal += 3;
      else if (idx === 2) scoreVal += 1;
    }
    return scoreVal;
  };

  const rankedTemplates = [...DYNAMIC_TEMPLATES].sort((a, b) => {
    return scoreItem(b.category) - scoreItem(a.category);
  });

  return rankedTemplates.slice(0, 6);
}

/**
 * Return only personalized and ranked trending topics.
 * Calls global enhanced trends (with timeout safety).
 */
export async function getPersonalizedTopicsOnly(userId: string): Promise<DynamicHookSuggestion[]> {
  const trendsPool = await getEnhancedGlobalTrends(userId);
  const profile = await getUserPreferenceProfile(userId);

  const scoreItem = (cat: string) => {
    let scoreVal = 0;
    if (profile.topCategories && Array.isArray(profile.topCategories)) {
      const idx = profile.topCategories.indexOf(cat);
      if (idx === 0) scoreVal += 5;
      else if (idx === 1) scoreVal += 3;
      else if (idx === 2) scoreVal += 1;
    }
    return scoreVal;
  };

  const rankedTrends = [...trendsPool].sort((a, b) => {
    const scoreA = scoreItem(a.category) + (a.momentum === "high" ? 2 : a.momentum === "medium" ? 1 : 0);
    const scoreB = scoreItem(b.category) + (b.momentum === "high" ? 2 : b.momentum === "medium" ? 1 : 0);
    return scoreB - scoreA;
  });

  return rankedTrends.slice(0, 3);
}

/**
 * Return fully personalized and ranked dynamic hooks and templates.
 */
export async function getPersonalizedTrends(userId: string): Promise<{
  trendingTopics: DynamicHookSuggestion[];
  postTemplates: PostTemplatePrompt[];
}> {
  // Fetch global enhanced trend pool
  const trendsPool = await getEnhancedGlobalTrends(userId);

  // Fetch user preference vector cache
  const profile = await getUserPreferenceProfile(userId);

  // Scoring function: local weighting based on preferences
  const scoreItem = (cat: string) => {
    let scoreVal = 0;
    if (profile.topCategories && Array.isArray(profile.topCategories)) {
      const idx = profile.topCategories.indexOf(cat);
      if (idx === 0) scoreVal += 5; // Top preference
      else if (idx === 1) scoreVal += 3;
      else if (idx === 2) scoreVal += 1;
    }
    return scoreVal;
  };

  // Rank dynamic hook suggestions
  const rankedTrends = [...trendsPool].sort((a, b) => {
    const scoreA = scoreItem(a.category) + (a.momentum === "high" ? 2 : a.momentum === "medium" ? 1 : 0);
    const scoreB = scoreItem(b.category) + (b.momentum === "high" ? 2 : b.momentum === "medium" ? 1 : 0);
    return scoreB - scoreA;
  });

  // Rank post templates
  const rankedTemplates = [...DYNAMIC_TEMPLATES].sort((a, b) => {
    const scoreA = scoreItem(a.category);
    const scoreB = scoreItem(b.category);
    return scoreB - scoreA;
  });

  return {
    trendingTopics: rankedTrends.slice(0, 3), // Return top 3 dynamic hooks
    postTemplates: rankedTemplates.slice(0, 6) // Return top 6 dynamic templates
  };
}

/**
 * Increment preference weight for clicked prompt categories asynchronously.
 */
export async function recordPromptClick(userId: string, promptId: string): Promise<void> {
  if (!userId || !promptId) return;

  try {
    const db = getAdminDb();

    // Find prompt to identify its category
    const prompt = DYNAMIC_TEMPLATES.find(p => p.id === promptId);
    if (!prompt) return;

    // Log a lightweight click audit trace (cost-effective simple appends)
    const clicksRef = db.collection("users").doc(userId).collection("analytics").doc("prompt_clicks");
    await clicksRef.set({
      [prompt.category]: (await clicksRef.get().then(snap => snap.data()?.[prompt.category] || 0)) + 1,
      lastClickedAt: new Date().toISOString()
    }, { merge: true });

    console.log(`[trendEngine] Recorded prompt click on ${promptId} (Category: ${prompt.category}) for ${userId}`);
  } catch (err: any) {
    console.warn(`[trendEngine] Click logging failed for ${userId}:`, err.message);
  }
}
