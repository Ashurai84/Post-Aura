import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, X, Check, Loader2 } from "lucide-react";
import { auth } from "../firebase";
import { getApiBase } from "../lib/api";

interface GettingStartedWidgetProps {
  hasGeneratedPost: boolean;
  onNavigate: (tab: string) => void;
}

export function GettingStartedWidget({ hasGeneratedPost, onNavigate }: GettingStartedWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    dialogRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);
  const [checklist, setChecklist] = useState({
    linkedin: localStorage.getItem("linkedin_is_connected") === "true",
    post: hasGeneratedPost,
    ideas: localStorage.getItem("ideas_generated") === "true",
    metrics: localStorage.getItem("metrics_analyzed") === "true",
    engagement: localStorage.getItem("engagement_created") === "true",
  });

  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
    setChecklist(prev => ({
      ...prev,
      post: hasGeneratedPost,
      linkedin: localStorage.getItem("linkedin_is_connected") === "true",
      ideas: localStorage.getItem("ideas_generated") === "true",
      metrics: localStorage.getItem("metrics_analyzed") === "true",
      engagement: localStorage.getItem("engagement_created") === "true",
    }));
  }, [hasGeneratedPost, isOpen]);

  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener("open-getting-started", handleOpen);
    return () => window.removeEventListener("open-getting-started", handleOpen);
  }, []);

  const handleConnectLinkedIn = async () => {
    try {
      setIsConnecting(true);
      const user = auth.currentUser;
      if (!user) throw new Error("Not logged in");
      const token = await user.getIdToken();
      const response = await fetch(`${getApiBase()}/api/linkedin/auth-url`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error("Failed to get LinkedIn auth URL");
      const data = await response.json();
      sessionStorage.setItem("linkedin_oauth_state", data.state);
      window.location.href = data.url;
    } catch (err) {
      console.error(err);
      setIsConnecting(false);
      onNavigate("settings");
      setIsOpen(false);
    }
  };

  const items = [
    {
      id: "linkedin",
      label: "Connect your LinkedIn",
      note: "Import your metrics and publish directly.",
      action: handleConnectLinkedIn
    },
    {
      id: "post",
      label: "Generate a post",
      tab: "editor"
    },
    {
      id: "ideas",
      label: "Generate ideas",
      tab: "editor"
    },
    {
      id: "metrics",
      label: "Analyze your metrics",
      tab: "myposts"
    },
    {
      id: "engagement",
      label: "Create an engagement list",
      tab: "myposts"
    },
  ];

  const completedCount = Object.values(checklist).filter(Boolean).length;
  const totalCount = items.length;
  const progressPercent = (completedCount / totalCount) * 100;

  const handleItemClick = (item: any) => {
    if (item.action) {
      item.action();
    }
    if (item.tab) {
      onNavigate(item.tab);
      setIsOpen(false);
    }
  };

  const firstIncompleteIndex = items.findIndex(item => !checklist[item.id as keyof typeof checklist]);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="getting-started-title"
            tabIndex={-1}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="mb-4 w-80 sm:w-96 premium-panel rounded-3xl p-6 shadow-2xl origin-bottom-right outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)]"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="space-y-1">
                <p id="getting-started-title" className="text-xl font-semibold tracking-tight">Getting started</p>
                <p className="text-xs text-muted-foreground">Complete your setup checklist</p>
              </div>
              <button
                type="button"
                aria-label="Close setup checklist"
                onClick={() => {
                  setIsOpen(false);
                  triggerRef.current?.focus();
                }}
                className="h-8 w-8 rounded-full bg-muted/50 hover:bg-muted flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-primary">Progress</p>
              <p className="text-xs font-bold text-primary">{Math.round(progressPercent)}%</p>
            </div>
            <div className="h-2 w-full rounded-full bg-muted mb-5 overflow-hidden">
              <div className="h-full rounded-full premium-cta transition-all duration-500" style={{ width: `${progressPercent}%` }} />
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {items.map((item, idx) => {
                const complete = checklist[item.id as keyof typeof checklist];
                const current = idx === firstIncompleteIndex;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    disabled={isConnecting && item.id === "linkedin"}
                    className={`w-full text-left rounded-xl px-3 py-2.5 border flex items-start justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] ${current ? "bg-primary/5 border-primary/25 hover:bg-primary/10" : "bg-card border-border hover:bg-muted/50"} ${(isConnecting && item.id === "linkedin") ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className={`mt-0.5 shrink-0 h-5 w-5 rounded-full border-2 flex items-center justify-center ${complete ? "border-primary bg-primary/15" : "border-muted-foreground/35"}`}>
                        {complete && <Check className="h-3 w-3 text-primary" />}
                      </span>
                      <div>
                        <p className={`text-sm font-medium ${complete ? "text-muted-foreground line-through decoration-muted-foreground/30" : ""}`}>{item.label}</p>
                        {item.note && !complete && <p className="text-[10px] leading-tight text-muted-foreground mt-0.5">{item.note}</p>}
                      </div>
                    </div>
                    {isConnecting && item.id === "linkedin" ? (
                      <Loader2 className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5 animate-spin" />
                    ) : (
                      <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        ref={triggerRef}
        type="button"
        aria-label={`Toggle setup checklist (${Math.round(progressPercent)}% complete)`}
        aria-expanded={isOpen}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className="h-14 w-14 rounded-full premium-cta shadow-xl flex items-center justify-center text-white relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--pa-bg-base)]"
      >
        <span className="font-bold text-sm">{Math.round(progressPercent)}%</span>
        {progressPercent < 100 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 border-2 border-white"></span>
          </span>
        )}
      </motion.button>
    </div>
  );
}
