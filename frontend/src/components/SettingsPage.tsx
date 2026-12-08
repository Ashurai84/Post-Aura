import { useState, useEffect, useRef } from "react";
import { Button } from "./ui/button";
import { Trash2, Wand2, Sparkles, MessageCircle, FileText, Loader2, Check, User, Mail, Shield } from "lucide-react";
import { ConnectLinkedInButton } from "./ConnectLinkedInButton";
import { auth, logOut } from "../firebase";
import { getApiBase } from "../lib/api";

const VIBE_TAGS = [
  { id: "high-energy", label: "🔥 High Energy", desc: "Enthusiastic and hyped" },
  { id: "academic", label: "🎓 Academic", desc: "Data-driven and formal" },
  { id: "storyteller", label: "📖 Storyteller", desc: "Narrative focused" },
  { id: "tech-geek", label: "💻 Tech Geek", desc: "Deep technical details" },
  { id: "funny", label: "😂 Funny/Relatable", desc: "Humorous and raw" },
  { id: "direct", label: "⚡ Direct", desc: "No fluff, straight to the point" },
];

export function SettingsPage({ user }: { user: any }) {
  const [activeTab, setActiveTab] = useState<"ai" | "account">("ai");
  const [whoAmI, setWhoAmI] = useState("");
  const [selectedVibes, setSelectedVibes] = useState<string[]>([]);
  const [emojiLevel, setEmojiLevel] = useState(1); // 0 = none, 1 = few, 2 = some, 3 = lots
  const [signature, setSignature] = useState("");

  // Hidden/Optional settings fields to preserve in Firestore
  const [audienceType, setAudienceType] = useState("");
  const [writingStyle, setWritingStyle] = useState("");
  const [customInstructions, setCustomInstructions] = useState("");

  // UI operational states
  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<"idle" | "changed" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  // Operational refs for debounced autosaving
  const hasLoaded = useRef(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    let isMounted = true;
    hasLoaded.current = false; // Reset on user change

    async function fetchSettings() {
      try {
        setIsLoading(true);
        const currentUser = auth.currentUser;
        if (!currentUser) return;

        const token = await currentUser.getIdToken();
        const response = await fetch(`${getApiBase()}/api/user/settings`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Failed to load settings");
        }

        const data = await response.json();
        if (data.success && data.settings && isMounted) {
          const s = data.settings;
          setWhoAmI(s.whoAreYou || "");
          setSelectedVibes(s.vibeMix || []);
          setEmojiLevel(s.emojiStyle !== undefined ? s.emojiStyle : 1);
          setSignature(s.defaultSignoff || "");
          setAudienceType(s.audienceType || "");
          setWritingStyle(s.writingStyle || "");
          setCustomInstructions(s.customInstructions || "");
        }
      } catch (error: any) {
        console.error("Error fetching settings:", error);
      } finally {
        if (isMounted) {
          setIsLoading(false);
          // Allow state transitions to settle, then enable autosaving
          setTimeout(() => {
            if (isMounted) {
              hasLoaded.current = true;
            }
          }, 200);
        }
      }
    }

    fetchSettings();

    return () => {
      isMounted = false;
    };
  }, [user]);

  const saveSettings = async () => {
    try {
      setSaveStatus("saving");
      setSaveError("");

      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error("No authenticated user");

      const token = await currentUser.getIdToken();
      const response = await fetch(`${getApiBase()}/api/user/settings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          whoAreYou: whoAmI,
          vibeMix: selectedVibes,
          emojiStyle: emojiLevel,
          defaultSignoff: signature,
          audienceType,
          writingStyle,
          customInstructions,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to save settings");
      }

      setSaveStatus("saved");

      // Return to idle after a 3s preview of "Saved!"
      const timer = setTimeout(() => {
        setSaveStatus(prev => prev === "saved" ? "idle" : prev);
      }, 3000);

      return timer;
    } catch (error: any) {
      console.error("Error saving settings:", error);
      setSaveError(error.message || "An error occurred while saving your settings.");
      setSaveStatus("error");
    }
  };

  const handleSaveSettings = async () => {
    // Clear any pending debounced save
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    await saveSettings();
  };

  // Debounced Autosave effect watcher
  useEffect(() => {
    if (!hasLoaded.current) return;

    setSaveStatus("changed");

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      saveSettings();
      debounceTimerRef.current = null;
    }, 2000);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [whoAmI, selectedVibes, emojiLevel, signature, audienceType, writingStyle, customInstructions]);

  const toggleVibe = (id: string) => {
    setSelectedVibes(prev =>
      prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]
    );
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      "Are you absolutely sure you want to delete your account? This will permanently remove all your posts, analytics, and settings. This action cannot be undone."
    );

    if (!confirmed) return;

    try {
      setIsDeleting(true);
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error("No user logged in");

      const token = await currentUser.getIdToken();
      const response = await fetch(`${getApiBase()}/api/user/delete-account`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to delete account");
      }

      alert("Your account has been successfully deleted.");
      await logOut();
      window.location.href = "/";
    } catch (error: any) {
      console.error("Deletion error:", error);
      alert(error.message || "An error occurred while deleting your account.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-[var(--pa-bg-base)] h-full">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-[var(--pa-accent)] mx-auto" />
          <p className="text-[var(--pa-text-secondary)] text-sm font-medium animate-pulse">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-[var(--pa-bg-base)] h-full">
      <div className="max-w-4xl mx-auto space-y-8 pb-12">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-heading italic text-[var(--pa-text-primary)]">Settings</h1>
            <p className="text-sm text-[var(--pa-text-secondary)] mt-1 font-light">Control your identity and account details.</p>
          </div>

          <div className="flex bg-[var(--pa-bg-sunken)] rounded-[var(--pa-radius-md)] p-1 border border-[var(--pa-border)] shrink-0 self-start sm:self-auto">
            <button
              onClick={() => setActiveTab("ai")}
              className={`px-3 md:px-4 py-2 rounded-[var(--pa-radius-sm)] text-xs md:text-sm font-semibold transition-all cursor-pointer border-none bg-transparent ${activeTab === 'ai' ? 'bg-[var(--pa-bg-raised)] text-[var(--pa-accent)] border-[0.5px] border-[var(--pa-border-strong)] shadow-[var(--pa-shadow-sm)]' : 'text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)]'}`}
            >
              <Wand2 className="w-4 h-4 inline-block mr-2" />
              AI Identity
            </button>
            <button
              onClick={() => setActiveTab("account")}
              className={`px-3 md:px-4 py-2 rounded-[var(--pa-radius-sm)] text-xs md:text-sm font-semibold transition-all cursor-pointer border-none bg-transparent ${activeTab === 'account' ? 'bg-[var(--pa-bg-raised)] text-[var(--pa-accent)] border-[0.5px] border-[var(--pa-border-strong)] shadow-[var(--pa-shadow-sm)]' : 'text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)]'}`}
            >
              <User className="w-4 h-4 inline-block mr-2" />
              Account
            </button>
          </div>
        </div>

        {activeTab === "ai" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Identity Box */}
            <div className="bg-[var(--pa-bg-raised)] rounded-[var(--pa-radius-lg)] p-6 md:p-8 border-[0.5px] border-[var(--pa-border)] shadow-[var(--pa-shadow-sm)]">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-10 w-10 rounded-full bg-[var(--pa-bg-overlay)] text-[var(--pa-accent)] flex items-center justify-center shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg md:text-xl font-bold text-[var(--pa-text-primary)]">Who are you?</h2>
                  <p className="text-xs md:text-sm text-[var(--pa-text-secondary)] font-light">The AI uses this to find trending topics specifically for you.</p>
                </div>
              </div>
              <textarea
                value={whoAmI}
                onChange={e => setWhoAmI(e.target.value)}
                className="w-full min-h-[100px] resize-none p-4 md:p-5 rounded-[var(--pa-radius-md)] bg-[var(--pa-bg-sunken)] border-[0.5px] border-[var(--pa-border)] focus-visible:border-[var(--pa-accent-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 transition-all duration-150"
                placeholder="e.g. A self-taught developer looking for my first startup job..."
              />
            </div>

            {/* Vibe Mixing Board */}
            <div className="bg-[var(--pa-bg-raised)] rounded-[var(--pa-radius-lg)] p-6 md:p-8 border-[0.5px] border-[var(--pa-border)] shadow-[var(--pa-shadow-sm)]">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-10 w-10 rounded-full bg-[var(--pa-bg-overlay)] text-[var(--pa-accent)] flex items-center justify-center shrink-0">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg md:text-xl font-bold text-[var(--pa-text-primary)]">The Vibe Mixing Board</h2>
                  <p className="text-xs md:text-sm text-[var(--pa-text-secondary)] font-light">Select the styles that match your personality. Mix and match!</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {VIBE_TAGS.map(tag => {
                  const isSelected = selectedVibes.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      onClick={() => toggleVibe(tag.id)}
                      className={`text-left p-4 rounded-[var(--pa-radius-md)] border-[0.5px] transition-all cursor-pointer bg-transparent ${isSelected
                          ? "border-[var(--pa-accent-border)] bg-[var(--pa-accent-subtle)]"
                          : "border-[var(--pa-border)] hover:border-[var(--pa-accent-border)]/50 hover:bg-[var(--pa-bg-overlay)]"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-[var(--pa-text-primary)]">{tag.label}</span>
                        {isSelected && <Check className="h-4 w-4 text-[var(--pa-accent)]" />}
                      </div>
                      <p className="text-xs text-[var(--pa-text-secondary)] font-light">{tag.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mechanics & Signature */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[var(--pa-bg-raised)] rounded-[var(--pa-radius-lg)] p-6 md:p-8 border-[0.5px] border-[var(--pa-border)] shadow-[var(--pa-shadow-sm)]">
                <div className="flex items-center gap-3 mb-6">
                  <div className="h-10 w-10 rounded-full bg-[var(--pa-bg-overlay)] text-[var(--pa-accent)] flex items-center justify-center shrink-0">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base md:text-lg font-bold text-[var(--pa-text-primary)]">Emoji Volume</h2>
                    <p className="text-xs md:text-sm text-[var(--pa-text-secondary)] font-light">How many emojis per post?</p>
                  </div>
                </div>

                <div className="flex justify-between items-center px-2 mb-2 text-xs font-semibold text-[var(--pa-text-secondary)]">
                  <span>None</span>
                  <span>Sprinkled</span>
                  <span>Crazy 🚀🔥</span>
                </div>
                <input
                  type="range"
                  min="0" max="2"
                  value={emojiLevel}
                  onChange={e => setEmojiLevel(parseInt(e.target.value))}
                  className="w-full accent-[var(--pa-accent)]"
                />
              </div>

              <div className="bg-[var(--pa-bg-raised)] rounded-[var(--pa-radius-lg)] p-6 md:p-8 border-[0.5px] border-[var(--pa-border)] shadow-[var(--pa-shadow-sm)]">
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-10 w-10 rounded-full bg-[var(--pa-bg-overlay)] text-[var(--pa-accent)] flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base md:text-lg font-bold text-[var(--pa-text-primary)]">Default Sign-off</h2>
                    <p className="text-xs md:text-sm text-[var(--pa-text-secondary)] font-light">Automatically added to your posts.</p>
                  </div>
                </div>
                <textarea
                  value={signature}
                  onChange={e => setSignature(e.target.value)}
                  className="w-full min-h-[80px] resize-none p-4 rounded-[var(--pa-radius-md)] bg-[var(--pa-bg-sunken)] border-[0.5px] border-[var(--pa-border)] focus-visible:border-[var(--pa-accent-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] text-xs md:text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 transition-all duration-150"
                  placeholder="e.g. Follow me for more tips!"
                />
              </div>
            </div>

            {/* Advanced AI Writing Profile */}
            <div className="bg-[var(--pa-bg-raised)] rounded-[var(--pa-radius-lg)] p-6 md:p-8 border-[0.5px] border-[var(--pa-border)] shadow-[var(--pa-shadow-sm)] space-y-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[var(--pa-bg-overlay)] text-[var(--pa-accent)] flex items-center justify-center shrink-0">
                  <Wand2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg md:text-xl font-bold text-[var(--pa-text-primary)]">Advanced AI Writing Profile</h2>
                  <p className="text-xs md:text-sm text-[var(--pa-text-secondary)] font-light">Define your target persona and custom styling rules to make the AI sound exactly like you.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2">
                  <label className="block font-mono text-[9px] tracking-wider text-[var(--pa-text-secondary)] uppercase mb-2">
                    Target Audience
                  </label>
                  <p className="text-xs text-[var(--pa-text-tertiary)]">Who is your absolute target reader on LinkedIn?</p>
                  <input
                    type="text"
                    value={audienceType}
                    onChange={e => setAudienceType(e.target.value)}
                    className="w-full p-4 rounded-[var(--pa-radius-md)] bg-[var(--pa-bg-sunken)] border-[0.5px] border-[var(--pa-border)] focus-visible:border-[var(--pa-accent-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 transition-all duration-150"
                    placeholder="e.g. Early-stage founders, B2B SaaS marketers"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block font-mono text-[9px] tracking-wider text-[var(--pa-text-secondary)] uppercase mb-2">
                    Writing Style
                  </label>
                  <p className="text-xs text-[var(--pa-text-tertiary)]">Describe your unique tone of voice (e.g. bold storytelling)</p>
                  <input
                    type="text"
                    value={writingStyle}
                    onChange={e => setWritingStyle(e.target.value)}
                    className="w-full p-4 rounded-[var(--pa-radius-md)] bg-[var(--pa-bg-sunken)] border-[0.5px] border-[var(--pa-border)] focus-visible:border-[var(--pa-accent-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 transition-all duration-150"
                    placeholder="e.g. Bold storytelling, direct, no jargon"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="block font-mono text-[9px] tracking-wider text-[var(--pa-text-secondary)] uppercase mb-2">
                  Custom AI Instructions & Style Constraints
                </label>
                <p className="text-xs text-[var(--pa-text-tertiary)]">Add specific rules for formatting, forbidden words, or structures (negative prompting).</p>
                <textarea
                  value={customInstructions}
                  onChange={e => setCustomInstructions(e.target.value)}
                  className="w-full min-h-[120px] resize-none p-5 rounded-[var(--pa-radius-md)] bg-[var(--pa-bg-sunken)] border-[0.5px] border-[var(--pa-border)] focus-visible:border-[var(--pa-accent-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 transition-all duration-150"
                  placeholder="e.g. Never use corporate buzzwords like 'synergy' or 'delve'. Format bullet lists with clean hyphens, and never end with generic CTAs."
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-4 pt-4">
              {saveStatus === "changed" && (
                <span className="text-amber-500 flex items-center gap-1.5 text-sm font-medium animate-pulse">
                  <span className="h-2 w-2 rounded-full bg-amber-500 animate-none"></span>
                  Unsaved changes...
                </span>
              )}
              {saveStatus === "saving" && (
                <span className="text-[#d4522a] flex items-center gap-1.5 text-sm font-medium">
                  <Loader2 className="w-4 h-4 animate-spin text-[#d4522a]" />
                  Saving...
                </span>
              )}
              {saveStatus === "saved" && (
                <span className="text-emerald-600 flex items-center gap-1.5 text-sm font-semibold animate-in fade-in zoom-in-95 duration-200">
                  <Check className="w-4 h-4 animate-none" />
                  Saved!
                </span>
              )}
              {saveStatus === "error" && (
                <span className="text-red-500 text-sm font-medium">
                  {saveError || "Failed to save settings"}
                </span>
              )}

              <Button
                onClick={handleSaveSettings}
                disabled={saveStatus === "saving"}
                className="bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white px-8 h-12 rounded-[var(--pa-radius-md)] font-semibold shadow-[var(--pa-shadow-sm)] flex items-center gap-2 transition-all duration-150 border-none cursor-pointer"
              >
                {saveStatus === "saving" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : saveStatus === "saved" ? (
                  <>
                    <Check className="w-4 h-4 animate-none" />
                    Saved!
                  </>
                ) : (
                  "Save AI Settings"
                )}
              </Button>
            </div>
          </div>
        )}

        {activeTab === "account" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-2xl mx-auto">
            <div className="bg-[var(--pa-bg-raised)] rounded-[var(--pa-radius-lg)] p-6 md:p-8 border-[0.5px] border-[var(--pa-border)] shadow-[var(--pa-shadow-sm)] space-y-8">
              <div>
                <h2 className="text-lg md:text-xl font-bold mb-4 text-[var(--pa-text-primary)] font-heading italic">Account Details</h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 md:p-4 rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-overlay)] gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Mail className="h-5 w-5 text-[var(--pa-text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--pa-text-primary)]">Email Address</p>
                        <p className="text-xs text-[var(--pa-text-secondary)] truncate">{user?.email || "Not provided"}</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" className="rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border-strong)] bg-transparent text-[var(--pa-text-secondary)] hover:bg-[var(--pa-bg-overlay)] shrink-0 cursor-pointer">Update</Button>
                  </div>

                  <div className="flex items-center justify-between p-3 md:p-4 rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-overlay)] gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Shield className="h-5 w-5 text-[var(--pa-text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--pa-text-primary)]">Password</p>
                        <p className="text-xs text-[var(--pa-text-secondary)]">Managed by Google</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" className="rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border-strong)] bg-transparent text-[var(--pa-text-secondary)] hover:bg-[var(--pa-bg-overlay)] shrink-0 cursor-pointer" disabled>Secured</Button>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t-[0.5px] border-[var(--pa-border)]">
                <h2 className="text-lg md:text-xl font-bold mb-4 text-[var(--pa-text-primary)] font-heading italic">Integrations</h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 md:p-4 rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-overlay)] gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 bg-[#0077b5]/10 rounded-full flex items-center justify-center text-[#0077b5] shrink-0">
                        <svg className="w-5 h-5" aria-hidden="true" fill="currentColor" viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" /></svg>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--pa-text-primary)]">LinkedIn Profile</p>
                        <p className="text-xs text-[var(--pa-text-secondary)]">Connect to post automatically</p>
                      </div>
                    </div>
                    <ConnectLinkedInButton />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t-[0.5px] border-[var(--pa-border)]">
                <h2 className="text-lg md:text-xl font-bold mb-4 text-[var(--pa-error)] font-heading italic">Danger Zone</h2>
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-[var(--pa-radius-md)] border-[0.5px] border-[rgba(163,45,45,0.2)] bg-[rgba(163,45,45,0.04)] gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[var(--pa-error)]">Delete Account</p>
                      <p className="text-xs text-[var(--pa-text-secondary)]">Permanently remove all your posts and data.</p>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      className="rounded-[var(--pa-radius-md)] w-full sm:w-auto cursor-pointer"
                      onClick={handleDeleteAccount}
                      disabled={isDeleting}
                    >
                      {isDeleting ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4 mr-2" />
                      )}
                      {isDeleting ? "Deleting..." : "Delete Account"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
