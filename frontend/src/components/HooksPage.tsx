import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Megaphone,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Search,
  Lightbulb,
  ArrowRight
} from "lucide-react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import {
  HOOK_CATEGORIES,
  HOOK_OF_THE_DAY_FORMULAS
} from "../data/hooks";
import { scoreHook, HookScoreResult } from "../lib/scoring";

interface HooksPageProps {
  onNavigate: (tab: string) => void;
  onUseIdea?: (idea: string) => void;
}

export function HooksPage({ onNavigate, onUseIdea }: HooksPageProps) {
  // ────────────────────────────────────────────────────────
  // SECTION 1: Hook of the Day (changes daily based on day of week)
  // ────────────────────────────────────────────────────────
  const dailyHookIndex = useMemo(() => {
    const day = new Date().getDay(); // 0 (Sun) to 6 (Sat)
    return day % HOOK_OF_THE_DAY_FORMULAS.length;
  }, []);

  const dailyHook = useMemo(() => {
    return HOOK_OF_THE_DAY_FORMULAS[dailyHookIndex];
  }, [dailyHookIndex]);

  const handleUseHook = (formula: string, category: string, example: string) => {
    const templateData = {
      formula,
      category,
      example
    };
    sessionStorage.setItem("hookTemplate", JSON.stringify(templateData));

    // Also inject as starter idea for the editor if applicable
    if (onUseIdea) {
      onUseIdea(`[Hook Template: ${formula}]\n\nExample: ${example}\n\n`);
    } else {
      onNavigate("editor");
    }
  };

  // ────────────────────────────────────────────────────────
  // SECTION 2: Collapsible Accordion Hook Library
  // ────────────────────────────────────────────────────────
  const [expandedCategory, setExpandedCategory] = useState<string | null>(() => {
    return sessionStorage.getItem("activeHookAccordionCategory") || "Bold Hooks";
  });

  const toggleCategory = (categoryTitle: string) => {
    setExpandedCategory(prev => {
      const next = prev === categoryTitle ? null : categoryTitle;
      if (next) {
        sessionStorage.setItem("activeHookAccordionCategory", next);
      } else {
        sessionStorage.removeItem("activeHookAccordionCategory");
      }
      return next;
    });
  };

  // State to support future searching functionality
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return HOOK_CATEGORIES;
    const query = searchQuery.toLowerCase();
    return HOOK_CATEGORIES.map(category => {
      const matchingHooks = category.hooks.filter(hook =>
        hook.formula.toLowerCase().includes(query) ||
        hook.example.toLowerCase().includes(query)
      );
      return {
        ...category,
        hooks: matchingHooks
      };
    }).filter(category => category.hooks.length > 0);
  }, [searchQuery]);

  // ────────────────────────────────────────────────────────
  // SECTION 3: Hook Analyzer (debounced 300ms, pure local)
  // ────────────────────────────────────────────────────────
  const [analyzerInput, setAnalyzerInput] = useState("");
  const [debouncedInput, setDebouncedInput] = useState("");
  const debouncetimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (debouncetimerRef.current) {
      clearTimeout(debouncetimerRef.current);
    }
    debouncetimerRef.current = setTimeout(() => {
      setDebouncedInput(analyzerInput);
    }, 300);

    return () => {
      if (debouncetimerRef.current) {
        clearTimeout(debouncetimerRef.current);
      }
    };
  }, [analyzerInput]);

  const analysisResult = useMemo<HookScoreResult>(() => {
    return scoreHook(debouncedInput);
  }, [debouncedInput]);

  // Framer Motion staggered variants for hooks
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <div className="h-full overflow-y-auto px-4 md:px-8 py-6 max-w-5xl mx-auto space-y-10 pb-20 bg-[var(--pa-bg-base)]">

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-[0.5px] border-[var(--pa-border)] pb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-normal tracking-tight font-heading italic text-[var(--pa-text-primary)] flex items-center gap-2.5">
            <Megaphone className="h-6 w-6 text-[var(--pa-accent)]" /> Hook Intelligence
          </h1>
          <p className="text-xs text-[var(--pa-text-secondary)] mt-1 font-light">
            Browse high-performing hook structures or analyze your own first line locally.
          </p>
        </div>

        {/* Future-proof Search bar */}
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--pa-text-secondary)]" />
          <input
            type="text"
            placeholder="Search hook formulas..."
            aria-label="Search hook formulas"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-4 rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-sunken)] text-xs text-[var(--pa-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] focus:border-[var(--pa-accent-border)] transition-all placeholder:text-[var(--pa-text-secondary)]/30"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-8">

        {/* Left Side: Accordion Hooks Library & Hook of the Day (Takes 2 columns) */}
        <div className="md:col-span-2 space-y-8">

          {/* SECTION 1: Hook of the Day */}
          <div className="relative rounded-[var(--pa-radius-lg)] border-[0.5px] border-[var(--pa-accent-border)] bg-[var(--pa-accent-subtle)] p-6 overflow-hidden shadow-[var(--pa-shadow-sm)]">
            <div className="absolute top-0 right-0 bg-[var(--pa-accent)] text-white text-[9px] uppercase font-mono tracking-wider px-3 py-1 rounded-bl-[var(--pa-radius-md)]">
              Hook of the Day
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2 rounded-[var(--pa-radius-md)] bg-[var(--pa-bg-overlay)] text-[var(--pa-accent)] shrink-0 mt-0.5">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="space-y-3 pr-8">
                <h3 className="text-[10px] font-mono tracking-widest uppercase text-[var(--pa-accent)]">Daily Inspiration Formula</h3>
                <p className="text-base font-semibold tracking-tight text-[var(--pa-text-primary)] leading-snug">
                  "{dailyHook.formula}"
                </p>
                <div className="bg-[var(--pa-bg-sunken)]/50 rounded-[var(--pa-radius-md)] p-3 border-[0.5px] border-[var(--pa-border)]">
                  <p className="text-[9px] font-mono tracking-wider text-[var(--pa-text-secondary)] uppercase mb-1">Example in Action</p>
                  <p className="text-xs text-[var(--pa-text-secondary)] italic leading-relaxed">
                    "{dailyHook.example}"
                  </p>
                </div>

                <Button
                  onClick={() => handleUseHook(dailyHook.formula, "Daily Inspiration", dailyHook.example)}
                  className="rounded-[var(--pa-radius-md)] bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white font-medium h-9 text-xs px-4 border-none cursor-pointer"
                >
                  Use this hook <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </Button>
              </div>
            </div>
          </div>

          {/* SECTION 2: Hook Library Accordion */}
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--pa-text-primary)]">Hook Library</h2>
              <p className="text-xs text-[var(--pa-text-secondary)]">Select a category below to browse ready-to-use structural formulas.</p>
            </div>

            <div className="space-y-3">
              {filteredCategories.map((category) => {
                const isOpen = expandedCategory === category.title;
                return (
                  <div
                    key={category.title}
                    className="border-[0.5px] border-[var(--pa-border)] rounded-[var(--pa-radius-md)] overflow-hidden bg-[var(--pa-bg-raised)] shadow-[var(--pa-shadow-sm)] transition-all duration-200"
                  >
                    {/* Collapsible Header */}
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleCategory(category.title)}
                      className="w-full flex items-center justify-between p-4 text-left hover:bg-[var(--pa-bg-overlay)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--pa-accent)] cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="text-lg shrink-0">{category.icon}</span>
                        <div>
                          <span className="font-medium text-sm text-[var(--pa-text-primary)]">{category.title}</span>
                          <span className="text-xs text-[var(--pa-text-tertiary)] ml-2">({category.hooks.length} templates)</span>
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-[var(--pa-text-secondary)]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[var(--pa-text-secondary)]" />
                      )}
                    </button>

                    {/* Accordion Content */}
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: "easeOut" }}
                        >
                          <div className="px-4 pb-4 border-t-[0.5px] border-[var(--pa-border)] pt-3 bg-[var(--pa-bg-sunken)]/20">
                            <motion.div
                              variants={containerVariants}
                              initial="hidden"
                              animate="show"
                              className="space-y-3"
                            >
                              {category.hooks.map((hook, idx) => (
                                <motion.div
                                  key={idx}
                                  variants={itemVariants}
                                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] hover:border-[var(--pa-accent-border)] bg-[var(--pa-bg-sunken)] hover:bg-[var(--pa-accent-subtle)] transition-all"
                                >
                                  <div className="space-y-1.5 max-w-[80%]">
                                    <p className="font-medium text-sm text-[var(--pa-text-primary)]">
                                      {hook.formula}
                                    </p>
                                    <p className="text-xs text-[var(--pa-text-secondary)] italic leading-relaxed">
                                      {hook.example}
                                    </p>
                                  </div>

                                  <Button
                                    onClick={() => handleUseHook(hook.formula, category.title, hook.example)}
                                    className="rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border-strong)] bg-transparent text-[var(--pa-text-secondary)] hover:border-[var(--pa-accent)] hover:bg-[var(--pa-accent-subtle)] hover:text-[var(--pa-accent)] h-8 text-[11px] font-medium shrink-0 self-start sm:self-center cursor-pointer"
                                  >
                                    Try this
                                  </Button>
                                </motion.div>
                              ))}
                            </motion.div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Right Side: Hook Analyzer (Takes 1 column) */}
        <div>
          <div className="sticky top-6 rounded-[var(--pa-radius-lg)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)] p-6 shadow-[var(--pa-shadow-sm)] space-y-6">
            <div>
              <h3 className="text-base font-semibold text-[var(--pa-text-primary)] flex items-center gap-2">
                Hook Analyzer
              </h3>
              <p className="text-xs text-[var(--pa-text-secondary)] mt-0.5">
                Analyze your opening sentence instantly without any network delays.
              </p>
            </div>

            {/* Input field */}
            <div className="space-y-2">
              <Textarea
                placeholder="Paste your first line here..."
                aria-label="Opening line for hook analyzer"
                value={analyzerInput}
                onChange={(e) => setAnalyzerInput(e.target.value)}
                className="min-h-[110px] text-xs resize-none p-3.5 rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-sunken)] text-[var(--pa-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] focus:border-[var(--pa-accent-border)] transition-all leading-relaxed placeholder:text-[var(--pa-text-secondary)]/30"
              />
              <p className="text-[10px] text-[var(--pa-text-tertiary)] text-right">
                {analyzerInput.trim().split(/\s+/).filter(Boolean).length} words
              </p>
            </div>

            {/* Analysis Result */}
            {analyzerInput.trim() ? (
              <div className="space-y-5 pt-1 border-t-[0.5px] border-[var(--pa-border)] animate-in fade-in duration-200">

                {/* Score Indicator */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--pa-text-secondary)]">Hook Strength:</span>
                  <div className="flex items-center gap-2">
                    {/* Clean circular ring display */}
                    <div className="relative h-12 w-12 flex items-center justify-center text-[var(--pa-text-primary)]">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-[var(--pa-border)]"
                          strokeWidth="2.5"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path
                          className={
                            analysisResult.score >= 23
                              ? "text-emerald-500"
                              : analysisResult.score >= 15
                                ? "text-amber-500"
                                : "text-rose-500"
                          }
                          strokeDasharray={`${(analysisResult.score / 30) * 100}, 100`}
                          strokeWidth="3"
                          strokeLinecap="round"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                      </svg>
                      <span className="absolute text-xs font-bold">{analysisResult.score}</span>
                    </div>
                    <span className="text-[10px] text-[var(--pa-text-tertiary)]">/30</span>
                  </div>
                </div>

                {/* Micro-feedback Chips with Semantic consistency */}
                <div className="space-y-2">
                  <p className="text-[9px] font-mono tracking-wider text-[var(--pa-text-tertiary)] uppercase">Live Feedback</p>
                  <div className="flex flex-wrap gap-1.5">
                    {/* Strengths */}
                    {analysisResult.strengths.map((str, idx) => {
                      const isExcellent = str.startsWith("🔥");
                      return (
                        <span
                          key={`s-${idx}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[var(--pa-radius-sm)] text-[10px] font-medium border-[0.5px] ${isExcellent
                              ? "bg-amber-500/5 text-amber-500 border-amber-500/20"
                              : "bg-[var(--pa-success)]/5 text-emerald-500 border-[var(--pa-success)]/20"
                            }`}
                        >
                          {str}
                        </span>
                      );
                    })}

                    {/* Weaknesses */}
                    {analysisResult.weaknesses.map((weak, idx) => (
                      <span
                        key={`w-${idx}`}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[var(--pa-radius-sm)] text-[10px] font-medium bg-[var(--pa-error)]/5 text-rose-400 border-[0.5px] border-[var(--pa-error)]/20"
                      >
                        {weak}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Dynamic Improvement Tip */}
                <div className="rounded-[var(--pa-radius-md)] bg-[var(--pa-bg-sunken)] p-3.5 border-[0.5px] border-[var(--pa-border)] space-y-1">
                  <p className="text-[9px] font-mono tracking-wider text-[var(--pa-text-primary)] uppercase flex items-center gap-1">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" /> Optimize your hook
                  </p>
                  <p className="text-[11px] text-[var(--pa-text-secondary)] leading-relaxed font-medium">
                    {analysisResult.suggestion}
                  </p>
                </div>

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center bg-[var(--pa-bg-sunken)] border-[0.5px] border-dashed border-[var(--pa-border-strong)] rounded-[var(--pa-radius-md)]">
                <Megaphone className="h-7 w-7 text-[var(--pa-text-tertiary)] mb-2" />
                <p className="text-[11px] text-[var(--pa-text-secondary)] font-medium max-w-[180px]">
                  Write or paste your first sentence above to run the local analysis engine.
                </p>
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
