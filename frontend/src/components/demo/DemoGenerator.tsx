import React from "react";
import { Wand2, Sparkles, Loader2, Compass, Brain, Flame, ArrowRight } from "lucide-react";
import { motion } from "motion/react";

interface DemoGeneratorProps {
  typedIdea: string;
  isGenerating: boolean;
  onGenerateClick?: () => void;
}

export const DemoGenerator: React.FC<DemoGeneratorProps> = ({
  typedIdea,
  isGenerating,
  onGenerateClick,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-[var(--pa-bg-base)] flex flex-col justify-center items-center relative">
      {/* Background ambient glow */}
      <div
        className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[350px] pointer-events-none filter blur-3xl opacity-20"
        style={{
          background: "radial-gradient(circle, var(--pa-accent) 0%, transparent 70%)",
        }}
      />

      <div className="w-full max-w-3xl space-y-8 relative z-10">
        {/* Header Block */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--pa-accent-subtle)] border border-[var(--pa-accent-border)] text-xs font-mono text-[var(--pa-accent)] uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Writing Workspace</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-heading font-normal tracking-tight text-[var(--pa-text-primary)]">
            What's on your mind today?
          </h1>
          <p className="text-sm md:text-base text-[var(--pa-text-secondary)] font-light max-w-xl mx-auto">
            Drop raw thoughts, meeting takeaways, or rough notes. PostAura formats them for high LinkedIn reach.
          </p>
        </div>

        {/* Input Box Card */}
        <motion.div
          className="bg-[var(--pa-bg-raised)] border border-[var(--pa-border-strong)] rounded-[var(--pa-radius-xl)] p-6 shadow-2xl space-y-5 relative"
          animate={{
            borderColor: typedIdea ? "var(--pa-accent-border)" : "var(--pa-border-strong)",
            boxShadow: isGenerating
              ? "0 0 35px rgba(206, 80, 39, 0.25)"
              : "0 10px 30px rgba(0,0,0,0.4)",
          }}
          transition={{ duration: 0.3 }}
        >
          <div className="relative min-h-[140px] flex flex-col justify-between">
            <div className="font-sans text-lg md:text-xl text-[var(--pa-text-primary)] leading-relaxed select-none whitespace-pre-wrap">
              {typedIdea ? (
                <>
                  <span>{typedIdea}</span>
                  <span className="inline-block w-2 h-5 ml-1 bg-[var(--pa-accent)] animate-pulse" />
                </>
              ) : (
                <span className="text-[var(--pa-text-disabled)] font-light">
                  e.g. "I learned an important lesson building my first product, and I want to share it with my audience..."
                </span>
              )}
            </div>

            {/* Quick selectors bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[var(--pa-border)]">
              <div className="flex items-center gap-3 text-xs text-[var(--pa-text-tertiary)] font-mono">
                <span>AUDIENCE:</span>
                <span className="px-2.5 py-1 rounded-md bg-[var(--pa-bg-overlay)] text-[var(--pa-text-secondary)] border border-[var(--pa-border)]">
                  Founders & Creators
                </span>
                <span className="ml-2">TONE:</span>
                <span className="px-2.5 py-1 rounded-md bg-[var(--pa-bg-overlay)] text-[var(--pa-text-secondary)] border border-[var(--pa-border)]">
                  Conversational
                </span>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={onGenerateClick}
                disabled={isGenerating}
                className="h-11 px-6 rounded-[var(--pa-radius-md)] bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white font-medium text-sm flex items-center gap-2.5 shadow-lg shadow-[var(--pa-accent)]/20 transition-all cursor-pointer disabled:opacity-80"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Synthesizing voice & hooks...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    <span>Generate Post</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>

        {/* Quick Inspiration Pills */}
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--pa-text-tertiary)] text-center">
            Or start from high-performing templates
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {[
              { emoji: "🚀", text: "Share your latest launch" },
              { emoji: "🧠", text: "Share an AI workflow" },
              { emoji: "🔥", text: "Share a controversial opinion" },
            ].map((tmpl, idx) => (
              <div
                key={idx}
                className="px-3.5 py-2 rounded-lg bg-[var(--pa-bg-raised)] border border-[var(--pa-border)] text-xs text-[var(--pa-text-secondary)] flex items-center gap-2 hover:border-[var(--pa-accent-border)] transition-colors select-none cursor-pointer"
              >
                <span>{tmpl.emoji}</span>
                <span>{tmpl.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
