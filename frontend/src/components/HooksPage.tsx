import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Megaphone, 
  Flame, 
  BookOpen, 
  BarChart3, 
  HelpCircle, 
  Briefcase, 
  Sparkles, 
  ChevronDown, 
  ChevronUp, 
  Search, 
  CheckCircle2, 
  AlertTriangle,
  Lightbulb,
  ArrowRight
} from "lucide-react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { 
  HOOK_CATEGORIES, 
  HOOK_OF_THE_DAY_FORMULAS,
  HookFormula 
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
    <div className="h-full overflow-y-auto px-4 md:px-8 py-6 max-w-5xl mx-auto space-y-10 pb-20">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-indigo-950 dark:text-white flex items-center gap-2.5">
            <Megaphone className="h-6 w-6 text-[#d4522a]" /> Hook Intelligence
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse high-performing hook structures or analyze your own first line locally.
          </p>
        </div>

        {/* Future-proof Search bar */}
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search hook formulas..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-4 rounded-xl border border-border/50 bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        
        {/* Left Side: Accordion Hooks Library & Hook of the Day (Takes 2 columns) */}
        <div className="md:col-span-2 space-y-8">
          
          {/* SECTION 1: Hook of the Day */}
          <div className="relative rounded-3xl border-2 border-[#d4522a]/40 bg-[#d4522a]/5 p-6 overflow-hidden shadow-sm">
            <div className="absolute top-0 right-0 bg-[#d4522a] text-white text-[10px] uppercase font-bold tracking-widest px-3 py-1 rounded-bl-2xl">
              Hook of the Day
            </div>
            
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-[#d4522a]/10 text-[#d4522a] shrink-0 mt-0.5">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="space-y-3 pr-8">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[#d4522a]">Daily Inspiration Formula</h3>
                <p className="text-lg font-bold tracking-tight text-foreground leading-snug">
                  "{dailyHook.formula}"
                </p>
                <div className="bg-background/45 backdrop-blur-xs rounded-xl p-3 border border-border/40">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Example in Action</p>
                  <p className="text-xs text-muted-foreground italic leading-relaxed">
                    "{dailyHook.example}"
                  </p>
                </div>
                
                <Button 
                  onClick={() => handleUseHook(dailyHook.formula, "Daily Inspiration", dailyHook.example)}
                  className="rounded-full bg-[#d4522a] hover:bg-[#a84121] text-white shadow-xs font-medium h-9 text-xs"
                >
                  Use this hook <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </Button>
              </div>
            </div>
          </div>

          {/* SECTION 2: Hook Library Accordion */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-indigo-950 dark:text-white">Hook Library</h2>
              <p className="text-xs text-muted-foreground">Select a category below to browse ready-to-use structural formulas.</p>
            </div>

            <div className="space-y-3">
              {filteredCategories.map((category) => {
                const isOpen = expandedCategory === category.title;
                return (
                  <div 
                    key={category.title}
                    className="border border-border/50 rounded-2xl overflow-hidden bg-background shadow-xs transition-all duration-200"
                  >
                    {/* Collapsible Header */}
                    <button
                      onClick={() => toggleCategory(category.title)}
                      className="w-full flex items-center justify-between p-4 text-left hover:bg-muted/10 transition-colors focus:outline-none"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="text-lg shrink-0">{category.icon}</span>
                        <div>
                          <span className="font-semibold text-sm text-indigo-950 dark:text-white">{category.title}</span>
                          <span className="text-xs text-muted-foreground ml-2">({category.hooks.length} templates)</span>
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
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
                          <div className="px-4 pb-4 border-t border-border/30 pt-3">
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
                                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/40 hover:border-[#d4522a]/40 bg-muted/5 hover:bg-[#d4522a]/[0.01] transition-all"
                                >
                                  <div className="space-y-1.5 max-w-[80%]">
                                    <p className="font-semibold text-sm text-indigo-950 dark:text-white">
                                      {hook.formula}
                                    </p>
                                    <p className="text-xs text-muted-foreground italic leading-relaxed">
                                      {hook.example}
                                    </p>
                                  </div>
                                  
                                  <Button
                                    onClick={() => handleUseHook(hook.formula, category.title, hook.example)}
                                    variant="outline"
                                    size="sm"
                                    className="rounded-full border-border/60 hover:border-[#d4522a] hover:bg-[#d4522a]/5 hover:text-[#d4522a] h-8 text-[11px] font-medium shrink-0 self-start sm:self-center"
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
          <div className="sticky top-6 rounded-3xl border border-border/60 bg-background p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-bold text-indigo-950 dark:text-white flex items-center gap-2">
                ⚡ Hook Analyzer
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Analyze your opening sentence instantly without any network delays.
              </p>
            </div>

            {/* Input field */}
            <div className="space-y-2">
              <Textarea
                placeholder="Paste your first line here..."
                value={analyzerInput}
                onChange={(e) => setAnalyzerInput(e.target.value)}
                className="min-h-[110px] text-xs resize-none p-3.5 rounded-xl border border-border/50 bg-background/50 focus:ring-primary/20 transition-all leading-relaxed"
              />
              <p className="text-[10px] text-muted-foreground text-right">
                {analyzerInput.trim().split(/\s+/).filter(Boolean).length} words
              </p>
            </div>

            {/* Analysis Result */}
            {analyzerInput.trim() ? (
              <div className="space-y-5 pt-1 border-t border-border/40 animate-in fade-in duration-200">
                
                {/* Score Indicator */}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground">Hook Strength:</span>
                  <div className="flex items-center gap-2">
                    {/* Clean circular ring display */}
                    <div className="relative h-12 w-12 flex items-center justify-center">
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
                    <span className="text-[10px] text-muted-foreground">/30</span>
                  </div>
                </div>

                {/* Micro-feedback Chips with Semantic consistency */}
                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Live Feedback</p>
                  <div className="flex flex-wrap gap-1.5">
                    {/* Strengths */}
                    {analysisResult.strengths.map((str, idx) => {
                      // Parse the icon if we need or rely on scored string (which has ✓ or 🔥 already built in)
                      const isExcellent = str.startsWith("🔥");
                      return (
                        <span 
                          key={`s-${idx}`} 
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${
                            isExcellent 
                              ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25"
                              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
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
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25"
                      >
                        {weak}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Dynamic Improvement Tip */}
                <div className="rounded-xl bg-muted/40 p-3.5 border border-border/40 space-y-1">
                  <p className="text-[10px] font-bold text-indigo-950 dark:text-white uppercase tracking-wider flex items-center gap-1">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" /> Optimize your hook
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-relaxed font-medium">
                    {analysisResult.suggestion}
                  </p>
                </div>

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center bg-muted/20 border border-dashed border-border/50 rounded-2xl">
                <Megaphone className="h-7 w-7 text-muted-foreground/30 mb-2" />
                <p className="text-[11px] text-muted-foreground/75 font-medium max-w-[180px]">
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
