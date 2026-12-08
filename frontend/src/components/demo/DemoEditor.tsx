import React from "react";
import {
  Sparkles,
  Bookmark,
  CalendarPlus,
  ThumbsUp,
  MessageSquare,
  Repeat2,
  Send,
  Check,
  Flame,
  ArrowRight,
  TrendingUp,
  Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { DemoPost, DEMO_USER } from "./demoData";

interface DemoEditorProps {
  post: DemoPost;
  isRefining: boolean;
  showScoreCelebration: boolean;
  onSaveClick?: () => void;
  onScheduleClick?: () => void;
}

export const DemoEditor: React.FC<DemoEditorProps> = ({
  post,
  isRefining,
  showScoreCelebration,
  onSaveClick,
  onScheduleClick,
}) => {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--pa-bg-base)]">
      {/* Top Action Header Bar */}
      <header className="h-16 px-6 border-b border-[var(--pa-border)] bg-[var(--pa-bg-raised)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)] border border-[var(--pa-accent-border)] uppercase tracking-wider">
            {post.topic}
          </span>
          <span className="text-xs text-[var(--pa-text-tertiary)] hidden sm:inline">
            Audience: <strong className="text-[var(--pa-text-secondary)]">{post.audience}</strong>
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSaveClick}
            id="demo-save-btn"
            className="h-9 px-4 rounded-[var(--pa-radius-sm)] bg-[var(--pa-bg-overlay)] hover:bg-[var(--pa-border-strong)] text-[var(--pa-text-primary)] border border-[var(--pa-border)] text-xs font-medium flex items-center gap-2 cursor-pointer transition-all"
          >
            <Bookmark className="h-3.5 w-3.5 text-[var(--pa-accent)]" />
            <span>Save to My Posts</span>
          </button>

          <button
            type="button"
            onClick={onScheduleClick}
            id="demo-schedule-btn"
            className="h-9 px-4 rounded-[var(--pa-radius-sm)] bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white text-xs font-medium flex items-center gap-2 cursor-pointer transition-all shadow-md shadow-[var(--pa-accent)]/20"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>Schedule</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Dual Column */}
      <div className="flex-1 overflow-y-auto p-6 md:p-8 flex flex-col lg:flex-row gap-6">
        {/* Left Column: Editor & Scoring Controls */}
        <div className="flex-1 flex flex-col space-y-5">
          {/* Scoring & Dopamine Bar */}
          <div className="bg-[var(--pa-bg-raised)] border border-[var(--pa-border)] rounded-[var(--pa-radius-lg)] p-5 flex items-center justify-between relative overflow-hidden shadow-sm">
            <div className="flex items-center gap-4">
              {/* Score Circular Badge */}
              <div className="relative">
                <div
                  className="w-14 h-14 rounded-full border-2 grid place-items-center transition-colors duration-500"
                  style={{
                    borderColor: post.score >= 95 ? "#10B981" : "var(--pa-accent)",
                    background: post.score >= 95 ? "rgba(16, 185, 129, 0.12)" : "rgba(206, 80, 39, 0.12)",
                  }}
                >
                  <span
                    className="font-mono text-xl font-bold transition-colors duration-300"
                    style={{ color: post.score >= 95 ? "#34D399" : "var(--pa-accent)" }}
                  >
                    {post.score}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-[var(--pa-text-primary)]">
                    {post.score >= 95 ? "High-Retention Hook (98%)" : "Good Draft Score (88%)"}
                  </p>
                  <AnimatePresence>
                    {showScoreCelebration && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.5, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-mono text-xs font-bold"
                      >
                        +10 Score Boost! 🚀
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <p className="text-xs text-[var(--pa-text-tertiary)] mt-0.5">
                  {post.score >= 95
                    ? "Hook creates curiosity gap; optimized for top-of-feed retention."
                    : "Opening line can be punchier to increase first-hour read-through rate."}
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-[var(--pa-accent)]">
              <Zap className="h-4 w-4" />
              <span>Algorithmic Pacing</span>
            </div>
          </div>

          {/* Quick Iteration Chips */}
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--pa-text-tertiary)]">
              Instant AI Refinement
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Punchier", isTarget: true },
                { label: "Polarize", isTarget: false },
                { label: "Shorten", isTarget: false },
                { label: "Story", isTarget: false },
                { label: "Data", isTarget: false },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-mono transition-all flex items-center gap-1.5 ${
                    chip.isTarget && isRefining
                      ? "bg-[var(--pa-accent)] text-white border-[var(--pa-accent)] shadow-md shadow-[var(--pa-accent)]/30 scale-105"
                      : chip.isTarget && post.score >= 95
                      ? "bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)] border-[var(--pa-accent-border)] font-semibold"
                      : "bg-[var(--pa-bg-raised)] text-[var(--pa-text-secondary)] border-[var(--pa-border)] hover:border-[var(--pa-border-strong)]"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{chip.label}</span>
                  {chip.isTarget && post.score >= 95 && <Check className="h-3 w-3 ml-0.5 text-[var(--pa-accent)]" />}
                </button>
              ))}
            </div>
          </div>

          {/* Main Draft Area */}
          <div className="flex-1 bg-[var(--pa-bg-raised)] border border-[var(--pa-border)] rounded-[var(--pa-radius-lg)] p-5 flex flex-col shadow-sm relative">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--pa-border)] text-xs font-mono text-[var(--pa-text-tertiary)]">
              <span>POST BODY</span>
              <span>{post.body.split(" ").length + post.hook.split(" ").length} WORDS</span>
            </div>

            <div className="font-sans text-sm md:text-base text-[var(--pa-text-primary)] leading-relaxed whitespace-pre-line overflow-y-auto">
              <span className="font-semibold text-white bg-[var(--pa-accent-subtle)] px-1 rounded block mb-2 border-l-2 border-[var(--pa-accent)] pl-2">
                {post.hook}
              </span>
              <span>{post.body}</span>
              <p className="mt-4 text-[var(--pa-accent)] font-medium italic">{post.takeaway}</p>
            </div>
          </div>
        </div>

        {/* Right Column: Live LinkedIn Mockup */}
        <div className="w-full lg:w-[480px] shrink-0 flex flex-col space-y-3">
          <div className="flex items-center justify-between px-1 text-xs font-mono text-[var(--pa-text-tertiary)]">
            <span>LINKEDIN FEED PREVIEW</span>
            <span className="text-emerald-400">● Live Preview</span>
          </div>

          <motion.div
            layout
            className="bg-[#141210] border border-[var(--pa-border-strong)] rounded-xl p-5 shadow-xl space-y-4 relative"
            animate={{
              borderColor: post.score >= 95 ? "var(--pa-accent-border)" : "var(--pa-border-strong)",
            }}
          >
            {/* Author Header */}
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-600 to-orange-700 grid place-items-center font-semibold text-sm text-white shrink-0">
                {DEMO_USER.initials}
              </div>
              <div className="overflow-hidden">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-sm text-stone-100">{DEMO_USER.name}</span>
                  <span className="text-[10px] text-stone-400">· 1st</span>
                  <span className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 text-[10px] font-mono uppercase tracking-wider text-stone-300">
                    {DEMO_USER.sampleLabel}
                  </span>
                </div>
                <p className="text-xs text-stone-400 truncate">{DEMO_USER.headline}</p>
                <div className="flex items-center gap-1 text-[11px] text-stone-400 mt-0.5">
                  <span>Just now</span>
                  <span>·</span>
                  <span>🌐</span>
                </div>
              </div>
            </div>

            {/* LinkedIn Post Text Content */}
            <div className="text-stone-200 text-sm leading-relaxed whitespace-pre-line space-y-2">
              <p className="font-medium text-white">{post.hook}</p>
              <p className="text-stone-300 font-light text-xs sm:text-sm">{post.body}</p>
              <p className="font-medium text-stone-100 pt-1">{post.takeaway}</p>
              <div className="flex flex-wrap gap-1.5 pt-2 text-xs text-[var(--pa-accent)] font-mono">
                {post.hashtags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </div>

            {/* Social Metrics Bar */}
            <div className="pt-3 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
              <div className="flex items-center gap-1.5">
                <span className="flex -space-x-1">
                  <span className="w-4 h-4 rounded-full bg-blue-600 grid place-items-center text-[9px] text-white">👍</span>
                  <span className="w-4 h-4 rounded-full bg-red-600 grid place-items-center text-[9px] text-white">❤️</span>
                </span>
                <span>{post.likes}</span>
              </div>
              <div>
                <span>{post.comments} comments</span>
                <span className="mx-1.5">·</span>
                <span>{post.reposts} reposts</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-2 border-t border-stone-800/80 flex justify-between text-xs text-stone-400 font-medium">
              <span className="flex items-center gap-1.5 hover:text-stone-200 cursor-pointer">
                <ThumbsUp className="h-4 w-4" /> Like
              </span>
              <span className="flex items-center gap-1.5 hover:text-stone-200 cursor-pointer">
                <MessageSquare className="h-4 w-4" /> Comment
              </span>
              <span className="flex items-center gap-1.5 hover:text-stone-200 cursor-pointer">
                <Repeat2 className="h-4 w-4" /> Repost
              </span>
              <span className="flex items-center gap-1.5 hover:text-stone-200 cursor-pointer">
                <Send className="h-4 w-4" /> Send
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};
