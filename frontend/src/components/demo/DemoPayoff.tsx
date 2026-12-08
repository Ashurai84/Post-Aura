import React, { useEffect, useRef } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { motion } from "motion/react";

interface DemoPayoffProps {
  visible: boolean;
  onReplay: () => void;
}

export const DemoPayoff: React.FC<DemoPayoffProps> = ({ visible, onReplay }) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!visible) return;
    dialogRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onReplay();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [visible, onReplay]);

  if (!visible) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
      className="absolute inset-0 z-40 backdrop-blur-md bg-[#0C0A09]/75 flex items-center justify-center p-6 select-none"
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-payoff-heading"
        tabIndex={-1}
        initial={{ scale: 0.92, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="max-w-xl w-full bg-[#16120E] border border-[var(--pa-accent-border)] rounded-[var(--pa-radius-2xl)] p-8 sm:p-10 shadow-[0_25px_60px_rgba(0,0,0,0.8)] text-center relative overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
      >
        {/* Subtle radial aura */}
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 pointer-events-none filter blur-3xl opacity-30"
          style={{
            background: "radial-gradient(circle, var(--pa-accent) 0%, transparent 70%)",
          }}
        />

        <div className="relative z-10 space-y-6">
          {/* Logo Reveal */}
          <div className="flex justify-center items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[var(--pa-accent-subtle)] border border-[var(--pa-accent-border)] grid place-items-center font-serif italic text-2xl text-[var(--pa-accent)] shadow-[0_0_20px_rgba(206,80,39,0.3)]">
              P
            </div>
            <span className="font-serif text-3xl tracking-tight text-white">PostAura</span>
          </div>

          {/* Payoff Copy */}
          <div className="space-y-3">
            <h2 id="demo-payoff-heading" className="text-3xl sm:text-4xl font-heading font-normal tracking-tight text-white leading-tight">
              Your ideas. Your voice.<br />
              <span className="italic text-[var(--pa-accent)]">
                A more consistent LinkedIn presence.
              </span>
            </h2>
            <p className="text-sm text-stone-300 font-light max-w-md mx-auto leading-relaxed">
              From raw thoughts to high-retention authority posts in two minutes. Not ChatGPT slop.
            </p>
          </div>

          {/* Trust points */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-mono text-stone-400">
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[var(--pa-accent)]" aria-hidden="true" /> 3 free generations to try
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[var(--pa-accent)]" aria-hidden="true" /> Drafts stay private
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[var(--pa-accent)]" aria-hidden="true" /> No credit card
            </span>
          </div>

          {/* Action CTAs */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="/register"
              className="w-full sm:w-auto h-12 px-7 rounded-xl bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white text-sm font-medium flex items-center justify-center gap-2.5 shadow-lg shadow-[var(--pa-accent)]/30 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#16120E]"
            >
              <span>Start Writing Free</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onReplay}
              className="w-full sm:w-auto h-12 px-5 rounded-xl bg-[#292524] hover:bg-[#383330] text-stone-200 text-sm font-medium flex items-center justify-center gap-2 border border-stone-700 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#16120E]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Replay Demo</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
