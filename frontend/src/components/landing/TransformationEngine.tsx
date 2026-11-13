import { useState, useRef } from "react";
import { Sparkles, TrendingUp, Zap, ThumbsUp, MessageSquare, Repeat2, Send, Check } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

export type ExamplePreset = "founder" | "engineer" | "growth";

interface PresetData {
  id: ExamplePreset;
  label: string;
  badge: string;
  author: {
    name: string;
    headline: string;
    initials: string;
    avatarBg: string;
  };
  rawNote: {
    title: string;
    content: string;
    wordCount: number;
    flaws: string[];
  };
  refinedPost: {
    score: number;
    hookStrength: string;
    hook: string;
    bodyParagraphs: string[];
    takeaway: string;
    hashtags: string[];
    likes: string;
    comments: string;
    reposts: string;
    reachContext: string;
  };
}

const PRESETS: Record<ExamplePreset, PresetData> = {
  founder: {
    id: "founder",
    label: "Founder Playbook",
    badge: "Startup Journey",
    author: {
      name: "Alex Rivera",
      headline: "Building PostAura · Editorial AI Workspace · 42k followers",
      initials: "AR",
      avatarBg: "from-amber-600 to-orange-700",
    },
    rawNote: {
      title: "Raw Brain Dump (Apple Notes)",
      content:
        "spent 3 weeks coding our MVP in total silence. launched yesterday. 0 signups. building without talking to users is suicide. going to talk to 10 customers every single day from now on.",
      wordCount: 29,
      flaws: ["Buried conclusion", "Monolithic block text", "No reader curiosity gap"],
    },
    refinedPost: {
      score: 98,
      hookStrength: "High-Retention Hook (98%)",
      hook: "I spent 3 weeks building in total silence.\nYesterday, we launched.\n\nResult: Exactly 0 users.",
      bodyParagraphs: [
        "Here is the brutal lesson every founder learns the expensive way:",
        "1. Code does not sell itself.\n2. Silence does not build an audience.\n3. Launching without conversations is pure hope, not strategy.",
        "Instead of writing code this week, ask 10 target operators what hurts most in their current workflow.",
      ],
      takeaway: "Distribution is not what you do after you build.\nDistribution is why you build.",
      hashtags: ["#Startups", "#FounderLessons", "#BuildInPublic"],
      likes: "1,842",
      comments: "194",
      reposts: "48",
      reachContext: "Optimized for first-hour feed distribution",
    },
  },
  engineer: {
    id: "engineer",
    label: "Engineering Insight",
    badge: "System Architecture",
    author: {
      name: "Sarah Chen",
      headline: "Staff Systems Engineer · Distributed Databases · 28k followers",
      initials: "SC",
      avatarBg: "from-stone-700 to-stone-900",
    },
    rawNote: {
      title: "Slack Scratchpad / Post-Mortem Note",
      content:
        "we spent 4 days debugging a redis latency spike. turned out somebody set no eviction policy and memory blew up. simple monitoring could have saved us 20 hours.",
      wordCount: 27,
      flaws: ["Too informal", "Missing technical takeaway", "Lacks structural rhythm"],
    },
    refinedPost: {
      score: 96,
      hookStrength: "Authority Hook (96%)",
      hook: "A $40,000 production outage that took 4 days to solve...\n\nAll caused by a single omitted Redis configuration line.",
      bodyParagraphs: [
        "Under 12,000 req/sec, here is how the cascade occurred:",
        "• Memory usage crossed the 99% threshold\n• No maxmemory-policy eviction was declared\n• Cache misses cascaded directly to PostgreSQL\n• Read replica connections exhausted in 90 seconds",
        "The bugfix took 30 seconds. The post-mortem took 4 days.",
      ],
      takeaway: "Senior engineers don't just write functional code.\nThey design for graceful degradation when dependencies fail.",
      hashtags: ["#SoftwareEngineering", "#SystemDesign", "#DevOps"],
      likes: "2,310",
      comments: "312",
      reposts: "85",
      reachContext: "High-dwell rate technical breakdown structure",
    },
  },
  growth: {
    id: "growth",
    label: "Growth & Inbound",
    badge: "Client Advisory",
    author: {
      name: "Marcus Vance",
      headline: "Growth Consultant · $280k pipeline via organic LinkedIn · 36k followers",
      initials: "MV",
      avatarBg: "from-stone-800 to-orange-950",
    },
    rawNote: {
      title: "Raw Notes & Brain Dump",
      content:
        "stop cold DMing people offering help. share your actual case studies with numbers and clients will reach out to you instead. outbound is exhausting inbound is scalable.",
      wordCount: 26,
      flaws: ["Generic opinion", "Unsubstantiated claim", "Lacks tactical framework"],
    },
    refinedPost: {
      score: 97,
      hookStrength: "Contrarian Hook (97%)",
      hook: "I sent 400 cold DMs in January: 1 response.\nI published 12 unfiltered client breakdowns in February: $64k in inbound pipeline.",
      bodyParagraphs: [
        "Cold outreach forces prospects to gamble on an unknown quantity.",
        "Public proof lets high-intent buyers qualify your thinking before ever scheduling a discovery call.",
        "The 3-part framework for authority-building posts:\n1. The exact constraint you inherited\n2. The non-obvious lever you applied\n3. The unfiltered outcome with concrete metrics",
      ],
      takeaway: "Your highest-converting sales asset is demonstrating how clearly you think in public.",
      hashtags: ["#Consulting", "#B2BGrowth", "#InboundStrategy"],
      likes: "1,520",
      comments: "148",
      reposts: "62",
      reachContext: "Structured for comments & inbound profile visits",
    },
  },
};

export function TransformationEngine() {
  const [activePreset, setActivePreset] = useState<ExamplePreset>("founder");
  const [viewMode, setViewMode] = useState<"side-by-side" | "linkedin">("side-by-side");
  const containerRef = useRef<HTMLDivElement>(null);
  const cardBodyRef = useRef<HTMLDivElement>(null);

  const current = PRESETS[activePreset];

  // GSAP animation when preset changes
  useGSAP(
    () => {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion || !cardBodyRef.current) return;

      gsap.fromTo(
        cardBodyRef.current,
        { opacity: 0.5, y: 8 },
        { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }
      );
    },
    { dependencies: [activePreset, viewMode], scope: containerRef }
  );

  return (
    <div id="demo" ref={containerRef} className="w-full relative scroll-mt-24">
      {/* Subtle warm amber glow beneath the engine */}
      <div
        className="absolute left-1/2 -bottom-8 -translate-x-1/2 w-[600px] sm:w-[840px] h-[260px] pointer-events-none rounded-full blur-3xl"
        style={{
          background: "radial-gradient(ellipse at center, rgba(212, 82, 42, 0.14) 0%, rgba(212, 82, 42, 0.04) 50%, transparent 75%)",
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 rounded-[20px] sm:rounded-[28px] bg-stone-900 border border-stone-800 shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden">
        {/* Top Control Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 px-5 sm:px-7 py-3.5 border-b border-stone-800 bg-stone-950/80">
          {/* Status & Title */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-stone-700 border border-stone-600" />
              <span className="w-2.5 h-2.5 rounded-full bg-stone-700 border border-stone-600" />
              <span className="w-2.5 h-2.5 rounded-full bg-stone-700 border border-stone-600" />
            </div>
            <span className="h-3.5 w-px bg-stone-800" aria-hidden="true" />
            <div className="flex items-center gap-2 text-xs font-mono">
              <Sparkles className="h-3.5 w-3.5 text-[#D4522A]" />
              <span className="font-medium text-stone-200">Interactive Transformation Engine</span>
            </div>
          </div>

          {/* Preset Switchers (Plain text only, zero emoji) */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-stone-950 border border-stone-800 self-start sm:self-auto" role="tablist">
            {(["founder", "engineer", "growth"] as ExamplePreset[]).map((key) => {
              const isSelected = activePreset === key;
              return (
                <button
                  key={key}
                  id={`preset-${key}-btn`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActivePreset(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all duration-200 cursor-pointer ${isSelected
                    ? "bg-stone-800 text-stone-100 font-semibold border border-stone-700/80 shadow-xs"
                    : "text-stone-400 hover:text-stone-200"
                    }`}
                >
                  {PRESETS[key].label}
                </button>
              );
            })}
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="transformation-view-mode-btn"
              onClick={() => setViewMode(viewMode === "side-by-side" ? "linkedin" : "side-by-side")}
              className="text-xs font-mono px-3 py-1.5 rounded-lg border border-stone-700/80 bg-stone-800/80 hover:bg-stone-800 text-stone-300 hover:text-white transition-colors cursor-pointer"
            >
              {viewMode === "side-by-side" ? "Full LinkedIn Preview" : "Split Before / After"}
            </button>
          </div>
        </div>

        {/* Engine Body */}
        <div ref={cardBodyRef} className="p-5 sm:p-8 lg:p-9 bg-stone-900">
          <div
            className={`grid gap-6 lg:gap-8 items-stretch ${viewMode === "side-by-side" ? "lg:grid-cols-12" : "grid-cols-1 max-w-2xl mx-auto"
              }`}
          >
            {/* ─── LEFT: The Raw Brain Dump ─── */}
            {viewMode === "side-by-side" && (
              <div className="lg:col-span-5 flex flex-col justify-between rounded-xl sm:rounded-2xl border border-stone-800 bg-stone-950/70 p-5 sm:p-6 shadow-inner">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400 font-medium">
                      01 · Raw Brain Dump
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-stone-800 text-amber-400 font-medium border border-stone-700">
                      Unstructured Draft
                    </span>
                  </div>

                  <div className="space-y-2">
                    <p className="font-mono text-xs text-stone-400">
                      Source: {current.rawNote.title}
                    </p>
                    <div className="font-mono text-xs sm:text-sm leading-relaxed text-stone-300 bg-stone-900/90 p-4 rounded-xl border border-stone-800/80 min-h-[110px]">
                      "{current.rawNote.content}"
                      <span className="inline-block w-1.5 h-4 ml-1 bg-[#D4522A] animate-pulse align-middle" />
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <p className="text-[11px] font-mono text-stone-400 uppercase tracking-wider">
                      Draft Friction Detected:
                    </p>
                    <div className="space-y-1.5">
                      {current.rawNote.flaws.map((flaw, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-xs text-stone-400">
                          <span className="text-amber-500 text-[11px]">✕</span>
                          <span>{flaw}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-5 mt-5 border-t border-stone-800 flex items-center justify-between text-xs font-mono text-stone-400">
                  <span>Input: {current.rawNote.wordCount} words</span>
                  <span className="text-[#D4522A] font-medium flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5" />
                    Editorial Loop Ready
                  </span>
                </div>
              </div>
            )}

            {/* ─── RIGHT: The Authentic LinkedIn Output ─── */}
            <div
              className={`${viewMode === "side-by-side" ? "lg:col-span-7" : "w-full"
                } rounded-xl sm:rounded-2xl border border-stone-800 bg-stone-950/90 p-5 sm:p-7 shadow-[0_8px_24px_rgba(0,0,0,0.4)] space-y-5`}
            >
              {/* Header / Post Meta */}
              <div className="flex items-start justify-between gap-4 border-b border-stone-800 pb-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-gradient-to-tr ${current.author.avatarBg} text-stone-100 font-bold text-xs sm:text-sm flex items-center justify-center border border-stone-700 shadow-xs`}
                  >
                    {current.author.initials}
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-sm text-stone-100">{current.author.name}</span>
                      <span className="text-xs text-stone-400 font-normal">· 1st</span>
                      <span className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 text-[10px] font-mono uppercase tracking-wider text-stone-300">
                        Sample
                      </span>
                    </div>
                    <p className="text-xs text-stone-400 leading-tight max-w-[260px] sm:max-w-none line-clamp-1">
                      {current.author.headline}
                    </p>
                    <p className="text-[11px] text-stone-400 font-mono">
                      Published via PostAura · Just now
                    </p>
                  </div>
                </div>

                {/* Score Dial */}
                <div className="flex flex-col items-end">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-900 border border-stone-700 text-stone-200">
                    <TrendingUp className="h-3 w-3 text-[#D4522A]" />
                    <span className="text-xs font-mono font-semibold">
                      Score: {current.refinedPost.score}/100
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-stone-400 mt-1">
                    {current.refinedPost.hookStrength}
                  </span>
                </div>
              </div>

              {/* Formatted Content */}
              <div className="space-y-3.5 font-sans text-sm text-stone-200 leading-relaxed">
                {/* Hook */}
                <p className="font-semibold text-base sm:text-[17px] text-stone-100 whitespace-pre-line leading-snug">
                  {current.refinedPost.hook}
                </p>

                {/* Body Paragraphs */}
                {current.refinedPost.bodyParagraphs.map((para, i) => (
                  <p key={i} className="text-stone-300 whitespace-pre-line text-sm sm:text-[14.5px]">
                    {para}
                  </p>
                ))}

                {/* Takeaway Box */}
                <div className="p-3.5 rounded-lg bg-stone-900 border-l-2 border-[#D4522A] border-t border-r border-b border-stone-800">
                  <p className="font-medium text-xs sm:text-sm text-stone-200 whitespace-pre-line">
                    {current.refinedPost.takeaway}
                  </p>
                </div>

                {/* Hashtags */}
                <div className="flex flex-wrap gap-2 pt-1 font-mono text-xs">
                  {current.refinedPost.hashtags.map((tag, idx) => (
                    <span key={idx} className="text-[#D4522A] opacity-90 hover:opacity-100">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Reactions Bar */}
              <div className="border-t border-stone-800 pt-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs text-stone-400 font-mono">
                  <div className="flex items-center gap-2">
                    <span className="flex -space-x-1">
                      <span className="inline-grid size-4 place-items-center rounded-full bg-stone-700 text-[10px]">
                        ★
                      </span>
                    </span>
                    <span>{current.refinedPost.likes} reactions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{current.refinedPost.comments} comments</span>
                    <span>·</span>
                    <span>{current.refinedPost.reposts} reposts</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1 border-t border-stone-800/80 pt-2 text-xs text-stone-400 font-medium">
                  <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-md hover:bg-stone-800/40">
                    <ThumbsUp className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Like</span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-md hover:bg-stone-800/40">
                    <MessageSquare className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Comment</span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-md hover:bg-stone-800/40">
                    <Repeat2 className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Repost</span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-md hover:bg-stone-800/40">
                    <Send className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Send</span>
                  </div>
                </div>
              </div>

              {/* Real Distribution Context Note */}
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-stone-900 border border-stone-800 text-[11px] font-mono text-stone-300">
                <span className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#D4522A]" />
                  <span>Structure Analysis: High Engagement Potential</span>
                </span>
                <span className="text-stone-400">{current.refinedPost.reachContext}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
