import { useState, useEffect, useRef, Fragment } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router-dom";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import {
  synthesizePost, iteratePost, generateHooks,
  trackTrendClick, PersonalizedTrendsResult,
  getPersonalizedTemplates, getPersonalizedTopics
} from "../lib/gemini";
import { Post, HistoryItem } from "../types";
import {
  Loader2, Copy, Check, ArrowRight, Wand2,
  Undo2, History as HistoryIcon, Trash2, RotateCcw,
  Lightbulb, Flame, BookOpen, FileText, AlertCircle,
  ChevronDown, Sparkles, Pencil, Settings2,
  ThumbsUp, ThumbsDown, Hash, Clock3,
  CalendarPlus, X, PlusCircle,
  Rocket, Brain, TrendingUp, Mic,
  Lock, Unlock, Globe
} from "lucide-react";
import { db, auth } from "../firebase";
import { doc, updateDoc, setDoc, serverTimestamp, collection } from "firebase/firestore";
import Markdown from "react-markdown";
import { getApiBase } from "../lib/api";
import { Logo } from "./Logo";
import { scorePost, scoreHook, ScoreResult } from "../lib/scoring";

const HASHTAG_COUNT_OPTIONS: Array<3 | 5 | 10> = [3, 5, 10];
const ITERATION_TAGS = ["Punchier", "Polarize", "Shorten", "Story", "Data"] as const;

export interface EditorAction {
  id: string;
  emoji: string;
  label: string;
  placeholder: string;
  audience: string;
  tone: string;
  category: string;
}

const FALLBACK_TEMPLATES: EditorAction[] = [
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

const FALLBACK_TRENDS = [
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
  }
];

const EMOJI_TO_ICON: Record<string, React.ComponentType<any>> = {
  "🚀": Rocket,
  "🧠": Brain,
  "🔥": Flame,
  "📈": TrendingUp,
  "🎤": Mic,
  "💡": Lightbulb
};

function formatCategoryLabel(category: string): string {
  const trimmed = category.trim();
  if (!trimmed) return "";
  return trimmed
    .split(/\s+/)
    .map((word, idx) => {
      if (word.toUpperCase() === "AI") return "AI";
      const lower = word.toLowerCase();
      return idx === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
    })
    .join(" ");
}

// ── Types ──────────────────────────────────────────────────────
interface EditorProps {
  post: Partial<Post> | null;
  userId: string;
  onPostUpdated: (post: Post) => void;
  onStartNewPost: () => void;
  onDeletePost: (id: string) => void;
  weeklyPostCount: number;
  weeklyGoal: number;
  postsToReview: Post[];
  starterIdea?: string;
  onStarterIdeaConsumed?: () => void;
  calendarContext?: {
    intent: "create" | "schedule";
    dateISO: string;
  } | null;
  onClearCalendarContext?: () => void;
  onNavigate: (tab: string) => void;
}

type EditorPhase = "select" | "input" | "result";

function toUnicodeBold(text: string): string {
  let result = "";
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (code === undefined) {
      result += ch;
      continue;
    }

    if (code >= 65 && code <= 90) {
      result += String.fromCodePoint(0x1D400 + (code - 65));
    } else if (code >= 97 && code <= 122) {
      result += String.fromCodePoint(0x1D41A + (code - 97));
    } else if (code >= 48 && code <= 57) {
      result += String.fromCodePoint(0x1D7CE + (code - 48));
    } else {
      result += ch;
    }
  }
  return result;
}

function convertMarkdownBoldToUnicode(text: string): string {
  // LinkedIn does not render markdown, so convert **bold** to Unicode bold letters for copy-paste.
  const withUnicodeBold = text.replace(/\*\*([\s\S]+?)\*\*/g, (_, inner: string) => toUnicodeBold(inner));
  return withUnicodeBold.replace(/\*\*/g, "");
}

function extractHashtagsFromText(text: string): string[] {
  const matches = String(text || "").match(/(^|\s)#([A-Za-z][A-Za-z0-9_]{1,29})/g) || [];
  const normalized = matches
    .map((m) => m.trim())
    .map((m) => (m.startsWith("#") ? m : `#${m.replace(/^\s+/, "")}`));
  return [...new Set(normalized)];
}

const getDraftKey = (uid?: string) => uid ? `postaura_draft_${uid}` : "postaura_draft_guest";
const getDismissedKey = (uid?: string) => uid ? `postaura_draft_dismissed_${uid}` : "postaura_draft_dismissed_guest";

const getSavedDraft = (uid?: string) => {
  try {
    const key = getDraftKey(uid);
    let raw = localStorage.getItem(key);
    // Legacy migration: if user-scoped key is empty and legacy draft exists, migrate it
    if (!raw && uid) {
      const legacy = localStorage.getItem("postaura_last_draft");
      if (legacy) {
        try {
          const parsed = JSON.parse(legacy);
          if (!parsed.userId || parsed.userId === uid) {
            raw = legacy;
            localStorage.setItem(key, legacy);
          }
        } catch { }
      }
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const hasRawInput = typeof parsed.rawInput === "string" && parsed.rawInput.trim().length > 0;
    const hasContent = typeof parsed.content === "string" && parsed.content.trim().length > 0;
    if (hasRawInput || hasContent) {
      return parsed;
    }
    return null;
  } catch (e) {
    console.warn("Failed to parse draft from localStorage", e);
    return null;
  }
};

// ── Component ──────────────────────────────────────────────────
export function Editor({ post, userId, onPostUpdated, onStartNewPost, onDeletePost, weeklyPostCount: _weeklyPostCount, weeklyGoal: _weeklyGoal, postsToReview, starterIdea, onStarterIdeaConsumed, calendarContext, onClearCalendarContext }: EditorProps) {
  // Core state
  const navigate = useNavigate();
  const [phase, setPhase] = useState<EditorPhase>("select");
  const [selectedAction, setSelectedAction] = useState<EditorAction | null>(null);
  const [rawInput, setRawInput] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customAudience, setCustomAudience] = useState("");
  const [customTone, setCustomTone] = useState("");
  const [takeaway, setTakeaway] = useState("");

  // Live Score State
  const [score, setScore] = useState<ScoreResult | null>(null);
  const [previousScore, setPreviousScore] = useState<number | null>(null);
  const [scoreDelta, setScoreDelta] = useState<number | null>(null);
  const [showDeltaCelebration, setShowDeltaCelebration] = useState(false);

  // Draft banner & generation state
  const [showDraftBanner, setShowDraftBanner] = useState(false);
  const [savedDraft, setSavedDraft] = useState<any>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);
  const isMac = typeof window !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent || "");

  // Focus Mode Placeholder State (supporting Focus Mode architecture later)
  const isFocusMode = false;

  const [bestPostingTime, setBestPostingTime] = useState<{ label: string; reason: string } | null>(null);

  // Caching Suggested Engagement Window to remain rock-stable while writing
  const [cachedRecommendation, setCachedRecommendation] = useState<{ label: string; reasons: string[] } | null>(null);

  // Inline AI Hook Assistant State
  const [isHookAssistantOpen, setIsHookAssistantOpen] = useState(false);
  const [isGeneratingHooks, setIsGeneratingHooks] = useState(false);
  const [generatedHooks, setGeneratedHooks] = useState<string[]>([]);
  const [hookError, setHookError] = useState<string | null>(null);
  const [lastHookAnalyzedContent, setLastHookAnalyzedContent] = useState("");

  // Dynamic Personalized Trend Engine State
  const [trends, setTrends] = useState<PersonalizedTrendsResult | null>(null);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [isLoadingTopics, setIsLoadingTopics] = useState(false);

  useEffect(() => {
    if (phase === "select" && userId) {
      let cancelled = false;
      let retryTimer: ReturnType<typeof setTimeout> | undefined;

      const fetchTrends = async () => {
        // Fetch templates in parallel (extremely fast)
        const fetchTemplates = async () => {
          try {
            setIsLoadingTemplates(true);
            const templates = await getPersonalizedTemplates();
            if (cancelled) return;
            setTrends((prev) => ({
              trendingTopics: prev?.trendingTopics || [],
              postTemplates: templates,
            }));
          } catch (err) {
            console.warn("[Editor] Failed to fetch personalized templates:", err);
          } finally {
            if (!cancelled) setIsLoadingTemplates(false);
          }
        };

        // Fetch trending topics in parallel (retries once automatically if cold-start returned fallback IDs)
        const fetchTopics = async (allowRetry = true) => {
          try {
            setIsLoadingTopics(true);
            const topics = await getPersonalizedTopics();
            if (cancelled) return;
            setTrends((prev) => ({
              trendingTopics: topics,
              postTemplates: prev?.postTemplates || [],
            }));
            const onlyFallback = topics.length === 0 || topics.every((t) => t.id.startsWith("f_"));
            if (allowRetry && onlyFallback) {
              retryTimer = setTimeout(() => {
                if (!cancelled) void fetchTopics(false);
              }, 4500);
            }
          } catch (err) {
            console.warn("[Editor] Failed to fetch personalized topics:", err);
          } finally {
            if (!cancelled) setIsLoadingTopics(false);
          }
        };

        // Trigger both fetches in parallel
        Promise.all([fetchTemplates(), fetchTopics()]);
      };
      fetchTrends();

      return () => {
        cancelled = true;
        if (retryTimer) clearTimeout(retryTimer);
      };
    }
  }, [phase, userId]);

  useEffect(() => {
    if (bestPostingTime) {
      const reasonsList = bestPostingTime.reason ? bestPostingTime.reason.split("\n") : [];
      setCachedRecommendation({
        label: bestPostingTime.label,
        reasons: reasonsList
      });
    } else {
      setCachedRecommendation(null);
    }
  }, [bestPostingTime]);

  // Post state
  const [content, setContent] = useState("");
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);

  // UI state
  const [isGenerating, setIsGenerating] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [iterationInstruction, setIterationInstruction] = useState("");
  const [copied, setCopied] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [manualCopyText, setManualCopyText] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const copiedTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [feedbackState, setFeedbackState] = useState<"pending" | "approved" | "rejected" | "fixing">("pending");
  const [showFeedbackOptions, setShowFeedbackOptions] = useState(false);
  const [voiceTags, setVoiceTags] = useState<string[]>([]);
  const [postsAnalyzed, setPostsAnalyzed] = useState(0);
  const [showPostQualityFeedback, setShowPostQualityFeedback] = useState(false);
  const [postQualityRating, setPostQualityRating] = useState<"liked" | "disliked" | null>(null);
  const [alternativeHashtags, setAlternativeHashtags] = useState<string[]>([]);
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [hashtagCount, setHashtagCount] = useState<3 | 5 | 10>(5);
  const [currentPostId, setCurrentPostId] = useState<string | null>(null);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleMessage, setScheduleMessage] = useState<string | null>(null);

  // Lock and iterate state
  const [isLocked, setIsLocked] = useState(false);
  const [lockedBaseContent, setLockedBaseContent] = useState("");
  const [borderAnimKey, setBorderAnimKey] = useState(0);
  const [isIteratingTag, setIsIteratingTag] = useState(false);
  const [lockWarning, setLockWarning] = useState<string | null>(null);
  const [iterationError, setIterationError] = useState<string | null>(null);
  const [contentOpacity, setContentOpacity] = useState(1);
  const [fadeDurationMs, setFadeDurationMs] = useState(150);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevHashtagCountRef = useRef<3 | 5 | 10>(5);
  const hookContainerRef = useRef<HTMLDivElement>(null);
  const bodyContainerRef = useRef<HTMLDivElement>(null);
  const hashtagsContainerRef = useRef<HTMLDivElement>(null);
  const copyButtonRef = useRef<HTMLButtonElement>(null);

  // ── Sync with post prop ────────────────────────────────────
  useEffect(() => {
    if (post && post.content) {
      setTopic(post.topic || "");
      setAudience(post.audience || "");
      setTone(post.tone || "");
      setContent(post.content || "");
      setHistory(post.history || []);
      setCurrentPostId(post.id || null);
      setHashtags(post.hashtags || []);
      if ((post.hashtags || []).length === 3 || (post.hashtags || []).length === 5 || (post.hashtags || []).length === 10) {
        const c = (post.hashtags || []).length as 3 | 5 | 10;
        setHashtagCount(c);
        prevHashtagCountRef.current = c;
      } else {
        setHashtagCount(5);
        prevHashtagCountRef.current = 5;
      }
      setAlternativeHashtags([]);
      setBestPostingTime(post.bestPostingTime || null);
      setPhase("result");
    } else {
      // Reset for new post
      setPhase("select");
      setSelectedAction(null);
      setRawInput("");
      setTakeaway("");
      setContent("");
      setTopic("");
      setAudience("");
      setTone("");
      setHistory([]);
      setCurrentPostId(null);
      setShowAdvanced(false);
      setShowHistory(false);
      setIsEditing(false);
      setHashtags([]);
      setAlternativeHashtags([]);
      setHashtagCount(5);
      setBestPostingTime(null);
      setIsLocked(false);
      setLockedBaseContent("");
      setLockWarning(null);
      setIterationError(null);
      setIsIteratingTag(false);
    }
  }, [post]);

  // Auto-focus input when entering input phase
  useEffect(() => {
    if (phase === "input" && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [phase]);

  // Progressive fallback for browsers without CSS field-sizing: content
  useEffect(() => {
    const el = inputRef.current;
    if (!el || phase !== "select") return;
    if (typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content")) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(160, el.scrollHeight)}px`;
  }, [rawInput, phase]);

  useEffect(() => {
    if (!starterIdea) return;
    setPhase("select");
    setSelectedAction(null);
    setRawInput(starterIdea);
    setTakeaway("");
    setContent("");
    setTopic("");
    setAudience("");
    setTone("");
    setHistory([]);
    setHashtags([]);
    setAlternativeHashtags([]);
    setHashtagCount(5);
    setBestPostingTime(null);
    setShowAdvanced(false);
    setShowHistory(false);
    setIsEditing(false);
    onStarterIdeaConsumed?.();
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [starterIdea, onStarterIdeaConsumed]);

  // ── Auto-load Last Draft ───────────────────────────────────
  useEffect(() => {
    if (post?.content || currentPostId) {
      setShowDraftBanner(false);
      return;
    }

    try {
      const isDismissed = sessionStorage.getItem(getDismissedKey(userId)) === "true";
      if (isDismissed) {
        setShowDraftBanner(false);
        return;
      }
    } catch { }

    const draft = getSavedDraft(userId);
    if (draft) {
      const isAlreadyInEditor =
        Boolean(draft.rawInput && draft.rawInput.trim() === rawInput.trim()) ||
        Boolean(draft.content && draft.content.trim() === content.trim());

      if (!isAlreadyInEditor) {
        setSavedDraft(draft);
        setShowDraftBanner(true);
      } else {
        setShowDraftBanner(false);
      }
    } else {
      setShowDraftBanner(false);
    }
  }, [post, currentPostId, userId]);

  const handleRestoreDraft = () => {
    if (savedDraft) {
      const hasExistingContent =
        (rawInput.trim().length > 0 && rawInput.trim() !== (savedDraft.rawInput || "").trim()) ||
        (content.trim().length > 0 && content.trim() !== (savedDraft.content || "").trim());

      if (hasExistingContent) {
        const confirmOverwrite = window.confirm(
          "Your editor contains unsaved writing. Restoring this draft will replace what you've typed. Do you want to continue?"
        );
        if (!confirmOverwrite) {
          return;
        }
      }

      setContent(savedDraft.content || "");
      setRawInput(savedDraft.rawInput || "");
      setTakeaway(savedDraft.takeaway || "");
      setTopic(savedDraft.topic || "");

      const actionId = savedDraft.selectedActionId || savedDraft.selectedAction?.id;
      let resolvedAction = null;
      if (actionId) {
        const action = (trends?.postTemplates || FALLBACK_TEMPLATES).find(a => a.id === actionId) || FALLBACK_TEMPLATES.find(a => a.id === actionId);
        if (action) {
          setSelectedAction(action);
          resolvedAction = action;
        }
      }

      if (savedDraft.content) {
        setPhase("result");
      } else if (resolvedAction) {
        setPhase("input");
      } else {
        setPhase("select");
      }

      setShowDraftBanner(false);
    }
  };

  const handleDismissDraft = () => {
    // Preserve recoverable draft in localStorage; record dismissal in sessionStorage for this session
    try {
      sessionStorage.setItem(getDismissedKey(userId), "true");
    } catch { }
    setShowDraftBanner(false);
  };

  // ── Auto-save Draft (debounced 600ms, >10 characters) ──────
  useEffect(() => {
    const textToSave = content || rawInput;
    if (textToSave.trim().length < 10) {
      return;
    }

    const timer = setTimeout(() => {
      const draftObj = {
        content,
        rawInput,
        takeaway,
        topic,
        selectedActionId: selectedAction?.id,
        timestamp: Date.now(),
        userId
      };
      try {
        localStorage.setItem(getDraftKey(userId), JSON.stringify(draftObj));
      } catch (e) {
        console.warn("Failed to auto-save draft", e);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [content, rawInput, takeaway, topic, selectedAction, userId]);

  // ── Debounced Score Calculator (300ms, frozen during generating) ─
  useEffect(() => {
    if (isGenerating) return; // Completely freeze calculations during generation
    if (!content.trim()) {
      setScore(null);
      return;
    }

    const timer = setTimeout(() => {
      setScore(scorePost(content));
    }, 300);

    return () => clearTimeout(timer);
  }, [content, isGenerating]);

  // ── Score Delta (Dopamine Loop, positive-only) ─────────────
  useEffect(() => {
    if (!isGenerating && previousScore !== null && content.trim()) {
      const newScoreVal = scorePost(content).total;
      if (newScoreVal > previousScore) {
        setScoreDelta(newScoreVal - previousScore);
        setShowDeltaCelebration(true);
        const celebrationTimer = setTimeout(() => {
          setShowDeltaCelebration(false);
          setPreviousScore(null);
          setScoreDelta(null);
        }, 4000);
        return () => clearTimeout(celebrationTimer);
      } else {
        // Silent update if equal or lower
        setPreviousScore(null);
        setScoreDelta(null);
        setShowDeltaCelebration(false);
      }
    }
  }, [isGenerating, content]);

  // ── Keyboard Shortcut listener (Cmd+Shift+P) ───────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      if (isCmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'p') {
        const active = document.activeElement;
        const isEditingInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');

        // Block shortcut if they are focusing inside a form input to avoid layout collision
        if (isEditingInput && active !== inputRef.current) {
          return;
        }

        if (content && phase === "result" && !isGenerating) {
          e.preventDefault();
          const currentScoreVal = score ? score.total : scorePost(content).total;
          setPreviousScore(currentScoreVal);
          handleIterate("Make this post punchier, more conversational, and improve the curiosity gap in the hook.");
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [content, phase, isGenerating, score]);

  // ── Regenerate hashtags when count changes in result phase ──
  useEffect(() => {
    if (phase !== "result" || !content || !topic || !audience || !tone) return;
    if (hashtagCount === prevHashtagCountRef.current) return; // Only regen if count actually changed

    const prevCount = prevHashtagCountRef.current;
    prevHashtagCountRef.current = hashtagCount;

    const regenerateHashtags = async () => {
      try {
        setIsGenerating(true);
        const { hashtags: newHashtags } = await iteratePost(
          content,
          `Change the number of hashtags from ${prevCount} to ${hashtagCount}`,
          topic,
          audience,
          hashtags,
          hashtagCount
        );
        setHashtags(newHashtags || []);
      } catch (error: any) {
        console.error("Hashtag regeneration error:", error);
      } finally {
        setIsGenerating(false);
      }
    };

    regenerateHashtags();
  }, [hashtagCount, phase, content, topic, audience, tone, hashtags]);

  // ── Handlers ───────────────────────────────────────────────
  const handleSelectAction = (action: EditorAction) => {
    setSelectedAction(action);
    setCustomAudience(action.audience);
    setCustomTone(action.tone);
    setPhase("input");
  };

  const handleGenerate = async (inputOverride?: string) => {
    const targetInput = inputOverride || rawInput;
    if (isSubmittingRef.current || isGenerating || !targetInput.trim()) return;

    isSubmittingRef.current = true;
    setGenerationError(null);

    const finalAudience = showAdvanced && customAudience ? customAudience : (selectedAction?.audience || "College Students");
    const finalTone = showAdvanced && customTone ? customTone : (selectedAction?.tone || "Conversational");

    setTopic(targetInput);
    setAudience(finalAudience);
    setTone(finalTone);
    setIsGenerating(true);

    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const { result: generatedText, voiceTags: tags, postsAnalyzed: count, hashtags: generatedHashtags, bestPostingTime: generatedBestTime } = await synthesizePost(targetInput, takeaway, finalAudience, finalTone, hashtagCount, tz);
      setVoiceTags(tags);
      setPostsAnalyzed(count);
      setHashtags(generatedHashtags || []);
      setBestPostingTime(generatedBestTime || null);

      const newHistoryItem: HistoryItem = {
        content: generatedText,
        label: "Initial Generation",
        timestamp: new Date(),
      };

      const newHistory = [newHistoryItem];
      setContent(generatedText);
      setHistory(newHistory);
      setPhase("result");
      setIsLocked(false);
      setLockedBaseContent("");
      setLockWarning(null);
      setIterationError(null);
      setIsIteratingTag(false);
      setContentOpacity(1);
      setFeedbackState("pending");
      setShowFeedbackOptions(false);

      // After a brief delay, show post quality feedback
      setTimeout(() => {
        setShowPostQualityFeedback(true);
      }, 1500);

      await savePost(targetInput, finalAudience, finalTone, generatedText, newHistory, generatedHashtags || [], generatedBestTime || null);
    } catch (error: any) {
      console.error("Synthesize error:", error);
      const msg = error?.message || "";
      if (msg === "UPGRADE_REQUIRED" || msg.includes("free") || msg.includes("upgrade") || msg.includes("trial")) {
        navigate('/billing', { state: { error: msg } });
      } else if (msg === "QUOTA_EXCEEDED" || msg.toLowerCase().includes("quota")) {
        setGenerationError("AI generation quota reached. Please wait a moment or try again later.");
      } else {
        setGenerationError("Unable to generate post right now. Please verify your connection and try again.");
      }
    } finally {
      setIsGenerating(false);
      isSubmittingRef.current = false;
    }
  };


  const handleLockPost = () => {
    setIsLocked(true);
    setLockedBaseContent(content);
    setLockWarning(null);
    setIterationError(null);
    setBorderAnimKey((prev) => prev + 1);
  };

  const handleUnlockAndSetNewBase = () => {
    setLockedBaseContent(content);
    setIsLocked(true);
    setLockWarning(null);
    setIterationError(null);
    setBorderAnimKey((prev) => prev + 1);
  };

  const handleTagClick = async (tagName: typeof ITERATION_TAGS[number]) => {
    if (!isLocked) {
      setLockWarning("Lock your post first.");
      return;
    }

    setLockWarning(null);
    setIterationError(null);
    setIsIteratingTag(true);
    setIsGenerating(true);

    try {
      const { result, hashtags: iteratedHashtags } = await iteratePost(
        lockedBaseContent,
        tagName,
        topic,
        audience,
        hashtags,
        hashtagCount
      );

      const safeHashtags = iteratedHashtags.length > 0 ? iteratedHashtags : hashtags;
      const newHistoryItem: HistoryItem = {
        content: result,
        label: tagName,
        timestamp: new Date(),
      };
      const newHistory = [...history, newHistoryItem];

      // Cross-fade: opacity 1 -> 0 over 150ms
      setFadeDurationMs(150);
      setContentOpacity(0);
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Content swaps while opacity is 0
      setContent(result);
      setHashtags(safeHashtags);
      setHistory(newHistory);
      setIsIteratingTag(false);

      // Cross-fade: opacity 0 -> 1 over 200ms
      setFadeDurationMs(200);
      setContentOpacity(1);
      await new Promise((resolve) => setTimeout(resolve, 200));

      await savePost(topic, audience, tone, result, newHistory, safeHashtags, bestPostingTime);
    } catch (error: any) {
      console.error("Tag iteration error:", error);
      setIsIteratingTag(false);
      setFadeDurationMs(200);
      setContentOpacity(1);
      setIterationError("Generation failed. Try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleIterate = async (instruction: string) => {
    if (isGenerating || !content || !instruction.trim()) return;

    setIsGenerating(true);
    try {
      const { result, hashtags: iteratedHashtags } = await iteratePost(content, instruction, topic, audience, hashtags, hashtagCount);
      const safeHashtags = iteratedHashtags.length > 0 ? iteratedHashtags : hashtags;
      const newHistoryItem: HistoryItem = {
        content: result,
        label: instruction,
        timestamp: new Date(),
      };
      const newHistory = [...history, newHistoryItem];
      setContent(result);
      setHashtags(safeHashtags);
      setHistory(newHistory);
      setIterationInstruction("");

      await savePost(topic, audience, tone, result, newHistory, safeHashtags, bestPostingTime);
    } catch (error: any) {
      console.error("Iterate error:", error);
      if (error.message === "UPGRADE_REQUIRED" || error.message.includes("free") || error.message.includes("upgrade") || error.message.includes("trial")) {
        navigate('/billing', { state: { error: error.message } });
      } else if (error.message === "QUOTA_EXCEEDED") {
        alert("Gemini API quota exceeded. Try again later.");
      } else {
        alert("Failed to iterate. Please try again.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUndo = async () => {
    if (history.length <= 1) return;
    const newHistory = history.slice(0, -1);
    const previousItem = newHistory[newHistory.length - 1];
    setContent(previousItem.content);
    setHistory(newHistory);
    await savePost(topic, audience, tone, previousItem.content, newHistory, hashtags, bestPostingTime);
  };

  const handleRevertTo = async (index: number) => {
    const selectedItem = history[index];
    const newHistory = history.slice(0, index + 1);
    setContent(selectedItem.content);
    setHistory(newHistory);
    setShowHistory(false);
    await savePost(topic, audience, tone, selectedItem.content, newHistory, hashtags, bestPostingTime);
  };

  const handleDeleteHistoryItem = async (index: number) => {
    if (history.length <= 1) return;
    const newHistory = history.filter((_, i) => i !== index);
    if (index === history.length - 1) {
      const lastItem = newHistory[newHistory.length - 1];
      setContent(lastItem.content);
    }
    setHistory(newHistory);
    await savePost(topic, audience, tone, content, newHistory, hashtags, bestPostingTime);
  };

  const savePost = async (
    t: string,
    a: string,
    tn: string,
    c: string,
    h: HistoryItem[],
    tags: string[],
    bestTime: { label: string; reason: string } | null,
  ) => {
    try {
      if (post?.id) {
        const postRef = doc(db, "posts", post.id);
        setCurrentPostId(post.id);
        await updateDoc(postRef, {
          topic: t, audience: a, tone: tn, content: c, history: h,
          hashtags: tags,
          bestPostingTime: bestTime,
          updatedAt: serverTimestamp(),
        });
        onPostUpdated({
          ...post,
          topic: t,
          audience: a,
          tone: tn,
          content: c,
          history: h,
          hashtags: tags,
          bestPostingTime: bestTime,
          updatedAt: new Date(),
        } as Post);
      } else {
        const newPostRef = doc(collection(db, "posts"));
        const newPostData = {
          userId, topic: t, audience: a, tone: tn, content: c, history: h,
          hashtags: tags,
          bestPostingTime: bestTime,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        };
        await setDoc(newPostRef, newPostData);
        setCurrentPostId(newPostRef.id);
        onPostUpdated({ ...newPostData, id: newPostRef.id, createdAt: new Date(), updatedAt: new Date() } as Post);
      }
    } catch (error) {
      console.error("Error saving post:", error);
      alert("Post generated successfully but failed to save in your profile. Please check your connection or try again.");
    }
  };

  const copyToClipboard = async () => {
    if (isCopying || !content.trim()) return;

    setIsCopying(true);
    setCopyError(null);

    const linkedInReadyContent = convertMarkdownBoldToUnicode(content);
    const fallbackHashtags = extractHashtagsFromText(linkedInReadyContent);
    const finalHashtags = hashtags.length > 0 ? hashtags : fallbackHashtags;
    const containsHashtags = linkedInReadyContent.includes("#");
    const hashtagLine = (!containsHashtags && finalHashtags.length > 0) ? `\n\n${finalHashtags.join(" ")}` : "";
    const fullText = `${linkedInReadyContent}${hashtagLine}`.trim();

    if (!fullText) {
      setIsCopying(false);
      return;
    }

    let writeSuccess = false;

    // 1. Primary: Async Clipboard API (requires secure context / user gesture)
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(fullText);
        writeSuccess = true;
      } catch (clipErr) {
        console.warn("[Editor] navigator.clipboard.writeText failed:", clipErr);
      }
    }

    // 2. Fallback: document.execCommand('copy') via temporary textarea
    if (!writeSuccess && typeof document !== "undefined") {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = fullText;
        textarea.style.position = "fixed";
        textarea.style.top = "0";
        textarea.style.left = "0";
        textarea.style.width = "2em";
        textarea.style.height = "2em";
        textarea.style.padding = "0";
        textarea.style.border = "none";
        textarea.style.outline = "none";
        textarea.style.boxShadow = "none";
        textarea.style.background = "transparent";
        textarea.setAttribute("readonly", "");
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, fullText.length);
        writeSuccess = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch (execErr) {
        console.warn("[Editor] execCommand fallback failed:", execErr);
      }
    }

    if (writeSuccess) {
      setCopied(true);
      setCopyError(null);
      setManualCopyText("");

      // Clear draft on verified successful copy/publish
      localStorage.removeItem(getDraftKey(userId));
      localStorage.removeItem("postaura_last_draft");
      try { sessionStorage.removeItem(getDismissedKey(userId)); } catch { }

      if (copiedTimeoutRef.current) {
        clearTimeout(copiedTimeoutRef.current);
      }
      copiedTimeoutRef.current = setTimeout(() => setCopied(false), 2500);

      // Mark copiedAt for the 24h review loop
      if (post?.id) {
        const postRef = doc(db, "posts", post.id);
        updateDoc(postRef, { copiedAt: serverTimestamp() }).catch(e => console.warn("copiedAt update failed:", e));
      }
    } else {
      setCopied(false);
      setCopyError("Clipboard access was blocked by your browser. You can select and copy your post manually below.");
      setManualCopyText(fullText);
    }

    setIsCopying(false);
  };

  // ── Handle performance review ───────────────────────────────
  const handlePerformanceReview = async (postId: string, rating: "hot" | "average" | "flopped") => {
    try {
      const postRef = doc(db, "posts", postId);
      await updateDoc(postRef, { performance: rating });
      setReviewMessage("Review submitted! Thank you.");
      setTimeout(() => setReviewMessage(null), 3000);
    } catch (error) {
      console.error("Performance review error:", error);
    }
  };

  const handleStartNew = () => {
    setPhase("select");
    setSelectedAction(null);
    setRawInput("");
    setTakeaway("");
    setContent("");
    setTopic("");
    setAudience("");
    setTone("");
    setHistory([]);
    setCurrentPostId(null);
    setHashtags([]);
    setAlternativeHashtags([]);
    setHashtagCount(5);
    setBestPostingTime(null);
    setShowAdvanced(false);
    setShowHistory(false);
    setIsEditing(false);
    setIsLocked(false);
    setLockedBaseContent("");
    setLockWarning(null);
    setIterationError(null);
    setIsIteratingTag(false);
    setContentOpacity(1);
    onClearCalendarContext?.();
    onStartNewPost();
  };

  const calendarTargetDate = calendarContext ? new Date(calendarContext.dateISO) : null;
  const calendarTargetLabel = calendarTargetDate
    ? calendarTargetDate.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })
    : "";

  const getCalendarScheduledDate = () => {
    if (!calendarTargetDate) return null;
    const scheduledDate = new Date(calendarTargetDate);
    scheduledDate.setHours(9, 0, 0, 0);
    if (scheduledDate.getTime() <= Date.now()) {
      scheduledDate.setTime(Date.now() + 10 * 60 * 1000);
    }
    return scheduledDate;
  };

  const handleScheduleForCalendarDate = async () => {
    const postId = post?.id || currentPostId;
    if (!postId || !calendarContext) return;

    const scheduledDate = getCalendarScheduledDate();
    if (!scheduledDate) return;

    try {
      setIsScheduling(true);
      setScheduleMessage(null);
      const user = auth.currentUser;
      if (!user) throw new Error("You must be logged in to schedule a post.");
      const token = await user.getIdToken();

      const response = await fetch(`${getApiBase()}/api/linkedin/schedule`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          postId,
          scheduledAt: scheduledDate.toISOString(),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to schedule post.");
      }

      localStorage.removeItem(getDraftKey(userId));
      localStorage.removeItem("postaura_last_draft");
      try { sessionStorage.removeItem(getDismissedKey(userId)); } catch { }
      setScheduleMessage(`Scheduled for ${scheduledDate.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })}.`);
    } catch (error: any) {
      console.error("Schedule error:", error);
      setScheduleMessage(error.message || "Failed to schedule post.");
    } finally {
      setIsScheduling(false);
    }
  };

  const postLines = content.split("\n");
  const displayHashtags = hashtags.length > 0 ? hashtags : extractHashtagsFromText(content);
  const firstNonEmptyIndex = postLines.findIndex((line) => line.trim().length > 0);
  const hookLine = firstNonEmptyIndex >= 0 ? postLines[firstNonEmptyIndex].replace(/\*\*/g, "").trim() : "";
  const bodyMarkdown = firstNonEmptyIndex >= 0
    ? [...postLines.slice(0, firstNonEmptyIndex), ...postLines.slice(firstNonEmptyIndex + 1)].join("\n")
    : content;

  // ── Send voice feedback to backend ─────────────────────────
  const sendVoiceFeedback = async (type: "approved" | "rejected", reason: string | null) => {
    try {
      const user = auth.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      await fetch(`${getApiBase()}/api/ai/voice-feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ type, reason, content }),
      });
    } catch (e) {
      console.warn("Voice feedback failed:", e);
    }
  };

  const submitPostQualityFeedback = async (rating: "liked" | "disliked") => {
    try {
      const user = auth.currentUser;
      if (!user) return;
      const token = await user.getIdToken();

      await fetch(`${getApiBase()}/api/post-feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          userId: user.uid,
          userName: user.displayName || user.email || "Unknown",
          userEmail: user.email,
          postContent: content,
          topic: topic,
          audience: audience,
          tone: tone,
          rating: rating,
          timestamp: new Date().toISOString(),
        }),
      });

      setPostQualityRating(rating);
      setTimeout(() => setShowPostQualityFeedback(false), 1000);
    } catch (e) {
      console.warn("Post quality feedback failed:", e);
    }
  };

  // ── Inline AI Hook Assistant Logic ─────────────────────────
  interface HookTag {
    text: string;
    isStrength: boolean;
  }

  const getHookTags = (hookText: string): HookTag[] => {
    const tags: HookTag[] = [];
    const trimmed = hookText.trim();

    // 1. curiosity (has question mark or curiosity power words)
    const hasQuestion = trimmed.includes('?');
    const hasCuriosityWords = /secret|truth|never|nobody|always/i.test(trimmed);
    if (hasQuestion || hasCuriosityWords) {
      tags.push({ text: "curiosity", isStrength: true });
    } else {
      tags.push({ text: "raise curiosity", isStrength: false });
    }

    // 2. tension (has power word like never, truth, secret, always, stop)
    const hasPowerWord = /never|always|stop|nobody|secret|truth/i.test(trimmed);
    if (hasPowerWord) {
      tags.push({ text: "tension", isStrength: true });
    } else {
      tags.push({ text: "add tension", isStrength: false });
    }

    // 3. specificity (has numbers or power words)
    const hasNumber = /\b\d+\b/.test(trimmed) ||
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|first|second|third)\b/i.test(trimmed);
    if (hasNumber) {
      tags.push({ text: "specificity", isStrength: true });
    } else {
      tags.push({ text: "add contrast", isStrength: false });
    }

    // 4. hook length
    const countWords = (str: string) => str.trim().split(/\s+/).filter(Boolean).length;
    const wordCount = countWords(trimmed);
    if (wordCount > 0 && wordCount < 12) {
      tags.push({ text: "hook length", isStrength: true });
    } else {
      tags.push({ text: "stronger opening", isStrength: false });
    }

    return tags.slice(0, 3); // limit to 3 tags max to avoid visual clutter
  };

  const injectHook = (currentContent: string, newHook: string): string => {
    const lines = currentContent.split("\n");
    const firstNonEmptyIdx = lines.findIndex(line => line.trim().length > 0);

    let formattedHook = newHook.trim();
    if (!formattedHook.startsWith("**") && !formattedHook.endsWith("**")) {
      formattedHook = `**${formattedHook}**`;
    }

    if (firstNonEmptyIdx >= 0) {
      const updatedLines = [...lines];
      updatedLines[firstNonEmptyIdx] = formattedHook;
      return updatedLines.join("\n");
    } else {
      return `${formattedHook}\n\n${currentContent}`;
    }
  };

  const handleUseHook = (selectedHook: string) => {
    const priorScoreVal = score ? score.total : scorePost(content).total;
    setPreviousScore(priorScoreVal);

    const newHistoryItem: HistoryItem = {
      content,
      timestamp: new Date().toISOString(),
      label: "Applied AI Hook",
    };
    setHistory([...history, newHistoryItem]);

    const newContent = injectHook(content, selectedHook);
    setContent(newContent);

    // ── Instant Score Recalculation & Delta Trigger ──
    const newScore = scorePost(newContent);
    setScore(newScore);

    if (newScore.total > priorScoreVal) {
      setScoreDelta(newScore.total - priorScoreVal);
      setShowDeltaCelebration(true);

      setTimeout(() => {
        setShowDeltaCelebration(false);
        setPreviousScore(null);
        setScoreDelta(null);
      }, 4000);
    } else {
      setPreviousScore(null);
      setScoreDelta(null);
      setShowDeltaCelebration(false);
    }

    const draftObj = {
      content: newContent,
      rawInput,
      takeaway,
      topic,
      selectedActionId: selectedAction?.id,
      timestamp: Date.now(),
      userId,
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(getDraftKey(userId), JSON.stringify(draftObj));
    } catch { }
  };

  const handleGenerateHooks = async (forced = false) => {
    if (!content.trim()) return;
    if (!forced && content === lastHookAnalyzedContent && generatedHooks.length > 0) {
      return;
    }

    try {
      setIsGeneratingHooks(true);
      setHookError(null);
      const result = await generateHooks(content);
      setGeneratedHooks(result);
      setLastHookAnalyzedContent(content);
    } catch (err: any) {
      console.error("Hook assistant generation error:", err);
      setHookError(err.message || "Failed to generate custom hooks.");
    } finally {
      setIsGeneratingHooks(false);
    }
  };

  // ── RENDER ─────────────────────────────────────────────────
  const isDraftAlreadyInEditor = Boolean(
    savedDraft && (
      (savedDraft.rawInput && savedDraft.rawInput.trim() === rawInput.trim()) ||
      (savedDraft.content && savedDraft.content.trim() === content.trim())
    )
  );
  const shouldShowDraftBanner = showDraftBanner && savedDraft && !isDraftAlreadyInEditor && !post?.content && !currentPostId;

  return (
    <div className={`flex-1 flex flex-col h-full overflow-hidden bg-background transition-all duration-300 ${isFocusMode ? "focus-mode-active" : ""}`}>
      <div id="editor-scroll-container" className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto w-full px-4 py-6 md:px-8 md:py-10 space-y-10">

          {/* Draft banner notice: compact, secondary, accessible */}
          {shouldShowDraftBanner && (
            <div
              role="region"
              aria-label="Unsaved draft recovery"
              className="rounded-xl border border-primary/25 bg-card/85 px-4 py-3 shadow-sm transition-all animate-in fade-in slide-in-from-top-1 duration-200"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      Continue your draft?
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      An unsaved draft from your previous session is available.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <Button
                    id="restore-draft-btn"
                    type="button"
                    size="sm"
                    onClick={handleRestoreDraft}
                    className="h-8 px-3 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg shadow-sm"
                  >
                    Restore draft
                  </Button>
                  <button
                    type="button"
                    onClick={handleDismissDraft}
                    aria-label="Dismiss draft restoration"
                    className="h-8 w-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent,#CE5027)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Removed Getting Started block, moved to widget ── */}

          {calendarContext && calendarTargetDate && (
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)]">
                    <CalendarPlus className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--pa-text-primary)]">
                      {calendarContext.intent === "schedule" ? "Scheduling post" : "Creating post"} for {calendarTargetLabel}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Write the post normally. Postaura will keep this calendar date as workflow context.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearCalendarContext}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Clear calendar context"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── Post Performance Review (24h+ unreviewed) ── */}
          {postsToReview.length > 0 && phase === "select" && (
            <div className="space-y-3">
              {postsToReview.slice(0, 2).map((reviewPost) => (
                <div key={reviewPost.id} className="bg-card border border-border rounded-xl p-4 animate-in fade-in slide-in-from-top-2 duration-300">
                  <p className="text-sm font-semibold mb-1">How did this post perform?</p>
                  <p className="text-xs text-muted-foreground mb-3 line-clamp-2 italic">
                    "{reviewPost.content.replace(/\*/g, '').slice(0, 100).replace(/\n/g, ' ')}…"
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handlePerformanceReview(reviewPost.id!, "hot")}
                      className="flex-1 h-9 rounded-lg text-xs font-medium border border-emerald-500/20 bg-emerald-500/5 hover:bg-emerald-500/15 transition-all flex items-center justify-center gap-1.5"
                    >
                      Performed well
                    </button>
                    <button
                      onClick={() => handlePerformanceReview(reviewPost.id!, "average")}
                      className="flex-1 h-9 rounded-lg text-xs font-medium border border-border bg-muted/20 hover:bg-muted/40 transition-all flex items-center justify-center gap-1.5"
                    >
                      Average
                    </button>
                    <button
                      onClick={() => handlePerformanceReview(reviewPost.id!, "flopped")}
                      className="flex-1 h-9 rounded-lg text-xs font-medium border border-rose-500/20 bg-rose-500/5 hover:bg-rose-500/15 transition-all flex items-center justify-center gap-1.5"
                    >
                      Needs work
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {reviewMessage && (
            <div className="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 p-3 rounded-xl border border-emerald-200 dark:border-emerald-500/20 text-sm font-medium animate-in fade-in slide-in-from-top-2 flex items-center gap-2">
              <Check className="h-4 w-4" />
              {reviewMessage}
            </div>
          )}

          {/* ═══════ PHASE: SELECT ═══════ */}
          {phase === "select" && (
            <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {post?.id && (
                <button
                  onClick={handleStartNew}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                >
                  ← Clear selection & start a new post
                </button>
              )}

              {/* Top: Primary Action */}
              <div className="space-y-4 pt-2">
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                  What's on your mind today?
                </h2>

                {/* Single continuous input card */}
                <div className="w-full rounded-2xl border border-stone-800 bg-stone-900 transition-colors has-[textarea:focus-visible]:border-[#D4522A] has-[textarea:focus-visible]:ring-2 has-[textarea:focus-visible]:ring-[#D4522A] flex flex-col">
                  <textarea
                    id="post-raw-input"
                    ref={inputRef}
                    autoFocus={typeof window !== "undefined" && window.innerWidth >= 768}
                    aria-label="Post content input"
                    value={rawInput}
                    onChange={(e) => {
                      setRawInput(e.target.value);
                      if (generationError) setGenerationError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        handleGenerate();
                      }
                    }}
                    placeholder="Start with an idea, experience, lesson, or story…"
                    className="w-full min-h-[160px] field-sizing-content resize-none border-0 bg-transparent px-6 pt-5 pb-3 text-base sm:text-lg leading-relaxed placeholder:text-muted-foreground/70 focus-visible:outline-none text-foreground font-sans"
                  />

                  <div className="px-6 pt-2 pb-5 flex justify-end">
                    <div className="flex flex-col items-center">
                      <button
                        id="generate-post-btn"
                        type="button"
                        onClick={() => handleGenerate()}
                        disabled={!rawInput.trim() || isGenerating}
                        className={`h-10 px-5 rounded-[6px] shadow-none text-sm font-semibold inline-flex items-center justify-center transition-colors opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus-visible:ring-offset-2 focus-visible:ring-offset-stone-900 ${!rawInput.trim() || isGenerating
                            ? "bg-stone-800 text-stone-500 cursor-not-allowed"
                            : "bg-[#D4522A] hover:bg-[#B74E24] text-stone-100 cursor-pointer"
                          }`}
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            Generating…
                          </>
                        ) : (
                          "Generate Post"
                        )}
                      </button>
                      <span className="mt-1.5 text-[11px] text-stone-500 leading-none select-none">
                        {isMac ? "⌘ Enter" : "Ctrl Enter"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-start">
                  <button
                    id="quick-prompt-btn"
                    type="button"
                    onClick={() => {
                      setRawInput("3 lessons I learned scaling an engineering team in 2026");
                      if (generationError) setGenerationError(null);
                    }}
                    className="text-xs text-stone-400 hover:text-stone-200 underline underline-offset-4 transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
                  >
                    Use example idea
                  </button>
                </div>

                {/* In-page Error Alert with Retry Action */}
                {generationError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs sm:text-sm text-foreground flex items-center justify-between gap-3 animate-in fade-in duration-200"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AlertCircle className="h-4 w-4 text-destructive shrink-0" aria-hidden="true" />
                      <span className="truncate">{generationError}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleGenerate()}
                        className="h-7 px-2.5 text-xs font-medium border-border/80 hover:bg-destructive/20"
                      >
                        Retry
                      </Button>
                      <button
                        type="button"
                        onClick={() => setGenerationError(null)}
                        aria-label="Dismiss error"
                        className="p-1 text-muted-foreground hover:text-foreground rounded"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Below Input: Dynamic Suggestions */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-primary font-semibold text-xs ml-1">
                  <Flame className="h-4 w-4 animate-pulse" /> Trending for you today
                </div>

                {isLoadingTopics ? (
                  <div className="animate-pulse">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 border-b border-stone-800 w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col">
                    {(trends?.trendingTopics?.length ? trends.trendingTopics : FALLBACK_TRENDS).map((item, index) => (
                      <button
                        id={`trending-topic-btn-${index}`}
                        type="button"
                        key={item.id}
                        onClick={() => {
                          if (isGenerating) return;
                          setRawInput(item.text);
                          handleGenerate(item.text);
                          trackTrendClick(item.id);
                        }}
                        className="text-left py-3 px-1 bg-transparent border-b border-stone-800 transition-colors text-sm font-medium flex items-center justify-between gap-4 text-foreground hover:text-stone-100 group w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-1.5 w-1.5 rounded-full bg-primary/60 group-hover:bg-primary transition-colors shrink-0" />
                          <span className="line-clamp-2 md:line-clamp-1">{item.text}</span>
                        </div>
                        <span className="text-xs font-normal text-stone-500 shrink-0">
                          {formatCategoryLabel(item.category)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Categories */}
              <div className="space-y-3 pt-2">
                <div className="text-xs font-semibold text-muted-foreground ml-1">Turn into a post</div>

                {isLoadingTemplates ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 animate-pulse">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-28 bg-muted/40 rounded-2xl" />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {(trends?.postTemplates || FALLBACK_TEMPLATES).map((action) => (
                      <button
                        key={action.id}
                        onClick={() => {
                          handleSelectAction(action);
                          trackTrendClick(action.id);
                        }}
                        className="group flex flex-col items-center justify-between gap-3 p-4 rounded-xl bg-card border border-border hover:border-primary/30 hover:bg-primary/5 transition-all duration-300 text-center min-h-[110px]"
                      >
                        <div className="w-11 h-11 rounded-lg bg-muted border border-border group-hover:border-primary/20 flex items-center justify-center transition-all">
                          {(() => {
                            const IconComponent = EMOJI_TO_ICON[action.emoji] || Sparkles;
                            return <IconComponent className="w-5 h-5 text-primary group-hover:text-primary transition-colors" />;
                          })()}
                        </div>
                        <span className="font-semibold text-xs text-foreground/80 group-hover:text-foreground leading-tight">
                          {action.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══════ PHASE: INPUT ═══════ */}
          {phase === "input" && selectedAction && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400">
              {/* Back link */}
              <button
                onClick={() => { setPhase("select"); setRawInput(""); setTakeaway(""); setShowAdvanced(false); }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                ← Back
              </button>

              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  {(() => {
                    const ActionIcon = EMOJI_TO_ICON[selectedAction.emoji] || Sparkles;
                    return <ActionIcon className="h-5 w-5 text-primary shrink-0" />;
                  })()}
                  <h2 className="text-xl font-bold tracking-tight">{selectedAction.label}</h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  Tell us in 1–2 lines. That's all we need.
                </p>
              </div>

              <Textarea
                ref={inputRef}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder={selectedAction.placeholder}
                className="min-h-[100px] text-base resize-none rounded-lg border border-border bg-muted/20 focus:border-primary/50 transition-colors"
                disabled={isGenerating}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleGenerate();
                  }
                }}
              />

              {/* Takeaway — mandatory */}
              <div className="space-y-2">
                <label className="text-sm font-semibold flex items-center gap-1.5">
                  What's your main takeaway?
                  <span className="text-xs font-normal text-destructive">*required</span>
                </label>
                <Input
                  value={takeaway}
                  onChange={(e) => setTakeaway(e.target.value)}
                  placeholder='e.g. "AI agents will replace 80% of repetitive dev work"'
                  className="h-11 text-base rounded-lg border border-border bg-muted/20 focus:border-primary/50 transition-colors"
                  disabled={isGenerating}
                />
                <p className="text-[11px] text-muted-foreground">
                  This is YOUR opinion — it's what makes the post sound like you, not a robot.
                </p>
              </div>

              {/* Advanced toggle */}
              <div>
                <button
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                >
                  <Settings2 className="h-3 w-3" />
                  {showAdvanced ? "Hide" : "Customize"} audience & tone
                  <ChevronDown className={`h-3 w-3 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
                </button>

                {showAdvanced && (
                  <div className="mt-3 grid grid-cols-2 gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Audience</label>
                      <select
                        value={customAudience}
                        onChange={(e) => setCustomAudience(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-border bg-muted/20 text-sm"
                      >
                        <option value="College Students">College Students</option>
                        <option value="High School Students">High School Students</option>
                        <option value="General Public">General Public</option>
                        <option value="Parents">Parents</option>
                        <option value="Alumni">Alumni</option>
                        <option value="University Administrators">University Administrators</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Tone</label>
                      <select
                        value={customTone}
                        onChange={(e) => setCustomTone(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-border bg-muted/20 text-sm"
                      >
                        <option value="Professional">Professional</option>
                        <option value="Conversational">Conversational</option>
                        <option value="Inspirational">Inspirational</option>
                        <option value="Controversial">Controversial</option>
                        <option value="Data-driven">Data-driven</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-sans text-muted-foreground">Hashtags</p>
                <div className="flex items-center gap-2">
                  {HASHTAG_COUNT_OPTIONS.map((count) => {
                    const isActive = hashtagCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setHashtagCount(count)}
                        className={`h-9 min-w-12 rounded-lg border px-4 text-sm font-medium transition-all ${isActive
                            ? "bg-primary/10 border-primary/30 text-primary"
                            : "bg-card border-border text-muted-foreground hover:text-foreground"
                          }`}
                        disabled={isGenerating}
                      >
                        {count}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* In-page Error Alert with Retry Action */}
              {generationError && (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs sm:text-sm text-foreground flex items-center justify-between gap-3 animate-in fade-in duration-200"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertCircle className="h-4 w-4 text-destructive shrink-0" aria-hidden="true" />
                    <span className="truncate">{generationError}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleGenerate()}
                      className="h-7 px-2.5 text-xs font-medium border-border/80 hover:bg-destructive/20"
                    >
                      Retry
                    </Button>
                    <button
                      type="button"
                      onClick={() => setGenerationError(null)}
                      aria-label="Dismiss error"
                      className="p-1 text-muted-foreground hover:text-foreground rounded"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Generate button */}
              <Button
                onClick={() => handleGenerate()}
                disabled={!rawInput.trim() || !takeaway.trim() || isGenerating}
                className="pa-btn-primary w-full h-14 rounded-xl text-base font-semibold"
                size="lg"
              >
                {isGenerating ? (
                  <><Loader2 className="h-5 w-5 animate-spin mr-2" /> Crafting your post...</>
                ) : (
                  <><Sparkles className="h-5 w-5 mr-2" /> Generate Post</>
                )}
              </Button>
            </div>
          )}

          {/* ═══════ PHASE: RESULT ═══════ */}
          {phase === "result" && content && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

              <div className="flex items-center justify-between">
                <button
                  onClick={() => setPhase("select")}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                >
                  ← Back to templates
                </button>
                <div className="flex items-center gap-3">
                  {post?.id && (
                    <button
                      onClick={() => {
                        onDeletePost(post.id!);
                        localStorage.removeItem(getDraftKey(userId));
                        localStorage.removeItem("postaura_last_draft");
                        try { sessionStorage.removeItem(getDismissedKey(userId)); } catch { }
                      }}
                      className="text-xs text-destructive hover:text-destructive/80 transition-colors flex items-center gap-1 font-medium"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete this post
                    </button>
                  )}
                  <button
                    onClick={handleStartNew}
                    className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                  >
                    + Start a new post
                  </button>
                </div>
              </div>

              {calendarContext?.intent === "schedule" && calendarTargetDate && (
                <div className="rounded-xl border border-[var(--pa-warning)] bg-[var(--pa-bg-overlay)] p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-[var(--pa-text-primary)]">Ready to schedule this post?</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Calendar target: {calendarTargetLabel}. Default publish time is 9:00 AM.
                      </p>
                      {scheduleMessage && <p className="mt-2 text-xs font-semibold text-[var(--pa-accent)]">{scheduleMessage}</p>}
                    </div>
                    <button
                      onClick={handleScheduleForCalendarDate}
                      disabled={!(post?.id || currentPostId) || isScheduling}
                      className="pa-btn-primary"
                      style={{ height: '40px', padding: '0 20px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                      {isScheduling ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />}
                      Schedule post
                    </button>
                  </div>
                </div>
              )}

              {/* ── Post Card ─────────────────────────────── */}
              <div id="generated-post-card" className="relative rounded-xl border border-border bg-card shadow-md overflow-hidden transition-all duration-300">
                {/* 2px left accent border sliding in from top to bottom using CSS scaleY over 300ms */}
                <div
                  id="post-left-accent-border"
                  key={borderAnimKey}
                  className={`absolute left-0 top-0 bottom-0 w-[2px] bg-[var(--pa-accent,#CE5027)] pointer-events-none origin-top transition-transform ease-out z-10 ${isLocked ? "scale-y-100" : "scale-y-0"
                    }`}
                  style={{
                    transformOrigin: "top",
                    transitionDuration: "300ms",
                  }}
                />

                {/* LinkedIn-style header */}
                <div className="flex items-center gap-3 p-4 pb-3 border-b bg-muted/20 backdrop-blur-sm">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                    <span className="font-bold text-primary text-sm">You</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-sm">Your Name</p>
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1">Just now · <Globe className="h-3 w-3 inline text-muted-foreground" /></p>
                  </div>
                  <div className="flex items-center gap-1.5 relative">
                    {/* Voice Lock Controls */}
                    {isLocked ? (
                      <div className="flex items-center gap-2 mr-2">
                        <span
                          id="voice-locked-label"
                          style={{ fontFamily: "'Geist Mono', var(--font-mono), monospace", fontSize: "11px" }}
                          className="text-[var(--pa-accent,#CE5027)] font-medium select-none"
                        >
                          Voice locked
                        </span>
                        <button
                          id="post-unlock-btn"
                          type="button"
                          onClick={handleUnlockAndSetNewBase}
                          className="p-1 rounded-md text-[var(--pa-accent,#CE5027)] hover:bg-[var(--pa-accent,#CE5027)]/10 transition-colors"
                          title="Set current iteration as new locked base"
                          aria-label="Unlock and set current iteration as new locked base"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        id="post-lock-btn"
                        type="button"
                        onClick={handleLockPost}
                        className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors flex items-center mr-2"
                        title="Lock as base post"
                        aria-label="Lock post"
                      >
                        <Lock className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {/* Live Score Circle */}
                    {score !== null && !isGenerating && (
                      <div className="relative group cursor-pointer mr-2 flex items-center">
                        <motion.div
                          animate={showDeltaCelebration ? { scale: [1, 1.2, 1] } : { scale: 1 }}
                          transition={{ duration: 0.3, ease: "easeOut" }}
                          className="relative h-10 w-10 flex items-center justify-center shrink-0"
                        >
                          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path
                              className="text-border/20"
                              strokeWidth="2.5"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                            <path
                              style={{ stroke: "#D4522A" }}
                              strokeDasharray={`${score.total}, 100`}
                              strokeWidth="3"
                              strokeLinecap="round"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                          </svg>
                          <span className="absolute text-[11px] font-bold text-foreground">{score.total}</span>
                        </motion.div>

                        {/* Dopamine Loop celebration badge */}
                        <AnimatePresence>
                          {showDeltaCelebration && scoreDelta !== null && previousScore !== null && score !== null && (
                            <motion.div
                              initial={{ opacity: 0, y: 10, scale: 0.8 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.8 }}
                              className="absolute right-full mr-2 bg-primary text-primary-foreground font-semibold text-[10px] px-2.5 py-0.5 rounded-full shadow-lg whitespace-nowrap z-50 animate-bounce"
                            >
                              {previousScore} → {score.total} (+{scoreDelta})
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Breakdown Tooltip */}
                        <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-border bg-popover p-4 shadow-lg z-50 hidden group-hover:block space-y-2 cursor-default">
                          <p className="text-[10px] font-semibold text-muted-foreground">Score breakdown</p>
                          <div className="space-y-1.5 text-xs text-muted-foreground">
                            <div className="flex justify-between"><span>Hook strength:</span><span className="font-semibold text-foreground">{score.hook}/30</span></div>
                            <div className="flex justify-between"><span>Formatting:</span><span className="font-semibold text-foreground">{score.format}/25</span></div>
                            <div className="flex justify-between"><span>Algorithm fit:</span><span className="font-semibold text-foreground">{score.algo}/25</span></div>
                            <div className="flex justify-between"><span>Personal voice:</span><span className="font-semibold text-foreground">{score.voice}/20</span></div>
                          </div>
                          {score.suggestions.length > 0 && (
                            <div className="border-t border-border/40 pt-2 mt-1">
                              <p className="text-[10px] font-semibold text-primary mb-1">Top suggestion</p>
                              <p className="text-[10px] leading-relaxed italic text-muted-foreground">"{score.suggestions[0]}"</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {history.length > 1 && (
                      <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs" onClick={handleUndo} disabled={isGenerating}>
                        <Undo2 className="h-3.5 w-3.5 mr-1" /> Undo
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs" onClick={() => setShowHistory(!showHistory)}>
                      <HistoryIcon className="h-3.5 w-3.5 mr-1" /> {history.length}
                    </Button>
                  </div>
                </div>

                {/* Post content */}
                <div className="p-5 md:p-6 space-y-4">
                  {isIteratingTag ? (
                    <div id="iterating-indicator" className="py-12 flex items-center justify-center">
                      <span
                        style={{ fontFamily: "'Geist Mono', var(--font-mono), monospace", fontSize: "13px" }}
                        className="text-muted-foreground tracking-wide select-none"
                      >
                        iterating...
                      </span>
                    </div>
                  ) : isEditing ? (
                    <Textarea
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      className="min-h-[220px] text-[16px] md:text-[17px] leading-[1.75] resize-y border-0 p-0 focus-visible:ring-0 bg-transparent text-[#D6D0CA] selection:bg-primary/30 selection:text-white"
                    />
                  ) : (
                    <div
                      style={{
                        opacity: contentOpacity,
                        transition: `opacity ${fadeDurationMs}ms ease-in-out`,
                      }}
                      className="selection:bg-primary/30 selection:text-white"
                    >
                      {hookLine && (
                        <div ref={hookContainerRef} className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 mb-4">
                          <p className="text-[11px] text-primary font-semibold mb-1">Hook</p>
                          <p className="text-lg md:text-xl leading-snug font-semibold tracking-tight text-[#F5F5F4]">{hookLine}</p>
                        </div>
                      )}
                      <div
                        ref={bodyContainerRef}
                        className="post-body-content max-w-none text-[#D6D0CA] text-[16px] md:text-[17px] leading-[1.75]"
                      >
                        <Markdown
                          components={{
                            p: ({ children }) => {
                              const processNode = (node: React.ReactNode): React.ReactNode => {
                                if (typeof node === "string") {
                                  const parts = node.split(/(#[A-Za-z0-9_]+)/g);
                                  if (parts.length === 1) return node;
                                  return parts.map((part, i) =>
                                    part.startsWith("#") && part.length > 1 ? (
                                      <span key={i} className="text-[#D4522A] font-medium">
                                        {part}
                                      </span>
                                    ) : (
                                      part
                                    )
                                  );
                                }
                                return node;
                              };

                              return (
                                <p className="mb-4 text-[#D6D0CA] text-[16px] md:text-[17px] leading-[1.75] font-normal last:mb-0">
                                  {Array.isArray(children)
                                    ? children.map((c, i) => <Fragment key={i}>{processNode(c)}</Fragment>)
                                    : processNode(children)}
                                </p>
                              );
                            },
                            strong: ({ children }) => <strong className="font-semibold text-[#F5F5F4]">{children}</strong>,
                            em: ({ children }) => <em className="italic text-[#E7E2DF]">{children}</em>,
                            a: ({ href, children }) => (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#D4522A] hover:text-[#E0673F] underline underline-offset-4 font-medium transition-colors"
                              >
                                {children}
                              </a>
                            ),
                            ul: ({ children }) => <ul className="my-3 space-y-2 list-disc list-inside text-[#D6D0CA] text-[16px] md:text-[17px] leading-[1.75]">{children}</ul>,
                            ol: ({ children }) => <ol className="my-3 space-y-2 list-decimal list-inside text-[#D6D0CA] text-[16px] md:text-[17px] leading-[1.75]">{children}</ol>,
                            li: ({ children }) => <li className="text-[#D6D0CA] leading-[1.75]">{children}</li>,
                            blockquote: ({ children }) => (
                              <blockquote className="border-l-2 border-[#D4522A] pl-4 my-3 italic text-[#E7E2DF]">
                                {children}
                              </blockquote>
                            ),
                            code: ({ children }) => (
                              <code className="rounded bg-white/5 border border-border px-1.5 py-0.5 text-xs font-mono text-[#F5F5F4]">
                                {children}
                              </code>
                            ),
                            h1: ({ children }) => <h3 className="text-xl font-bold text-[#F5F5F4] mb-3 mt-4 first:mt-0">{children}</h3>,
                            h2: ({ children }) => <h4 className="text-lg font-bold text-[#F5F5F4] mb-2.5 mt-3.5 first:mt-0">{children}</h4>,
                            h3: ({ children }) => <h5 className="text-base font-semibold text-[#F5F5F4] mb-2 mt-3 first:mt-0">{children}</h5>,
                          }}
                        >
                          {bodyMarkdown || content}
                        </Markdown>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions bar */}
                <div className="flex items-center justify-between px-4 py-3 border-t bg-muted/10">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost" size="sm"
                      className="h-8 px-2.5 text-xs"
                      onClick={() => setIsEditing(!isEditing)}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1" />
                      {isEditing ? "Done" : "Edit"}
                    </Button>
                  </div>
                  <button
                    id="copy-to-linkedin-btn"
                    ref={copyButtonRef}
                    type="button"
                    onClick={copyToClipboard}
                    disabled={isCopying || !content.trim()}
                    className="pa-btn-primary h-10 px-6 rounded-[6px] font-semibold text-sm inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent,#CE5027)] focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isCopying ? (
                      <><Loader2 className="h-4 w-4 mr-1.5 animate-spin shrink-0" /> Copying…</>
                    ) : copied ? (
                      <><Check className="h-4 w-4 mr-1.5 text-emerald-300 shrink-0" /> Copied!</>
                    ) : (
                      <><Copy className="h-4 w-4 mr-1.5 shrink-0" /> Copy to LinkedIn</>
                    )}
                  </button>
                </div>

                {/* Manual copy fallback if automatic clipboard write fails */}
                {copyError && (
                  <div
                    role="alert"
                    aria-label="Clipboard copy fallback"
                    className="mx-4 mb-3 p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-foreground animate-in fade-in duration-200"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 text-xs">
                        <p className="font-semibold text-amber-400 flex items-center gap-1.5">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          Automatic copy was blocked by your browser
                        </p>
                        <p className="text-muted-foreground">
                          Select the text below and press ⌘C (Mac) or Ctrl+C to copy manually:
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCopyError(null);
                          setManualCopyText("");
                        }}
                        aria-label="Dismiss notice"
                        className="text-muted-foreground hover:text-foreground p-1 rounded"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 space-y-2">
                      <textarea
                        id="manual-copy-textarea"
                        readOnly
                        value={manualCopyText}
                        onFocus={(e) => e.target.select()}
                        rows={5}
                        className="w-full text-xs font-sans p-2.5 rounded-md border border-border bg-background/90 text-[#D6D0CA] resize-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent,#CE5027)] leading-relaxed"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-muted-foreground">
                          All formatting, paragraphs, and hashtags are preserved.
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const ta = document.getElementById("manual-copy-textarea") as HTMLTextAreaElement | null;
                            if (ta) {
                              ta.focus();
                              ta.select();
                            }
                          }}
                          className="h-7 text-xs px-2.5 border-border hover:bg-muted/30"
                        >
                          Select All Text
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* ── Five Iteration Tags ───────────────────── */}
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {ITERATION_TAGS.map((tag) => (
                    <button
                      id={`iteration-tag-${tag.toLowerCase()}`}
                      key={tag}
                      type="button"
                      onClick={() => handleTagClick(tag)}
                      disabled={isIteratingTag}
                      style={{
                        fontFamily: "'Geist Mono', var(--font-mono), monospace",
                        fontSize: "11px",
                        borderRadius: "4px",
                        padding: "4px 10px",
                      }}
                      className="border border-border bg-card text-foreground hover:border-[var(--pa-accent,#CE5027)] hover:text-[var(--pa-accent,#CE5027)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent,#CE5027)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none"
                    >
                      {tag}
                    </button>
                  ))}
                </div>

                {/* Inline message if clicked before locking */}
                {lockWarning && (
                  <p
                    id="lock-warning-msg"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-xs text-[var(--pa-accent,#CE5027)] font-normal animate-in fade-in duration-150"
                  >
                    {lockWarning}
                  </p>
                )}

                {/* Inline error if AI call fails */}
                {iterationError && (
                  <p
                    id="iteration-error-msg"
                    style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 300 }}
                    className="text-xs text-destructive animate-in fade-in duration-150"
                  >
                    Generation failed. Try again.
                  </p>
                )}
              </div>

              {/* ── Progress Milestone ────────────────────── */}
              {postsAnalyzed >= 5 && postsAnalyzed % 5 === 0 && (
                <div className="bg-muted/20 border border-border rounded-xl p-3 text-center animate-in fade-in zoom-in-95 duration-500">
                  <p className="text-xs font-semibold text-foreground">
                    PostAura has analyzed {postsAnalyzed} of your posts
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Your writing profile gets sharper with every post
                  </p>
                </div>
              )}

              {/* ── Consolidated Feedback: Does this sound like you? ── */}
              {feedbackState === "pending" && !isGenerating && (
                <div className="bg-card border border-border rounded-xl p-3.5 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <p className="text-xs font-semibold text-foreground">Quick check — does this sound like you?</p>
                  <div className="flex gap-2.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 h-9 rounded-lg border border-border hover:bg-muted/30 transition-all font-medium text-xs text-foreground"
                      onClick={() => {
                        setFeedbackState("approved");
                        sendVoiceFeedback("approved", null);
                      }}
                    >
                      <ThumbsUp className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                      Yes, this is me
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 h-9 rounded-lg border border-border hover:bg-muted/30 transition-all font-medium text-xs text-foreground"
                      onClick={() => {
                        setFeedbackState("rejected");
                        setShowFeedbackOptions(true);
                      }}
                      disabled={isGenerating}
                    >
                      <ThumbsDown className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                      Not quite — Try again
                    </Button>
                  </div>
                </div>
              )}

              {/* Approved — understated confirmation */}
              {feedbackState === "approved" && (
                <div className="bg-muted/20 border border-border rounded-xl p-3 text-xs text-muted-foreground animate-in fade-in duration-300">
                  <p className="font-semibold text-foreground">Voice recorded</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {postsAnalyzed <= 2
                      ? "PostAura is learning your style — next post will align even closer to your voice."
                      : `${postsAnalyzed} posts analyzed. PostAura writes in your unique style.`}
                  </p>
                </div>
              )}

              {/* What feels off? */}
              {feedbackState === "rejected" && showFeedbackOptions && !isGenerating && (
                <div className="border border-border bg-card rounded-xl p-3.5 space-y-2.5 animate-in fade-in slide-in-from-top-2 duration-200">
                  <p className="text-xs font-semibold text-foreground">What feels off? <span className="text-[11px] font-normal text-muted-foreground">(we'll refine it)</span></p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "Too formal", feedback: "too formal", instruction: "Rewrite this to be way more casual and conversational. Sound like a peer talking to peers, not a corporate exec. Use simpler words, shorter sentences, and a natural flow. Keep the bold formatting." },
                      { label: "Too generic", feedback: "too generic", instruction: "This feels too generic. Make it much more specific and personal — add concrete details, specific numbers or observations. Remove any advice that could apply to literally anyone. Keep the bold formatting." },
                      { label: "Not my opinion", feedback: "not my opinion", instruction: "The author's personal takeaway/opinion isn't coming through strongly enough. Make the stance BOLDER and more provocative. The reader should know exactly what the author believes and why. Keep the bold formatting." },
                      { label: "Too long", feedback: "too long", instruction: "Cut this by 40%. Keep only the most impactful sentences. Remove all filler, unnecessary transitions, and generic lines. Be ruthless. Keep the bold formatting." },
                    ].map((option) => (
                      <Button
                        key={option.label}
                        variant="secondary"
                        size="sm"
                        className="h-8 text-xs rounded-lg justify-start font-medium"
                        onClick={() => {
                          setFeedbackState("fixing");
                          setShowFeedbackOptions(false);
                          sendVoiceFeedback("rejected", option.feedback);
                          handleIterate(option.instruction);
                          setTimeout(() => setFeedbackState("pending"), 100);
                        }}
                        disabled={isGenerating}
                      >
                        {option.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Version History (collapsible) ─────────── */}
              {showHistory && history.length > 0 && (
                <div className="bg-muted/10 border border-border rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold flex items-center gap-1.5 text-muted-foreground">
                      <HistoryIcon className="h-3.5 w-3.5" /> Version History
                    </h4>
                    <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{history.length} versions</span>
                  </div>
                  <div className="space-y-1.5 max-h-[180px] overflow-y-auto">
                    {[...history].reverse().map((item, ri) => {
                      const i = history.length - 1 - ri;
                      return (
                        <div key={i} className="flex items-center justify-between bg-muted/40 border border-border rounded-lg p-2.5 text-xs group hover:border-primary/20 transition-colors">
                          <div className="flex flex-col overflow-hidden">
                            <span className="font-medium truncate">{item.label}</span>
                            <span className="text-[10px] text-muted-foreground mt-0.5">
                              {item.timestamp?.toDate ? item.timestamp.toDate().toLocaleString() : new Date(item.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleRevertTo(i)} title="Revert">
                              <RotateCcw className="h-3 w-3" />
                            </Button>
                            {history.length > 1 && (
                              <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive" onClick={() => handleDeleteHistoryItem(i)} title="Delete">
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ── Iteration Dock ────────────────────────── */}
              <div className="bg-card rounded-xl p-4 border border-border space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Wand2 className="h-3.5 w-3.5" /> Refine
                </div>

                <div className="flex flex-wrap gap-2">
                  {["Make it punchier", "Polarize", "Shorten", "Make it story-driven", "Add a CTA"].map((cmd) => (
                    <Button
                      key={cmd}
                      variant="secondary"
                      size="sm"
                      className="h-8 text-xs rounded-[4px] px-3 font-normal border border-border hover:border-primary/40 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent,#CE5027)]"
                      onClick={() => handleIterate(cmd)}
                      disabled={isGenerating}
                    >
                      {cmd}
                    </Button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <Input
                    placeholder='e.g. "Add my newsletter CTA at the end"'
                    value={iterationInstruction}
                    onChange={(e) => setIterationInstruction(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleIterate(iterationInstruction)}
                    disabled={isGenerating}
                    className="text-sm rounded-lg"
                  />
                  <Button
                    onClick={() => handleIterate(iterationInstruction)}
                    disabled={!iterationInstruction.trim() || isGenerating}
                    size="icon"
                    className="shrink-0 rounded-lg"
                  >
                    {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              {/* ── New Post button ───────────────────────── */}
              <div className="text-center pt-2">
                <button
                  onClick={handleStartNew}
                  className="text-xs text-muted-foreground hover:text-primary transition-colors underline underline-offset-4"
                >
                  + Start a new post
                </button>
              </div>
            </div>
          )}

          {/* ── Loading overlay for generation ────────── */}
          <AnimatePresence>
            {isGenerating && !isIteratingTag && phase === "result" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="fixed inset-0 z-50 bg-background/78 backdrop-blur-md flex items-center justify-center"
              >
                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="relative rounded-xl border border-border bg-card/95 px-8 py-7 shadow-lg min-w-[280px]"
                >
                  <motion.div
                    className="absolute -inset-0.5 rounded-xl pointer-events-none"
                    style={{
                      background: "rgba(212,82,42,0.1)",
                    }}
                  />

                  <div className="relative flex flex-col items-center gap-4">
                    <div className="relative flex items-center justify-center h-32 w-32">
                      <Logo variant="orbital" />
                    </div>

                    <div className="text-center">
                      <p className="text-sm font-semibold tracking-tight">Refining your post</p>
                      <p className="text-xs text-muted-foreground mt-1">Polishing hook, flow, and CTA for stronger reach</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          className="h-1.5 w-1.5 rounded-full bg-primary/70"
                          animate={{ y: [0, -5, 0], opacity: [0.45, 1, 0.45] }}
                          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12 }}
                        />
                      ))}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      </div>
    </div>
  );
}
