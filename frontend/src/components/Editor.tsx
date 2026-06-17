import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router-dom";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import {
  synthesizePost, iteratePost, generateHooks, SynthesizeResult,
  getPersonalizedTrends, trackTrendClick, PersonalizedTrendsResult,
  getPersonalizedTemplates, getPersonalizedTopics
} from "../lib/gemini";
import { Post, HistoryItem } from "../types";
import {
  Loader2, Copy, Check, ArrowRight, Wand2,
  Undo2, History as HistoryIcon, Trash2, RotateCcw,
  Zap, Lightbulb, Flame, BookOpen, Trophy,
  ChevronDown, Sparkles, Pencil, Settings2,
  ThumbsUp, ThumbsDown, Hash, Clock3,
  CalendarPlus, X, PlusCircle,
  Rocket, Brain, TrendingUp, Mic
} from "lucide-react";
import { db, auth } from "../firebase";
import { doc, updateDoc, setDoc, serverTimestamp, collection } from "firebase/firestore";
import Markdown from "react-markdown";
import { getApiBase } from "../lib/api";
import { Logo } from "./Logo";
import { scorePost, scoreHook, ScoreResult } from "../lib/scoring";

const HASHTAG_COUNT_OPTIONS: Array<3 | 5 | 10> = [3, 5, 10];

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
    text: "AI layoffs are rising — no one talks about this",
    momentum: "high",
  },
  {
    id: "f_wwdc",
    category: "Software Engineering",
    text: "Most developers missed this WWDC update",
    momentum: "high",
  },
  {
    id: "f_internships",
    category: "Career",
    text: "Why AI internships are getting harder to land",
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

// ── Component ──────────────────────────────────────────────────
export function Editor({ post, userId, onPostUpdated, onStartNewPost, onDeletePost, weeklyPostCount, weeklyGoal, postsToReview, starterIdea, onStarterIdeaConsumed, calendarContext, onClearCalendarContext, onNavigate }: EditorProps) {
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
  const [iteratingType, setIteratingType] = useState<"punchier" | "shorter" | null>(null);

  // Draft banner state
  const [showDraftBanner, setShowDraftBanner] = useState(false);
  const [savedDraft, setSavedDraft] = useState<any>(null);

  // Focus Mode Placeholder State (supporting Focus Mode architecture later)
  const [isFocusMode, setIsFocusMode] = useState(false);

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
      const fetchTrends = async () => {
        // Fetch templates in parallel (extremely fast)
        const fetchTemplates = async () => {
          try {
            setIsLoadingTemplates(true);
            const templates = await getPersonalizedTemplates();
            setTrends((prev) => ({
              trendingTopics: prev?.trendingTopics || [],
              postTemplates: templates,
            }));
          } catch (err) {
            console.warn("[Editor] Failed to fetch personalized templates:", err);
          } finally {
            setIsLoadingTemplates(false);
          }
        };

        // Fetch trending topics in parallel (may take a moment, holds timeout safety)
        const fetchTopics = async () => {
          try {
            setIsLoadingTopics(true);
            const topics = await getPersonalizedTopics();
            setTrends((prev) => ({
              trendingTopics: topics,
              postTemplates: prev?.postTemplates || [],
            }));
          } catch (err) {
            console.warn("[Editor] Failed to fetch personalized topics:", err);
          } finally {
            setIsLoadingTopics(false);
          }
        };

        // Trigger both fetches in parallel
        Promise.all([fetchTemplates(), fetchTopics()]);
      };
      fetchTrends();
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
  const [isEditing, setIsEditing] = useState(false);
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
    }
  }, [post]);

  // Auto-focus input when entering input phase
  useEffect(() => {
    if (phase === "input" && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [phase]);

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
    const raw = localStorage.getItem("postaura_last_draft");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.content || parsed.rawInput) {
          // Verify we aren't currently editing a loaded post from Firestore
          if (!post?.content && !currentPostId) {
            setSavedDraft(parsed);
            setShowDraftBanner(true);
          }
        }
      } catch (e) {
        console.warn("Failed to parse draft from localStorage", e);
      }
    }
  }, [post, currentPostId]);

  const handleRestoreDraft = () => {
    if (savedDraft) {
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
    localStorage.removeItem("postaura_last_draft");
    setShowDraftBanner(false);
  };

  // ── Auto-save Draft (debounced 500ms, >10 characters) ──────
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
        selectedActionId: selectedAction?.id
      };
      localStorage.setItem("postaura_last_draft", JSON.stringify(draftObj));
    }, 500);

    return () => clearTimeout(timer);
  }, [content, rawInput, takeaway, topic, selectedAction]);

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
          setIteratingType("punchier");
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
    if (isGenerating || !targetInput.trim()) return;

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
      setFeedbackState("pending");
      setShowFeedbackOptions(false);

      // After a brief delay, show post quality feedback
      setTimeout(() => {
        setShowPostQualityFeedback(true);
      }, 1500);

      await savePost(targetInput, finalAudience, finalTone, generatedText, newHistory, generatedHashtags || [], generatedBestTime || null);
    } catch (error: any) {
      console.error("Synthesize error:", error);
      if (error.message === "UPGRADE_REQUIRED" || error.message.includes("free") || error.message.includes("upgrade") || error.message.includes("trial")) {
        navigate('/billing', { state: { error: error.message } });
      } else if (error.message === "QUOTA_EXCEEDED") {
        alert("Gemini API quota exceeded. Try again later or check your plan.");
      } else {
        alert("Failed to generate. Please try again.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegeneratePost = async () => {
    if (isGenerating || !content || !topic || !audience || !tone) return;

    setIsGenerating(true);
    try {
      // Generate a completely different version using same parameters
      const { result: generatedText, hashtags: generatedHashtags } = await iteratePost(
        content,
        "Create a completely different version of this post that still conveys the same message.",
        topic,
        audience,
        hashtags,
        hashtagCount
      );

      const newHistoryItem: HistoryItem = {
        content: generatedText,
        label: "Regenerated",
        timestamp: new Date(),
      };

      const newHistory = [...history, newHistoryItem];
      setContent(generatedText);
      setHistory(newHistory);
      setHashtags(generatedHashtags || hashtags);
      setFeedbackState("pending");

      await savePost(rawInput || topic, audience, tone, generatedText, newHistory, generatedHashtags || hashtags, bestPostingTime || null);
    } catch (error: any) {
      console.error("Regeneration error:", error);
      alert("Failed to regenerate. Please try again.");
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
      setIteratingType(null);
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

  const copyToClipboard = () => {
    const linkedInReadyContent = convertMarkdownBoldToUnicode(content);
    const fallbackHashtags = extractHashtagsFromText(linkedInReadyContent);
    const finalHashtags = hashtags.length > 0 ? hashtags : fallbackHashtags;
    const containsHashtags = linkedInReadyContent.includes("#");
    const hashtagLine = (!containsHashtags && finalHashtags.length > 0) ? `\n\n${finalHashtags.join(" ")}` : "";
    const fullText = `${linkedInReadyContent}${hashtagLine}`.trim();
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    localStorage.removeItem("postaura_last_draft"); // Clear draft on successful copy/publish
    setTimeout(() => setCopied(false), 2000);

    // Mark copiedAt for the 24h review loop
    if (post?.id) {
      const postRef = doc(db, "posts", post.id);
      updateDoc(postRef, { copiedAt: serverTimestamp() }).catch(e => console.warn("copiedAt update failed:", e));
    }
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

      localStorage.removeItem("postaura_last_draft"); // Clear draft on successful schedule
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

  // ── Weekly Progress Ring ───────────────────────────────────
  const progressPercent = Math.min((weeklyPostCount / weeklyGoal) * 100, 100);
  const progressLeft = Math.max(weeklyGoal - weeklyPostCount, 0);
  const circumference = 2 * Math.PI * 18;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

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
      
      const celebrationTimer = setTimeout(() => {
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
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem("postaura_last_draft", JSON.stringify(draftObj));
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
  return (
    <div className={`flex-1 flex flex-col h-full overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(79,70,229,0.08),_transparent_35%),hsl(var(--background))] transition-all duration-300 ${isFocusMode ? "focus-mode-active" : ""}`}>
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto w-full px-4 py-6 md:px-8 md:py-10 space-y-10">

          {/* Draft banner notice */}
          {showDraftBanner && savedDraft && (
            <div className="rounded-2xl border border-[#d4522a]/20 bg-[#d4522a]/5 p-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d4522a]/10 text-[#d4522a]">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-indigo-950 dark:text-white">
                      Continue where you left off?
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      We found an unsaved draft from your last session.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={handleRestoreDraft}
                    className="rounded-lg bg-[#d4522a] hover:bg-[#a84121] text-white text-xs h-8 px-3"
                  >
                    Restore
                  </Button>
                  <button
                    onClick={handleDismissDraft}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Removed Getting Started block, moved to widget ── */}

          {calendarContext && calendarTargetDate && (
            <div className="rounded-2xl border border-primary/20 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <CalendarPlus className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">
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
                <div key={reviewPost.id} className="bg-gradient-to-r from-amber-500/8 to-orange-500/5 border border-amber-500/20 rounded-xl p-4 animate-in fade-in slide-in-from-top-2 duration-300">
                  <p className="text-sm font-semibold mb-1">How did this post perform?</p>
                  <p className="text-xs text-muted-foreground mb-3 line-clamp-2 italic">
                    "{reviewPost.content.replace(/\*/g, '').slice(0, 100).replace(/\n/g, ' ')}…"
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handlePerformanceReview(reviewPost.id!, "hot")}
                      className="flex-1 h-9 rounded-lg text-xs font-medium border border-emerald-300/50 bg-emerald-50/50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 transition-all flex items-center justify-center gap-1.5"
                    >
                      🔥 Performed well
                    </button>
                    <button
                      onClick={() => handlePerformanceReview(reviewPost.id!, "average")}
                      className="flex-1 h-9 rounded-lg text-xs font-medium border border-border bg-muted/30 hover:bg-muted/60 transition-all flex items-center justify-center gap-1.5"
                    >
                      👍 Average
                    </button>
                    <button
                      onClick={() => handlePerformanceReview(reviewPost.id!, "flopped")}
                      className="flex-1 h-9 rounded-lg text-xs font-medium border border-rose-300/50 bg-rose-50/50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 transition-all flex items-center justify-center gap-1.5"
                    >
                      👎 Flopped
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
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
                  What's on your mind today?
                </h2>
                <div className="group relative min-h-[260px] w-full rounded-[32px] border border-[#d4522a]/20 focus-within:border-[#d4522a]/50 focus-within:ring-4 focus-within:ring-[#d4522a]/10 bg-[#fffdfb] shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] transition-[box-shadow,border-color] duration-200">
                  <textarea
                    ref={inputRef}
                    autoFocus={typeof window !== "undefined" && window.innerWidth >= 768}
                    aria-label="Post content input"
                    value={rawInput}
                    onChange={(e) => setRawInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        handleGenerate();
                      }
                    }}
                    placeholder="Type any idea, thought, or story here..."
                    className="w-full min-h-[180px] md:min-h-[220px] max-h-[420px] overflow-y-auto overscroll-contain scrollbar-thin scroll-pb-32 resize-none rounded-[32px] border-0 bg-transparent px-8 py-6 pr-32 md:pr-44 pb-32 text-[18px] leading-relaxed placeholder:text-[#6b7280] placeholder:leading-relaxed outline-none focus:ring-0 shadow-none will-change-[height]"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-3 px-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] pointer-events-none rounded-b-[32px] bg-gradient-to-t from-[#fffdfb] via-[#fffdfb]/80 to-transparent pt-12 supports-[backdrop-filter]:backdrop-blur-[2px] opacity-80 group-focus-within:opacity-100 transition-opacity duration-200">
                    <div className="pointer-events-auto flex items-center gap-3 scale-[0.92] md:scale-100 origin-bottom-right transition-transform">
                      <span className="text-sm text-[#6b7280] whitespace-nowrap hidden sm:inline-block">Cmd + Enter</span>
                      <Button 
                        onClick={() => handleGenerate()}
                        disabled={!rawInput.trim() || isGenerating}
                        className="rounded-xl px-6 bg-[#d4522a] hover:bg-[#a84121] text-white shadow-md font-semibold h-11 disabled:opacity-60 disabled:cursor-not-allowed transition-[opacity,transform] duration-150"
                      >
                        {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Generate Post"}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Below Input: Dynamic Suggestions */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[#d4522a] font-bold text-xs uppercase tracking-wider ml-1">
                  <Flame className="h-4 w-4 animate-pulse" /> Trending for you today
                </div>
                
                {isLoadingTopics ? (
                  <div className="space-y-2 animate-pulse">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 bg-muted/40 rounded-2xl w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {(trends?.trendingTopics || FALLBACK_TRENDS).map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          if (isGenerating) return;
                          setRawInput(item.text);
                          handleGenerate(item.text);
                          trackTrendClick(item.id);
                        }}
                        className="text-left p-3.5 rounded-2xl bg-[#FCFBF9] border border-[#d4522a]/10 hover:border-[#d4522a]/30 hover:bg-[#d4522a]/5 transition-all duration-300 text-[14px] font-medium flex items-center justify-between gap-3 text-indigo-950/90 hover:text-indigo-950 dark:text-foreground/90 group shadow-[0_2px_8px_rgba(0,0,0,0.01)] hover:shadow-[0_4px_12px_rgba(212,82,42,0.03)] w-full"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 w-1.5 rounded-full bg-[#d4522a]/60 group-hover:bg-[#d4522a] transition-colors shrink-0" />
                          <span className="line-clamp-2 md:line-clamp-1">{item.text}</span>
                        </div>
                        <span className="text-[9px] font-extrabold text-[#d4522a]/60 uppercase tracking-wider shrink-0 bg-white border border-[#d4522a]/10 rounded-full px-2.5 py-0.5 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                          {item.category}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Categories */}
              <div className="space-y-3 pt-2">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider ml-1">Turn into a post</div>
                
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
                        className="group flex flex-col items-center justify-between gap-3 p-5 rounded-3xl bg-[#FCFBF9] border border-[#d4522a]/10 hover:border-[#d4522a]/30 hover:shadow-[0_4px_20px_rgba(212,82,42,0.04)] hover:bg-[#d4522a]/5 transition-all duration-300 text-center min-h-[110px]"
                      >
                        <div className="w-11 h-11 rounded-2xl bg-white border border-[#d4522a]/10 group-hover:border-[#d4522a]/20 flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.01)] transition-all">
                          {(() => {
                            const IconComponent = EMOJI_TO_ICON[action.emoji] || Sparkles;
                            return <IconComponent className="w-5 h-5 text-[#d4522a]/80 group-hover:text-[#d4522a] transition-colors" />;
                          })()}
                        </div>
                        <span className="font-bold text-xs text-indigo-950/80 group-hover:text-indigo-950 dark:text-white leading-tight">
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
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{selectedAction.emoji}</span>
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
                className="min-h-[100px] text-base resize-none rounded-xl border-2 focus:border-primary/50 transition-colors"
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
                  🎯 What's your main takeaway?
                  <span className="text-xs font-normal text-destructive">*required</span>
                </label>
                <Input
                  value={takeaway}
                  onChange={(e) => setTakeaway(e.target.value)}
                  placeholder='e.g. "AI agents will replace 80% of repetitive dev work"'
                  className="h-11 text-base rounded-xl border-2 focus:border-primary/50 transition-colors"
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
                        className="w-full h-9 px-3 rounded-lg border bg-background text-sm"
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
                        className="w-full h-9 px-3 rounded-lg border bg-background text-sm"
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
                <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground">HASHTAGS</p>
                <div className="flex items-center gap-2">
                  {HASHTAG_COUNT_OPTIONS.map((count) => {
                    const isActive = hashtagCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setHashtagCount(count)}
                        className={`h-9 min-w-12 rounded-full border px-4 text-sm font-semibold transition-all ${
                          isActive
                            ? "bg-primary/10 border-primary/35 text-primary"
                            : "bg-background border-border text-muted-foreground hover:text-foreground"
                        }`}
                        disabled={isGenerating}
                      >
                        {count}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Generate button */}
              <Button
                onClick={() => handleGenerate()}
                disabled={!rawInput.trim() || !takeaway.trim() || isGenerating}
                className="premium-cta w-full h-14 rounded-2xl text-base font-semibold"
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
                      onClick={() => { onDeletePost(post.id!); localStorage.removeItem("postaura_last_draft"); }}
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
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-bold text-amber-900">Ready to schedule this post?</p>
                      <p className="mt-1 text-sm text-amber-800/80">
                        Calendar target: {calendarTargetLabel}. Default publish time is 9:00 AM.
                      </p>
                      {scheduleMessage && <p className="mt-2 text-xs font-semibold text-amber-900">{scheduleMessage}</p>}
                    </div>
                    <Button
                      onClick={handleScheduleForCalendarDate}
                      disabled={!(post?.id || currentPostId) || isScheduling}
                      className="rounded-xl bg-[#d4522a] hover:bg-[#a84121] text-white"
                    >
                      {isScheduling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CalendarPlus className="mr-2 h-4 w-4" />}
                      Schedule post
                    </Button>
                  </div>
                </div>
              )}

              {/* ── Post Card ─────────────────────────────── */}
              <div className="rounded-3xl border border-border/60 bg-card shadow-[0_24px_80px_-44px_rgba(15,23,42,0.45)] overflow-hidden transition-all duration-300">
                {/* LinkedIn-style header */}
                <div className="flex items-center gap-3 p-4 pb-3 border-b bg-muted/20 backdrop-blur-sm">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/20">
                    <span className="font-bold text-primary text-sm">You</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-sm">Your Name</p>
                    <p className="text-[11px] text-muted-foreground">Just now · 🌐</p>
                  </div>
                  <div className="flex items-center gap-1.5 relative">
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
                              className={
                                score.total >= 70
                                  ? "text-emerald-500"
                                  : score.total >= 40
                                  ? "text-amber-500"
                                  : "text-rose-500"
                              }
                              strokeDasharray={`${score.total}, 100`}
                              strokeWidth="3"
                              strokeLinecap="round"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                          </svg>
                          <span className="absolute text-[11px] font-extrabold">{score.total}</span>
                        </motion.div>

                        {/* Dopamine Loop celebration badge */}
                        <AnimatePresence>
                          {showDeltaCelebration && scoreDelta !== null && previousScore !== null && score !== null && (
                            <motion.div
                              initial={{ opacity: 0, y: 10, scale: 0.8 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.8 }}
                              className="absolute right-full mr-2 bg-emerald-500 text-white font-extrabold text-[10px] px-3 py-1 rounded-full shadow-lg whitespace-nowrap z-50 animate-bounce"
                            >
                              🎉 {previousScore} → {score.total} (+{scoreDelta})
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Breakdown Tooltip */}
                        <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-border/50 bg-background p-4 shadow-xl z-50 hidden group-hover:block space-y-2 cursor-default">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Score Breakdown</p>
                          <div className="space-y-1.5 text-xs text-muted-foreground">
                            <div className="flex justify-between"><span>✓ Hook Strength:</span><span className="font-semibold">{score.hook}/30</span></div>
                            <div className="flex justify-between"><span>🔥 Formatting:</span><span className="font-semibold">{score.format}/25</span></div>
                            <div className="flex justify-between"><span>⚡ Algorithm Fit:</span><span className="font-semibold">{score.algo}/25</span></div>
                            <div className="flex justify-between"><span>✓ Personal Voice:</span><span className="font-semibold">{score.voice}/20</span></div>
                          </div>
                          {score.suggestions.length > 0 && (
                            <div className="border-t border-border/40 pt-2 mt-1">
                              <p className="text-[9px] font-bold text-[#d4522a] uppercase tracking-wider mb-1">🔥 Top suggestion</p>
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
                  {isEditing ? (
                    <Textarea
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      className="min-h-[200px] text-[15px] leading-relaxed resize-y border-0 p-0 focus-visible:ring-0 bg-transparent"
                    />
                  ) : (
                    <>
                      {hookLine && (
                        <div ref={hookContainerRef} className="rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-primary font-semibold mb-1">Hook</p>
                          <p className="text-lg md:text-xl leading-snug font-semibold tracking-tight">{hookLine}</p>
                        </div>
                      )}
                      <div ref={bodyContainerRef} className="prose prose-sm max-w-none dark:prose-invert text-[15px] leading-relaxed">
                        <Markdown>{bodyMarkdown || content}</Markdown>
                      </div>
                    </>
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
                  <Button
                    ref={copyButtonRef}
                    onClick={copyToClipboard}
                    className="premium-cta h-10 px-6 rounded-full font-semibold text-sm text-primary-foreground"
                  >
                    {copied ? (
                      <><Check className="h-4 w-4 mr-1.5 text-emerald-300" /> Copied!</>
                    ) : (
                      <><Copy className="h-4 w-4 mr-1.5" /> Copy to LinkedIn</>
                    )}
                  </Button>
                </div>
              </div>

              {/* ── AI Floating Toolbar ── */}
              <AnimatePresence>
                {content && phase === "result" && (
                  <div className="flex flex-col gap-3">
                    <motion.div
                      initial={{ y: 40, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: 40, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="mt-6 p-5 rounded-3xl border border-[#d4522a]/20 bg-[#FCFBF9] shadow-[0_4px_20px_rgba(212,82,42,0.04)] hover:shadow-[0_4px_30px_rgba(212,82,42,0.08)] transition-all duration-300 flex flex-col items-center justify-center gap-3 z-40 text-center"
                    >
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[10px] font-extrabold text-[#d4522a]/70 uppercase tracking-[0.25em]">AI Tools</span>
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setIsHookAssistantOpen(!isHookAssistantOpen);
                          handleGenerateHooks();
                        }}
                        disabled={isGenerating}
                        className={`rounded-2xl border text-xs font-bold h-10 transition-all px-8 shadow-sm ${
                          isHookAssistantOpen 
                            ? "bg-[#d4522a]/10 border-[#d4522a] text-[#d4522a] shadow-[0_0_12px_rgba(212,82,42,0.15)]" 
                            : "bg-white border-[#d4522a]/30 hover:bg-[#d4522a]/5 hover:text-[#d4522a] hover:border-[#d4522a]/60 text-indigo-950/80"
                        }`}
                      >
                        📢 Add Hook
                      </Button>
                    </motion.div>

                    {/* Inline Hook Suggestions Rendered Directly Below the Toolbar */}
                    <AnimatePresence>
                      {isHookAssistantOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          className="bg-[#FCFBF9] border border-[#d4522a]/20 rounded-3xl p-6 shadow-[0_4px_30px_rgba(212,82,42,0.05)] hover:shadow-[0_4px_30px_rgba(212,82,42,0.08)] transition-all duration-300 flex flex-col gap-4"
                        >
                          <div className="flex items-center justify-between pb-3 border-b border-[#d4522a]/10">
                            <div className="flex items-center gap-2">
                              <Sparkles className="h-4 w-4 text-[#d4522a] shrink-0" />
                              <h3 className="text-xs font-bold uppercase tracking-widest text-[#d4522a]">
                                AI Hook Assistant
                              </h3>
                            </div>
                            <button
                              onClick={() => setIsHookAssistantOpen(false)}
                              className="p-1 rounded-lg text-muted-foreground hover:bg-[#d4522a]/5 hover:text-foreground transition-all"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {isGeneratingHooks ? (
                            <div className="flex flex-col items-center justify-center py-12 gap-3">
                              <Loader2 className="h-6 w-6 text-[#d4522a] animate-spin" />
                              <p className="text-xs text-muted-foreground animate-pulse">Drafting tailored hooks...</p>
                            </div>
                          ) : hookError ? (
                            <div className="flex flex-col gap-3 py-4 text-center">
                              <p className="text-xs text-destructive">{hookError}</p>
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => handleGenerateHooks(true)}
                                className="mx-auto rounded-xl text-[10px]"
                              >
                                Retry Generation
                              </Button>
                            </div>
                          ) : generatedHooks.length > 0 ? (
                            <div className="space-y-4">
                              <p className="text-[10px] text-muted-foreground">
                                Tailored options matching your tone and topic:
                              </p>
                              
                              {/* 3 Compact Hooks suggestions inline side-by-side or stacked cleanly */}
                              <div className="grid gap-3.5 grid-cols-1 md:grid-cols-3">
                                {generatedHooks.slice(0, 3).map((hookText, index) => {
                                  const styles = [
                                    { title: "⚡ Pattern Interrupt" },
                                    { title: "📖 Story Setup" },
                                    { title: "🎯 Direct Value" }
                                  ];
                                  const style = styles[index] || { title: "Custom Hook" };
                                  
                                  const hookScoreResult = scoreHook(hookText);
                                  const tags = getHookTags(hookText);

                                  return (
                                    <div
                                      key={index}
                                      className="p-4 rounded-2xl border border-[#d4522a]/15 bg-white dark:bg-card shadow-[0_2px_12px_rgba(0,0,0,0.01)] hover:shadow-[0_4px_16px_rgba(212,82,42,0.06)] hover:border-[#d4522a]/40 transition-all duration-300 flex flex-col justify-between gap-3"
                                    >
                                      <div className="space-y-2">
                                        <div className="flex justify-between items-center">
                                          <span className="text-[9px] font-bold text-indigo-950/80 dark:text-muted-foreground uppercase tracking-wide">
                                            {style.title}
                                          </span>
                                          
                                          <div className="flex items-center gap-1 bg-[#FCFBF9] border border-[#d4522a]/20 rounded-full px-2 py-0.5 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                                            <span className="text-[8px] font-extrabold text-[#d4522a]">Score:</span>
                                            <span className="text-[8px] font-extrabold text-indigo-950 dark:text-white">{hookScoreResult.score}</span>
                                          </div>
                                        </div>
                                        
                                        <p className="text-xs leading-relaxed text-indigo-950/90 dark:text-muted-foreground italic font-medium line-clamp-4 hover:line-clamp-none transition-all duration-250">
                                          "{hookText}"
                                        </p>
                                      </div>

                                      <div className="space-y-2.5">
                                        <div className="flex flex-wrap gap-1">
                                          {tags.map((tag, tIdx) => (
                                            <span
                                              key={tIdx}
                                              className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 border ${
                                                tag.isStrength
                                                  ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20"
                                                  : "bg-amber-500/10 text-amber-700 border-amber-500/20"
                                              }`}
                                            >
                                              {tag.isStrength ? "✓" : "⚡"} {tag.text}
                                            </span>
                                          ))}
                                        </div>

                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => handleUseHook(hookText)}
                                          className="w-full rounded-xl text-xs border-[#d4522a]/15 text-[#d4522a] hover:bg-[#d4522a]/5 hover:border-[#d4522a]/30 h-8 font-bold flex items-center justify-center gap-1 transition-all"
                                        >
                                          <PlusCircle className="h-3.5 w-3.5 mr-1" />
                                          Use Hook
                                        </Button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                              
                              <button
                                onClick={() => handleGenerateHooks(true)}
                                className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-[#d4522a] hover:text-[#a84121] transition-colors pt-1"
                              >
                                🔄 Regenerate Hooks
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-8 text-center gap-3">
                              <Sparkles className="h-5 w-5 text-muted-foreground" />
                              <p className="text-xs text-muted-foreground">Click generate to create hooks based on your post draft.</p>
                              <Button
                                onClick={() => handleGenerateHooks(true)}
                                className="rounded-xl bg-[#d4522a] hover:bg-[#a84121] text-white text-xs"
                              >
                                Generate Options
                              </Button>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </AnimatePresence>

              {/* ── Visible Intelligence: Voice Tags ──────── */}
              {voiceTags.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap animate-in fade-in duration-300">
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Writing in your style:</span>
                  {voiceTags.map((tag) => (
                    <span key={tag} className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/15">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* ── Suggested Engagement Window + Hashtags ─────────────── */}
              {(cachedRecommendation || displayHashtags.length > 0) && (
                <div ref={hashtagsContainerRef} className="grid gap-4 md:grid-cols-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  {cachedRecommendation && (
                    <div className="bg-[#FCFAF7] border border-amber-200/50 rounded-2xl p-5 shadow-[0_4px_24px_rgba(212,82,42,0.04)] hover:shadow-[0_4px_24px_rgba(212,82,42,0.08)] transition-all duration-300 flex flex-col gap-3">
                      <div className="flex items-center gap-2">
                        <Clock3 className="h-4 w-4 text-[#d4522a] shrink-0" />
                        <p className="text-[11px] font-bold uppercase tracking-widest text-[#d4522a] dark:text-orange-400">
                          Suggested Engagement Window
                        </p>
                      </div>
                      
                      {/* Timing Badge */}
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        className="text-base font-extrabold text-indigo-950 dark:text-white"
                      >
                        {cachedRecommendation.label}
                      </motion.div>

                      {/* Staggered explanation bullets */}
                      {cachedRecommendation.reasons.length > 0 && (
                        <motion.div
                          variants={{
                            hidden: {},
                            visible: {
                              transition: {
                                staggerChildren: 0.06, // Snappy fast stagger!
                                delayChildren: 0.2 // Thoughtful delay
                              }
                            }
                          }}
                          initial="hidden"
                          animate="visible"
                          className="space-y-1.5 pt-1 border-t border-border/30"
                        >
                          {cachedRecommendation.reasons.map((reason, index) => (
                            <motion.p
                              key={index}
                              variants={{
                                hidden: { opacity: 0, y: 6 },
                                visible: { opacity: 1, y: 0, transition: { duration: 0.25, ease: "easeOut" } }
                              }}
                              className="text-[11px] font-medium text-muted-foreground flex items-start gap-1"
                            >
                              {reason}
                            </motion.p>
                          ))}
                        </motion.div>
                      )}
                    </div>
                  )}

                  {displayHashtags.length > 0 && (
                    <div className="bg-linear-to-r from-orange-500/10 to-amber-500/5 border border-orange-500/20 rounded-xl p-4">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <Hash className="h-4 w-4 text-orange-600" />
                          <p className="text-xs font-semibold uppercase tracking-wider text-orange-700 dark:text-orange-400">
                            {alternativeHashtags.length > 0 ? "Alternative hashtags" : "Try different hashtags"}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[10px] font-semibold text-orange-600 hover:bg-orange-100 dark:hover:bg-orange-500/20 transition-all"
                          onClick={() => {
                            if (isGenerating) return;
                            setIsGenerating(true);
                            iteratePost(
                              content,
                              `Generate a completely different set of ${hashtagCount} hashtags. Use different hashtag topics and styles than before.`,
                              topic,
                              audience,
                              hashtags,
                              hashtagCount
                            )
                              .then(({ hashtags: newHashtags }) => {
                                setAlternativeHashtags(newHashtags || []);
                              })
                              .catch((error) => {
                                console.error("Hashtag regeneration error:", error);
                              })
                              .finally(() => {
                                setIsGenerating(false);
                              });
                          }}
                          disabled={isGenerating}
                        >
                          {isGenerating ? (
                            <><Loader2 className="h-3 w-3 animate-spin mr-1" /> Generating...</>
                          ) : (
                            <>✨ {alternativeHashtags.length > 0 ? "Generate more" : "Generate"}</>
                          )}
                        </Button>
                      </div>
                      {alternativeHashtags.length > 0 && (
                        <>
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {alternativeHashtags.map((tag) => (
                              <span
                                key={tag}
                                className="text-[11px] px-2 py-1 rounded-full bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-500/20 hover:bg-orange-500/20 cursor-pointer transition-colors"
                                onClick={() => {
                                  setHashtags(alternativeHashtags);
                                  setAlternativeHashtags([]);
                                }}
                                title="Click to use these hashtags"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                          <p className="text-[10px] text-muted-foreground">Click any hashtag set to use it in your post</p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ── Progress Milestone ────────────────────── */}
              {postsAnalyzed >= 5 && postsAnalyzed % 5 === 0 && (
                <div className="bg-gradient-to-r from-emerald-500/10 to-emerald-500/5 border border-emerald-500/20 rounded-xl p-3 text-center animate-in fade-in zoom-in-95 duration-500">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    🧠 PostAura has analyzed {postsAnalyzed} of your posts
                  </p>
                  <p className="text-[11px] text-emerald-600/80 dark:text-emerald-500/80 mt-0.5">
                    Your writing DNA is getting sharper with every post
                  </p>
                </div>
              )}

              {/* ── Feedback Loop (Step 2 — feels required) ── */}
              {feedbackState === "pending" && !isGenerating && (
                <div className="bg-gradient-to-br from-primary/8 via-primary/5 to-transparent border-2 border-primary/20 rounded-xl p-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-[10px] font-bold uppercase tracking-widest bg-primary text-primary-foreground px-2 py-0.5 rounded-full">Step 2</span>
                    <p className="text-sm font-semibold">Quick check — does this sound like you?</p>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 h-11 rounded-xl border-2 border-emerald-300 hover:bg-emerald-50 hover:border-emerald-400 dark:hover:bg-emerald-500/10 transition-all font-semibold"
                      onClick={() => {
                        setFeedbackState("approved");
                        sendVoiceFeedback("approved", null);
                      }}
                    >
                      <ThumbsUp className="h-4 w-4 mr-2 text-emerald-600" />
                      Yes, this is me 🔥
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 h-11 rounded-xl border-2 border-amber-300 hover:bg-amber-50 hover:border-amber-400 dark:hover:bg-amber-500/10 transition-all font-semibold"
                      onClick={() => {
                        setFeedbackState("rejected");
                        setShowFeedbackOptions(true);
                      }}
                      disabled={isGenerating}
                    >
                      <ThumbsDown className="h-4 w-4 mr-2 text-amber-600" />
                      Not quite — Try again
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-2 text-center">
                    This teaches PostAura your voice — posts get better every time
                  </p>
                </div>
              )}

              {/* Approved — instant value insight */}
              {feedbackState === "approved" && (
                <div className="bg-gradient-to-r from-emerald-500/10 to-emerald-500/5 border border-emerald-500/25 rounded-xl p-4 animate-in fade-in zoom-in-95 duration-300">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">✨</span>
                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Voice locked in. Your DNA just got stronger.</p>
                  </div>
                  <p className="text-xs text-emerald-600/80 dark:text-emerald-500/70">
                    {postsAnalyzed <= 2
                      ? "📈 We're learning your style — next post will be even closer to your voice"
                      : `🧠 ${postsAnalyzed} posts analyzed. PostAura now writes ${voiceTags.length > 0 ? voiceTags.slice(0, 3).join(" + ") : "in your unique style"}`}
                  </p>
                </div>
              )}

              {/* What feels off? */}
              {feedbackState === "rejected" && showFeedbackOptions && !isGenerating && (
                <div className="border-2 border-amber-500/25 bg-gradient-to-br from-amber-500/8 to-transparent rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                  <p className="text-sm font-semibold">What feels off? <span className="text-xs font-normal text-muted-foreground">(we'll fix it + remember for next time)</span></p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "🏢 Too formal", feedback: "too formal", instruction: "Rewrite this to be way more casual and conversational. Sound like a college student talking to peers, not a corporate exec. Use simpler words, shorter sentences, and a natural flow. Keep the bold formatting and emojis." },
                      { label: "😐 Too generic", feedback: "too generic", instruction: "This feels too generic. Make it much more specific and personal — add concrete details, specific numbers or observations. Remove any advice that could apply to literally anyone. Keep the bold formatting and emojis." },
                      { label: "🤷 Not my opinion", feedback: "not my opinion", instruction: "The author's personal takeaway/opinion isn't coming through strongly enough. Make the stance BOLDER and more provocative. The reader should know exactly what the author believes and why. Keep the bold formatting and emojis." },
                      { label: "📏 Too long", feedback: "too long", instruction: "Cut this by 40%. Keep only the most impactful sentences. Remove all filler, unnecessary transitions, and generic lines. Be ruthless. Keep the bold formatting and emojis." },
                    ].map((option) => (
                      <Button
                        key={option.label}
                        variant="secondary"
                        size="sm"
                        className="h-10 text-xs rounded-lg justify-start font-medium"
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

              {/* Post Quality Feedback Dialog */}
              {showPostQualityFeedback && postQualityRating === null && (
                <div className="border-2 border-blue-500/25 bg-gradient-to-br from-blue-500/8 to-transparent rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                  <p className="text-sm font-semibold">Quick question: Did you like this post? 👍</p>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1 h-10 text-xs rounded-lg font-medium"
                      onClick={() => submitPostQualityFeedback("liked")}
                    >
                      👍 Yes, I like it
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1 h-10 text-xs rounded-lg font-medium"
                      onClick={() => submitPostQualityFeedback("disliked")}
                    >
                      👎 Needs work
                    </Button>
                  </div>
                </div>
              )}

              {/* Post Quality Feedback Confirmation */}
              {postQualityRating && (
                <div className={`${postQualityRating === 'liked' ? 'bg-emerald-500/10 border-emerald-500/25' : 'bg-amber-500/10 border-amber-500/25'} border-2 rounded-xl p-4 animate-in fade-in zoom-in-95 duration-300`}>
                  <p className="text-sm font-bold">
                    {postQualityRating === 'liked' ? '✅ Feedback saved! PostAura is learning.' : '📝 Thanks for the feedback! Next post will be better.'}
                  </p>
                </div>
              )}

              {/* ── Version History (collapsible) ─────────── */}
              {showHistory && history.length > 0 && (
                <div className="bg-muted/20 border rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold flex items-center gap-1.5 uppercase tracking-wider text-muted-foreground">
                      <HistoryIcon className="h-3.5 w-3.5" /> Version History
                    </h4>
                    <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{history.length} versions</span>
                  </div>
                  <div className="space-y-1.5 max-h-[180px] overflow-y-auto">
                    {[...history].reverse().map((item, ri) => {
                      const i = history.length - 1 - ri;
                      return (
                        <div key={i} className="flex items-center justify-between bg-background border rounded-lg p-2.5 text-xs group hover:border-primary/20 transition-colors">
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
              <div className="bg-muted/30 rounded-xl p-4 border space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <Wand2 className="h-3.5 w-3.5" /> Refine
                </div>

                <div className="flex flex-wrap gap-2">
                  {["Make it punchier", "Polarize", "Shorten", "Make it story-driven", "Add a CTA"].map((cmd) => (
                    <Button
                      key={cmd}
                      variant="secondary"
                      size="sm"
                      className="h-8 text-xs rounded-full"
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
                    className="text-sm rounded-xl"
                  />
                  <Button
                    onClick={() => handleIterate(iterationInstruction)}
                    disabled={!iterationInstruction.trim() || isGenerating}
                    size="icon"
                    className="shrink-0 rounded-xl"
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
            {isGenerating && phase === "result" && (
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
                  className="relative rounded-3xl border border-border/60 bg-card/95 px-8 py-7 shadow-[0_30px_90px_-45px_rgba(59,130,246,0.6)] min-w-[280px]"
                >
                  <motion.div
                    className="absolute -inset-0.5 rounded-3xl pointer-events-none"
                    style={{
                      background: "linear-gradient(120deg, rgba(99,102,241,0.22), rgba(14,165,233,0.18), rgba(16,185,129,0.18))",
                    }}
                    animate={{ opacity: [0.35, 0.65, 0.35] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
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
