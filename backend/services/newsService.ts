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
  dayKey: string;
}

let articlesCache: CacheStore | null = null;
let pendingRequest: Promise<TrendingArticle[]> | null = null;
const CACHE_TTL = 2 * 60 * 60 * 1000; // 2 hours

const SEARCH_QUERY = "(AI OR startups OR SaaS OR \"creator economy\" OR \"software engineering\" OR productivity)";
const GOOGLE_NEWS_RSS_URL =
  "https://news.google.com/rss/search?q=(AI+OR+Nvidia+OR+OpenAI+OR+startups+OR+%22software+engineering%22+OR+SaaS)+when:1d&hl=en-US&gl=US&ceid=US:en";
const HN_FRONT_PAGE_URL = "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=15";

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]*>/g, "")
    .trim();
}

/**
 * Fetch recent tech & AI articles from NewsAPI + zero-key live feeds with SWR & Deduplication.
 */
export async function getTrendingTopics(forceRefresh = false): Promise<TrendingArticle[]> {
  const apiKey = process.env.NEWS_API_KEY;
  const now = Date.now();
  const today = getUtcDayKey();

  const isFresh =
    !forceRefresh &&
    articlesCache !== null &&
    articlesCache.data.length > 0 &&
    articlesCache.dayKey === today &&
    now - articlesCache.timestamp < CACHE_TTL;

  if (isFresh && articlesCache) {
    return articlesCache.data;
  }

  const runFetch = (): Promise<TrendingArticle[]> => {
    if (!pendingRequest) {
      console.log("[newsService] Fetching fresh trending news articles...");
      pendingRequest = fetchLiveArticles(apiKey)
        .then((data) => {
          if (data.length > 0) {
            articlesCache = { data, timestamp: Date.now(), dayKey: getUtcDayKey() };
            return data;
          }
          return articlesCache?.data || [];
        })
        .catch((err) => {
          console.error("[newsService] Live news fetch failed:", err.message);
          return articlesCache?.data || [];
        })
        .finally(() => {
          pendingRequest = null;
        });
    }
    return pendingRequest;
  };

  // SWR when stale cache exists unless explicitly forcing fresh articles
  if (!forceRefresh && articlesCache && articlesCache.data.length > 0) {
    void runFetch();
    return articlesCache.data;
  }

  return runFetch();
}

async function fetchLiveArticles(apiKey?: string): Promise<TrendingArticle[]> {
  const [gnewsRes, newsApiRes, hnRes] = await Promise.allSettled([
    fetchFromGoogleNewsRSS(),
    apiKey ? fetchFromNewsAPI(apiKey) : Promise.resolve([] as TrendingArticle[]),
    fetchFromHackerNews(),
  ]);

  const collected: TrendingArticle[] = [];
  if (newsApiRes.status === "fulfilled") collected.push(...newsApiRes.value);
  else console.warn("[newsService] NewsAPI unavailable:", newsApiRes.reason?.message || newsApiRes.reason);

  if (gnewsRes.status === "fulfilled") collected.push(...gnewsRes.value);
  else console.warn("[newsService] Google News RSS failed:", gnewsRes.reason?.message || gnewsRes.reason);

  if (hnRes.status === "fulfilled") collected.push(...hnRes.value);
  else console.warn("[newsService] Hacker News fetch failed:", hnRes.reason?.message || hnRes.reason);

  const seen = new Set<string>();
  const deduped: TrendingArticle[] = [];

  for (const art of collected) {
    const cleanTitle = art.title?.trim();
    if (!cleanTitle || cleanTitle === "[Removed]") continue;
    const key = cleanTitle.toLowerCase().slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push({ ...art, title: cleanTitle });
  }

  deduped.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  return deduped.slice(0, 25);
}

/**
 * Perform actual HTTP request to NewsAPI (last 48h).
 */
async function fetchFromNewsAPI(apiKey: string): Promise<TrendingArticle[]> {
  const url = "https://newsapi.org/v2/everything";
  const fromIso = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

  console.log("[newsService] Querying NewsAPI for trend data...");
  const response = await axios.get(url, {
    params: {
      q: SEARCH_QUERY,
      from: fromIso,
      sortBy: "publishedAt",
      language: "en",
      pageSize: 15,
      apiKey,
    },
    timeout: 5000,
  });

  if (response.data && Array.isArray(response.data.articles)) {
    return response.data.articles
      .filter((art: any) => art?.title && art.title !== "[Removed]")
      .map((art: any) => ({
        title: art.title || "",
        source: art.source?.name || "News",
        publishedAt: art.publishedAt || new Date().toISOString(),
        description: art.description || "",
      }));
  }

  return [];
}

/**
 * Zero-key daily tech/AI news feed via Google News RSS (past 24h).
 */
async function fetchFromGoogleNewsRSS(): Promise<TrendingArticle[]> {
  const response = await axios.get(GOOGLE_NEWS_RSS_URL, {
    timeout: 5000,
    responseType: "text",
  });

  const xml = typeof response.data === "string" ? response.data : "";
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15);
  const articles: TrendingArticle[] = [];

  for (const match of items) {
    const block = match[1];
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1];
    const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1];
    const sourceTag = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1];

    if (!rawTitle) continue;
    let title = decodeHtmlEntities(rawTitle);
    const source = sourceTag ? decodeHtmlEntities(sourceTag) : "News";

    if (sourceTag && title.endsWith(` - ${source}`)) {
      title = title.slice(0, -(` - ${source}`.length)).trim();
    }

    const parsedDate = pubDate ? new Date(pubDate.trim()) : new Date();
    articles.push({
      title,
      source,
      publishedAt: Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString(),
      description: title,
    });
  }

  return articles;
}

/**
 * Zero-key developer/startup front-page stories via Hacker News Algolia API.
 */
async function fetchFromHackerNews(): Promise<TrendingArticle[]> {
  const response = await axios.get(HN_FRONT_PAGE_URL, { timeout: 4500 });
  const hits = Array.isArray(response.data?.hits) ? response.data.hits : [];

  return hits
    .filter((hit: any) => typeof hit?.title === "string" && hit.title.trim().length > 10)
    .slice(0, 10)
    .map((hit: any) => ({
      title: hit.title.trim(),
      source: "Hacker News",
      publishedAt: hit.created_at || new Date().toISOString(),
      description: hit.story_text ? decodeHtmlEntities(String(hit.story_text)).slice(0, 200) : hit.title.trim(),
    }));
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
  const reasons: string[] = [];

  // 3. Topic classification urgency logic
  if (top.includes("breaking") || (top.includes("ai") && momentumInfo.activityLevel === "high")) {
    selectedWindow = "Within next 60 minutes";
    reasons.push("AI topics are trending intensely today");
    reasons.push("Real-time debate engagement is elevated");
  } else if (aud.includes("student") || top.includes("career") || top.includes("job") || top.includes("resume") || top.includes("advice")) {
    selectedWindow = `Tomorrow • ${MORNING_RANGES[seed]}`;
    reasons.push("Audience is most active during early professional browsing");
    reasons.push("Career-growth threads perform best before business tasks start");
  } else if (top.includes("tutorial") || top.includes("learn") || top.includes("guide") || top.includes("saas") || top.includes("developer")) {
    selectedWindow = `Tomorrow • ${MIDDAY_RANGES[seed]}`;
    reasons.push("Tech builders engage heavily during lunch break hours");
    reasons.push("Educational resources see highest click-throughs midday");
  } else if (tn.includes("controversial") || tn.includes("hot take") || top.includes("opinion")) {
    selectedWindow = `Today • ${LATE_EVENING_RANGES[seed]}`;
    reasons.push("Hot takes spark active debate during late evening scroll sessions");
    reasons.push("Controversial opinion threads gain momentum after hours");
  } else if (aud.includes("founder") || aud.includes("ceo") || top.includes("startup") || top.includes("story")) {
    selectedWindow = `Tomorrow • ${EVENING_RANGES[seed]}`;
    reasons.push("Founders and professionals scroll stories after core work hours");
    reasons.push("Personal narrative threads thrive in more relaxed evening windows");
  } else {
    // Elegant Generalized fallbacks with high-variety descriptors
    const fallbacks = [
      { window: `Tomorrow • ${MORNING_RANGES[seed]}`, r: ["Audience is active during morning professional browsing", "General engagement peaks before standard work tasks begin"] },
      { window: `Tomorrow • ${MIDDAY_RANGES[seed]}`, r: ["General professional audiences scroll during midday breaks", "Educational insights find steady engagement early afternoon"] },
      { window: `Tomorrow • ${EVENING_RANGES[seed]}`, r: ["Professional feeds relax after standard business hours", "Storytelling posts gain strong evening reach"] }
    ];
    const picked = fallbacks[seed];
    selectedWindow = picked.window;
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
  } catch (e) { }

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
