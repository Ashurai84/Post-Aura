import { auth } from "../firebase";
import { getApiBase } from "./api";

function extractHashtagsFromText(text: string): string[] {
  const matches = String(text || "").match(/(^|\s)#([A-Za-z][A-Za-z0-9_]{1,29})/g) || [];
  const normalized = matches
    .map((m) => m.trim())
    .map((m) => (m.startsWith("#") ? m : `#${m.replace(/^\s+/, "")}`));
  return [...new Set(normalized)];
}

async function getAuthHeaders() {
  const user = auth.currentUser;
  if (!user) return { "Content-Type": "application/json" };
  const token = await user.getIdToken();
  return {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${token}`
  };
}

export interface SynthesizeResult {
  result: string;
  voiceTags: string[];
  postsAnalyzed: number;
  hashtags: string[];
  bestPostingTime: {
    label: string;
    reason: string;
  } | null;
}

export interface IterateResult {
  result: string;
  hashtags: string[];
}

export async function synthesizePost(
  topic: string,
  takeaway: string,
  audience: string,
  tone: string,
  hashtagCount: 3 | 5 | 10,
  timezone?: string,
): Promise<SynthesizeResult> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${getApiBase()}/api/ai/synthesize`, {
    method: "POST",
    headers,
    body: JSON.stringify({ topic, takeaway, audience, tone, hashtagCount, timezone }),
  });

  if (response.status === 402) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "UPGRADE_REQUIRED");
  }

  if (response.status === 429) {
    throw new Error("QUOTA_EXCEEDED");
  }

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to synthesize post");
  }

  const data = await response.json();
  const resultText = data.result || "";
  const safeHashtags = Array.isArray(data.hashtags) && data.hashtags.length > 0
    ? data.hashtags
    : extractHashtagsFromText(resultText);
  return {
    result: resultText,
    voiceTags: data.voiceTags || [],
    postsAnalyzed: data.postsAnalyzed || 0,
    hashtags: safeHashtags,
    bestPostingTime: data.bestPostingTime || null,
  };
}

export async function iteratePost(
  currentContent: string,
  instruction: string,
  topic?: string,
  audience?: string,
  hashtags: string[] = [],
  hashtagCount: 3 | 5 | 10 = 5,
): Promise<IterateResult> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${getApiBase()}/api/ai/iterate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ currentContent, instruction, topic, audience, hashtags, hashtagCount }),
  });

  if (response.status === 402) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "UPGRADE_REQUIRED");
  }

  if (response.status === 429) {
    throw new Error("QUOTA_EXCEEDED");
  }

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to iterate post");
  }

  const data = await response.json();
  const resultText = data.result || "";
  const safeHashtags = Array.isArray(data.hashtags) && data.hashtags.length > 0
    ? data.hashtags
    : extractHashtagsFromText(resultText);
  return {
    result: resultText,
    hashtags: safeHashtags,
  };
}

export async function generateImage(prompt: string, size: "1K" | "2K" | "4K"): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${getApiBase()}/api/ai/generate-image`, {
    method: "POST",
    headers,
    body: JSON.stringify({ prompt, size }),
  });

  if (response.status === 402) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "UPGRADE_REQUIRED");
  }

  if (response.status === 429) {
    throw new Error("QUOTA_EXCEEDED");
  }

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to generate image");
  }

  const data = await response.json();
  const url = data.url;

  // Preload the image to keep the loading state active until it finishes generating
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = () => reject(new Error("Failed to load generated image"));
    img.src = url;
  });
}

export async function generateHooks(currentContent: string): Promise<string[]> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${getApiBase()}/api/ai/generate-hooks`, {
    method: "POST",
    headers,
    body: JSON.stringify({ currentContent }),
  });

  if (response.status === 402) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "UPGRADE_REQUIRED");
  }

  if (response.status === 429) {
    throw new Error("QUOTA_EXCEEDED");
  }

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to generate hooks");
  }

  const data = await response.json();
  return data.hooks || [];
}

export interface PersonalizedTrendsResult {
  trendingTopics: Array<{
    id: string;
    category: string;
    text: string;
    momentum: "high" | "medium" | "fallback";
  }>;
  postTemplates: Array<{
    id: string;
    emoji: string;
    label: string;
    placeholder: string;
    audience: string;
    tone: string;
    category: string;
  }>;
}

export async function getPersonalizedTrends(): Promise<PersonalizedTrendsResult> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${getApiBase()}/api/trends`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Failed to fetch personalized trends");
  }

  return response.json();
}

export async function getPersonalizedTemplates(): Promise<PersonalizedTrendsResult["postTemplates"]> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${getApiBase()}/api/trends?type=templates`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Failed to fetch templates");
  }

  return response.json();
}

export async function getPersonalizedTopics(): Promise<PersonalizedTrendsResult["trendingTopics"]> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${getApiBase()}/api/trends?type=topics`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Failed to fetch trending topics");
  }

  return response.json();
}

export async function trackTrendClick(promptId: string): Promise<void> {
  const headers = await getAuthHeaders();
  // Fire-and-forget click telemetry fetch
  fetch(`${getApiBase()}/api/trends/click`, {
    method: "POST",
    headers,
    body: JSON.stringify({ promptId }),
  }).catch((err) => console.warn("[telemetry] Click logging failed:", err));
}
