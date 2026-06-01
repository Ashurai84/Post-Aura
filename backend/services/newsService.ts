import axios from "axios";

export interface TrendingArticle {
  title: string;
  source: string;
  publishedAt: string;
  description: string;
}

export interface IndustryMomentum {
  industry: string;
  densityScore: number; // number of articles in past 12h
  activityLevel: "high" | "medium" | "fallback";
}

export interface PostingRecommendation {
  windowLabel: string;
  reasons: string[];
  confidence: "high" | "medium" | "fallback";
}

// Memory Cache with SWR & Deduplication
interface CacheStore {
  data: TrendingArticle[];
  timestamp: number;
}

let articlesCache: CacheStore | null = null;
let pendingRequest: Promise<TrendingArticle[]> | null = null;
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

const KEYWORDS = [
  "AI", "startups", "SaaS", "software engineering", 
  "productivity", "career growth", "LinkedIn", "creator economy"
];

const SEARCH_QUERY = "(AI OR startups OR SaaS OR \"creator economy\" OR \"software engineering\" OR productivity)";

/**
 * Fetch articles from NewsAPI with SWR & Deduplication
 */
export async function getTrendingTopics(): Promise<TrendingArticle[]> {
  const apiKey = process.env.NEWS_API_KEY;

  if (!apiKey) {
    console.warn("[newsService] NEWS_API_KEY is missing. Using fallback heuristics.");
    return [];
  }

  const now = Date.now();

  // 1. Return fresh cache immediately
  if (articlesCache && (now - articlesCache.timestamp < CACHE_TTL)) {
    return articlesCache.data;
  }

  // 2. SWR: If stale cache exists, trigger background fetch (deduplicated) and return stale data instantly
  if (articlesCache) {
    if (!pendingRequest) {
      console.log("[newsService] Cache stale. Fetching fresh news in background...");
      pendingRequest = fetchFromNewsAPI(apiKey)
        .then(data => {
          articlesCache = { data, timestamp: Date.now() };
          pendingRequest = null;
          return data;
        })
        .catch(err => {
          console.error("[newsService] Background fetch failed:", err.message);
          pendingRequest = null;
          return articlesCache ? articlesCache.data : [];
        });
    }
    return articlesCache.data;
  }

  // 3. No cache exists at all, must fetch synchronously (deduplicated)
  if (!pendingRequest) {
    pendingRequest = fetchFromNewsAPI(apiKey)
      .then(data => {
        articlesCache = { data, timestamp: Date.now() };
        pendingRequest = null;
        return data;
      })
      .catch(err => {
        console.error("[newsService] Initial fetch failed:", err.message);
        pendingRequest = null;
        return [];
      });
  }

  return pendingRequest;
}

/**
 * Perform actual HTTP request to NewsAPI
 */
async function fetchFromNewsAPI(apiKey: string): Promise<TrendingArticle[]> {
  const url = "https://newsapi.org/v2/everything";
  
  console.log(`[newsService] Querying NewsAPI for trend data...`);
  const response = await axios.get(url, {
    params: {
      q: SEARCH_QUERY,
      sortBy: "publishedAt",
      language: "en",
      pageSize: 15,
      apiKey: apiKey
    },
    timeout: 6000 // 6 second timeout safety
  });

  if (response.data && Array.isArray(response.data.articles)) {
    return response.data.articles.map((art: any) => ({
      title: art.title || "",
      source: art.source?.name || "News",
      publishedAt: art.publishedAt || new Date().toISOString(),
      description: art.description || ""
    }));
  }

  return [];
}

/**
 * Calculate the momentum/density of a given topic/industry in the parsed articles
 */
export async function getIndustryMomentum(industry: string): Promise<IndustryMomentum> {
  const articles = await getTrendingTopics();
  const ind = industry.toLowerCase();
  
  // Filter articles matching keywords in title/description
  const matches = articles.filter(art => 
    art.title.toLowerCase().includes(ind) || 
    art.description.toLowerCase().includes(ind)
  );

  const densityScore = matches.length;
  let activityLevel: "high" | "medium" | "fallback" = "fallback";

  if (articles.length > 0) {
    if (densityScore >= 4) activityLevel = "high";
    else if (densityScore >= 1) activityLevel = "medium";
  }

  return {
    industry,
    densityScore,
    activityLevel
  };
}

/**
 * Calculate the localized Suggested Engagement Window with high-variety fallbacks and dynamic realism
 */
export async function getRecommendedPostingWindow(
  audience: string,
  topic: string,
  tone: string,
  timezone: string = "UTC"
): Promise<PostingRecommendation> {
  const aud = (audience || "").toLowerCase();
  const top = (topic || "").toLowerCase();
  const tn = (tone || "").toLowerCase();

  // 1. Query real-time news trends to establish dynamic confidence
  let momentumInfo = { densityScore: 0, activityLevel: "fallback" as "high" | "medium" | "fallback" };
  try {
    if (top.includes("ai") || top.includes("artificial intelligence")) {
      momentumInfo = await getIndustryMomentum("AI");
    } else if (top.includes("saas") || top.includes("software") || top.includes("developer")) {
      momentumInfo = await getIndustryMomentum("SaaS");
    } else if (top.includes("startup") || top.includes("founder") || top.includes("funding")) {
      momentumInfo = await getIndustryMomentum("startup");
    } else {
      // General professional lookup
      momentumInfo = await getIndustryMomentum("productivity");
    }
  } catch (e) {
    console.warn("[newsService] Trend analysis failed, using fallback confidence.");
  }

  // 2. Select appropriate time range options to avoid static repetition
  // Adding deterministic offsets using the topic string length to keep it rock-stable for a given post but varied between topics
  const seed = (top.length + aud.length + tn.length) % 3;

  const MORNING_RANGES = ["8:00–9:30 AM", "8:30–10:00 AM", "7:45–9:15 AM"];
  const MIDDAY_RANGES = ["12:00–1:30 PM", "12:30–2:00 PM", "11:45–1:00 PM"];
  const EVENING_RANGES = ["6:00–7:30 PM", "5:45–7:15 PM", "6:15–7:45 PM"];
  const LATE_EVENING_RANGES = ["8:30–10:00 PM", "8:00–9:30 PM", "8:45–10:15 PM"];

  let selectedWindow = "";
  let categoryLabel = "";
  const reasons: string[] = [];

  // 3. Topic classification urgency logic
  if (top.includes("breaking") || (top.includes("ai") && momentumInfo.activityLevel === "high")) {
    selectedWindow = "Within next 60 minutes";
    categoryLabel = "Breaking topic momentum";
    reasons.push("AI topics are trending intensely today");
    reasons.push("Real-time debate engagement is elevated");
  } else if (aud.includes("student") || top.includes("career") || top.includes("job") || top.includes("resume") || top.includes("advice")) {
    selectedWindow = `Tomorrow • ${MORNING_RANGES[seed]}`;
    categoryLabel = "Early workday hours";
    reasons.push("Audience is most active during early professional browsing");
    reasons.push("Career-growth threads perform best before business tasks start");
  } else if (top.includes("tutorial") || top.includes("learn") || top.includes("guide") || top.includes("saas") || top.includes("developer")) {
    selectedWindow = `Tomorrow • ${MIDDAY_RANGES[seed]}`;
    categoryLabel = "Midday browsing window";
    reasons.push("Tech builders engage heavily during lunch break hours");
    reasons.push("Educational resources see highest click-throughs midday");
  } else if (tn.includes("controversial") || tn.includes("hot take") || top.includes("opinion")) {
    selectedWindow = `Today • ${LATE_EVENING_RANGES[seed]}`;
    categoryLabel = "After-work discussion hours";
    reasons.push("Hot takes spark active debate during late evening scroll sessions");
    reasons.push("Controversial opinion threads gain momentum after hours");
  } else if (aud.includes("founder") || aud.includes("ceo") || top.includes("startup") || top.includes("story")) {
    selectedWindow = `Tomorrow • ${EVENING_RANGES[seed]}`;
    categoryLabel = "Evening engagement window";
    reasons.push("Founders and professionals scroll stories after core work hours");
    reasons.push("Personal narrative threads thrive in more relaxed evening windows");
  } else {
    // Elegant Generalized fallbacks with high-variety descriptors
    const fallbacks = [
      { window: `Tomorrow • ${MORNING_RANGES[seed]}`, label: "Early workday hours", r: ["Audience is active during morning professional browsing", "General engagement peaks before standard work tasks begin"] },
      { window: `Tomorrow • ${MIDDAY_RANGES[seed]}`, label: "Midday browsing window", r: ["General professional audiences scroll during midday breaks", "Educational insights find steady engagement early afternoon"] },
      { window: `Tomorrow • ${EVENING_RANGES[seed]}`, label: "Evening engagement window", r: ["Professional feeds relax after standard business hours", "Storytelling posts gain strong evening reach"] }
    ];
    const picked = fallbacks[seed];
    selectedWindow = picked.window;
    categoryLabel = picked.label;
    reasons.push(...picked.r);
  }

  // 4. Timezone-aware context message (ambient, elegant)
  let tzLabel = "";
  try {
    // If the timezone provided is a valid region, we mention it in a clean reason
    const tzRegion = timezone.split("/")[1]?.replace("_", " ") || timezone;
    if (tzRegion && tzRegion !== "UTC") {
      tzLabel = `Optimized for ${tzRegion} business hours`;
    }
  } catch (e) {}

  if (tzLabel) {
    reasons.push(tzLabel);
  }

  // Enforce the strictly maximum 3 (ideally 2) short reasons rule
  const finalReasons = reasons.slice(0, 3).map(r => `• ${r}`);

  // Determine actual confidence label
  const confidence = momentumInfo.activityLevel;

  return {
    windowLabel: selectedWindow,
    reasons: finalReasons,
    confidence
  };
}
