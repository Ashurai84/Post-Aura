import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import confetti from "canvas-confetti";
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  Flame,
  BookOpen,
  GraduationCap,
  Cpu,
  Compass,
  Smile,
  Briefcase,
  Loader2,
  ThumbsUp,
  MessageSquare,
  Share2,
  Send
} from "lucide-react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { synthesizePost } from "../lib/gemini";
import { cn } from "../lib/utils";

interface OnboardingPageProps {
  user: any;
  onComplete: () => void;
}

const TOPICS = [
  { id: "AI", label: "🤖 AI & Machine Learning" },
  { id: "Startups", label: "🚀 Startups & Ventures" },
  { id: "Coding", label: "💻 Software Engineering" },
  { id: "SaaS", label: "🔌 SaaS & Cloud Products" },
  { id: "Career", label: "💼 Professional Growth" },
  { id: "Design", label: "🎨 UI/UX & Design Systems" },
  { id: "Marketing", label: "📈 Growth & Marketing" },
  { id: "Productivity", label: "⚡ Peak Productivity" },
  { id: "Fitness", label: "🏋️‍♂️ Health & Fitness" },
  { id: "Finance", label: "💰 Fintech & Investing" },
  { id: "Creator Economy", label: "🎙️ Creator Economy" },
  { id: "Student Life", label: "🎓 Academic & Student Life" }
];

const WRITING_STYLES = [
  {
    id: "Storytelling",
    label: "📖 Storytelling",
    icon: BookOpen,
    desc: "Personal anecdotes with high emotional impact.",
    previewHook: "I remember sitting in my room 2 years ago, staring at a blank screen...",
    previewSample: "I had just launched my product, but nobody cared. No clicks, no signups. Then I realized the hard truth: people don't buy products. They buy stories. I stopped posting updates and shared my failures. Organic signups shot up by 300%."
  },
  {
    id: "Bold",
    label: "🔥 Bold & Contrarian",
    icon: Flame,
    desc: "High conviction, authoritative, and direct.",
    previewHook: "Most social media advice is total bullshit. Here is the actual truth:",
    previewSample: "Consistency is vastly overrated. Quality isn't. If you post 5 times a week with mediocre copy, you're not building a brand—you're generating noise. Focus on one high-value teardown. One epic insight beats ten threads."
  },
  {
    id: "Educational",
    label: "🎓 Educational",
    icon: GraduationCap,
    desc: "Clear value-first breakdowns and guides.",
    previewHook: "Here are 5 simple prompts that will save you 10+ hours a week:",
    previewSample: "Most people use LLMs completely wrong. They ask generic questions and get generic answers. Instead, feed the model your past writing style, define strict formatting constraints, and specify the target audience. Try this workflow today."
  },
  {
    id: "Technical",
    label: "💻 Technical & Builder",
    icon: Cpu,
    desc: "Data-backed reflections from the weeds.",
    previewHook: "We just refactored our entire background queue. 0 downtime. Exact stack:",
    previewSample: "Our Redis clusters were hitting 94% memory capacity. Instead of throwing raw hardware at it, we restructured our payload schemas, migrated heavy writes to async job batches, and throttled duplicate checks. The results speak for themselves."
  },
  {
    id: "Contrarian",
    label: "⚡ Disruptive",
    icon: Compass,
    desc: "Counter-intuitive takes that induce debate.",
    previewHook: "Why the 'dream job' you are looking for is a complete trap:",
    previewSample: "Everyone wants corporate stability and equity. In reality, it breeds complacency. The highest leverage career move is working for small, hyper-growth startups where you own entire systems. High risk, unmatched growth."
  },
  {
    id: "Casual",
    label: "🤙 Chill & Relatable",
    icon: Smile,
    desc: "Informal, conversational, and raw vibes.",
    previewHook: "just hit 10k followers. no big launch, no complex funnel, just vibes.",
    previewSample: "ngl, for a year i thought i had to sound like a gartner report. it was exhausting. then i started typing exactly how i talk to my friends. lowercase letters, short ideas, complete transparency. turns out people prefer humans over corporate bots."
  },
  {
    id: "Professional",
    label: "👔 Executive",
    icon: Briefcase,
    desc: "Polished, industry-ready, and authoritative.",
    previewHook: "Honored to share that our team has been recognized for innovation. A reflection:",
    previewSample: "True leadership isn't about steering the ship in calm seas. It's about providing absolute clarity when the weather gets rough. Extremely grateful to my outstanding team for their commitment to excellence. The future is bright."
  }
];

const GOALS = [
  { id: "Grow audience", label: "📈 Grow Audience & Reach" },
  { id: "Build authority", label: "🏆 Build Expert Authority" },
  { id: "Get clients", label: "💸 Attract Premium Clients" },
  { id: "Land opportunities", label: "🤝 Land Jobs & Boards" },
  { id: "Stay consistent", label: "📅 Stay Highly Consistent" },
  { id: "Build personal brand", label: "🎨 Build My Personal Brand" }
];

export function OnboardingPage({ user, onComplete }: OnboardingPageProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [selectedStyle, setSelectedStyle] = useState("Storytelling");
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);

  // Customization step
  const [emojiLevel, setEmojiLevel] = useState<"None" | "Minimal" | "Expressive">("Minimal");
  const [selectedEnergy, setSelectedEnergy] = useState<"Calm" | "Confident" | "Aggressive" | "Inspirational">("Confident");
  const [customSignoffActive, setCustomSignoffActive] = useState(false);
  const [customSignoffText, setCustomSignoffText] = useState("");

  // Preview step state
  const [previewContent, setPreviewContent] = useState("");
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  // DB Sync state
  const [isFinalizing, setIsFinalizing] = useState(false);

  const handleSkip = async () => {
    if (isFinalizing) return;
    setIsFinalizing(true);
    try {
      if (user?.uid) {
        await setDoc(doc(db, "users", user.uid), {
          onboardingCompleted: true,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      }
    } catch (e) {
      console.warn("Could not persist skip state:", e);
    } finally {
      setIsFinalizing(false);
      onComplete();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        void handleSkip();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [user?.uid]);

  // Auto-trigger confetti on final step
  useEffect(() => {
    if (currentStep === 7) {
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.5 },
        colors: ["#D4522A", "#ffffff", "#ffbe9e"]
      });

      const interval = setInterval(() => {
        confetti({
          particleCount: 50,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
          colors: ["#D4522A", "#ffffff"]
        });
        confetti({
          particleCount: 50,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
          colors: ["#D4522A", "#ffffff"]
        });
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [currentStep]);

  // Generate LinkedIn preview based on user options
  const generatePreview = async () => {
    setIsPreviewLoading(true);

    const primaryTopic = selectedTopics[0] || "Startups";
    const mappedTone = `${selectedStyle} style, ${selectedEnergy.toLowerCase()} tone, with ${emojiLevel.toLowerCase()} emoji usage`;
    const signoff = customSignoffActive && customSignoffText ? `\n\n${customSignoffText}` : "";

    // Set a race/timeout so that we guarantee under 2.5s premium feel even if API is slow
    let apiSucceeded = false;

    const apiCallPromise = (async () => {
      try {
        const result = await synthesizePost(
          `Write a high-quality short LinkedIn post about ${primaryTopic}`,
          "Share a key, highly tactical lesson from personal experience that founders or creators can immediately implement.",
          selectedGoals[0] || "audience",
          mappedTone,
          5
        );
        if (result && result.result) {
          apiSucceeded = true;
          // Format preview cleanly with signoff
          let content = result.result;
          if (signoff) {
            // Strip any pre-existing sign-offs generated by AI if necessary
            content = content.replace(/(Warm regards|Best regards|Talk soon|Cheers|Thanks),?\s*-[A-Za-z\s]+$/, "").trim();
            content = `${content}${signoff}`;
          }
          return content;
        }
      } catch (e) {
        console.warn("[Onboarding] Synthesis API skipped or failed: ", e);
      }
      return null;
    })();

    const fallbackPromise = new Promise<string>((resolve) => {
      setTimeout(() => {
        if (!apiSucceeded) {
          // Generate a stunning local fallback customized to their fields immediately
          const localPost = generateOptimisticFallback(primaryTopic, selectedStyle, selectedEnergy, emojiLevel, signoff);
          resolve(localPost);
        }
      }, 2500); // Wait up to 2.5s for AI, then fallback seamlessly
    });

    try {
      const finishedContent = await Promise.race([apiCallPromise, fallbackPromise]);
      if (finishedContent) {
        setPreviewContent(finishedContent);
      } else {
        // Double-check if API failed outright immediately
        const fallbackPost = generateOptimisticFallback(primaryTopic, selectedStyle, selectedEnergy, emojiLevel, signoff);
        setPreviewContent(fallbackPost);
      }
    } catch (e) {
      const fallbackPost = generateOptimisticFallback(primaryTopic, selectedStyle, selectedEnergy, emojiLevel, signoff);
      setPreviewContent(fallbackPost);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  // Generate gorgeous optimistic mock fallback posts
  const generateOptimisticFallback = (
    topic: string,
    style: string,
    energy: string,
    emoji: string,
    signoff: string
  ) => {
    const e = emoji === "None" ? "" : emoji === "Minimal" ? "💡 " : "🔥 💡 ✨ ";
    const check = emoji === "None" ? "•" : "✔";

    let text = "";
    if (style === "Storytelling") {
      text = `I spent 18 months building in absolute silence. 

I thought once we launched, the world would magically find us. 

Spoiler: They didn't. 0 signups on launch day. ${emoji !== "None" ? "📉" : ""}

That's when I learned the single biggest lesson in the creator economy: 
People don't care about your finished product. They care about your journey.

So I completely changed my approach:
${check} I shared our raw engineering bugs
${check} I posted screenshots of our conversion failures
${check} I spoke openly about our late-night server crashes

Suddenly, users felt like they were building it with us. Organic traction skyrocketed.

Don't launch in a vacuum. Build in public. Let people see the messy parts.`;
    } else if (style === "Bold") {
      text = `Ninety-nine percent of creators are completely wasting their time on LinkedIn.

They write long, generic posts trying to please everyone. 

The result? They please absolutely nobody. ${emoji !== "None" ? "🥱" : ""}

If you want to build high-leverage authority in ${topic}, you need to stop playing it safe:
${check} Stop summarizing articles everyone has already read
${check} Pick a controversial stance in your industry and defend it
${check} Share raw, unfiltered data that others are too scared to show

It is much better to be loved by 1,000 highly targeted buyers than to be ignored by 50,000 bots.

Have an opinion. Write with high conviction. Or don't write at all.`;
    } else if (style === "Educational") {
      text = `Most breakdowns of ${topic} are filled with useless theoretical fluff.

Here are 3 highly practical frameworks you can implement in under 10 minutes today:

1. The Hook-Reversal Rule
Start with an established industry belief, then immediately subvert it. It halts the scroll.

2. The Single-Line Rule
Break your heavy paragraphs into readable single statements. If it looks like a textbook, readers skip.

3. The Actionable Takeaway
Never finish a post without giving the reader exactly 1 thing to test. 

${e}Which one of these are you testing first? Let's discuss.`;
    } else if (style === "Technical") {
      text = `Our team just finished refactoring our core data ingestion queues for ${topic}. 

We went from handling 1,500 operations/sec to 18,000+ operations/sec. 

0 backend downtime. ${emoji !== "None" ? "🚀" : ""}

The exact engineering optimizations we implemented:
${check} Restructured heavy payloads to compact flat JSON formats
${check} Migrated sequential DB writes to a distributed batch system
${check} Implemented a Redis cache layer for heavy repetitive checks

No magic frameworks. Just clean architecture and removing resource bottlenecks.

What's your current stack's biggest performance blocker?`;
    } else if (style === "Contrarian") {
      text = `Everything they tell you about growing a brand in ${topic} is wrong.

"You must post 3 times a day."
"You must write long-form threads."
"You must follow the algorithms."

Complete nonsense. ${emoji !== "None" ? "🙅‍♂️" : ""}

The fastest way to burn out is chasing system metrics. The most successful creators I know only post twice a week. But when they do, it's an industry-defining breakdown.

Stop optimizing for algorithms. Optimize for human curiosity.`;
    } else if (style === "Casual") {
      text = `ngl, for a long time i thought i had to sound like an enterprise sales deck to build authority in ${topic}.

it was honestly super exhausting. ${emoji !== "None" ? "🫠" : ""}

so i decided to just write exactly how i talk in group chats:
${check} lowercase letters only
${check} short, punchy statements
${check} zero corporate fluff or buzzwords

and guess what? engagement literally doubled in 3 weeks. 

turns out, people on social media actually prefer talking to real humans instead of marketing machines. who would've thought?`;
    } else { // Professional
      text = `As the field of ${topic} rapidly scales, leadership requirements are fundamentally shifting.

It is no longer enough to manage performance metrics. Today's executives must build active personal visibility.

A brief reflection on modern brand building:
${check} Executive authority is built on transparent insights, not polished PR
${check} The best talent wants to work for visible, thought-leading leaders
${check} Consistency in sharing your values generates massive trust

Grateful to lead a team committed to scaling these workflows. The horizon looks exceptionally bright.`;
    }

    if (energy === "Aggressive") {
      text = "STOP WASTING TIME. " + text.replace("Don't", "Seriously, stop").toUpperCase().substring(0, 50) + "...\n\n" + text;
    } else if (energy === "Inspirational") {
      text = text + `\n\n${e}Every single expert was once a beginner. Keep showing up. Your breakthrough is closer than you think.`;
    }

    if (signoff) {
      text = `${text}${signoff}`;
    }

    return text;
  };

  // Trigger preview fetch on Step 6 transition
  useEffect(() => {
    if (currentStep === 6) {
      generatePreview();
    }
  }, [currentStep]);

  const handleNext = () => {
    if (currentStep < 7) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleTopicToggle = (id: string) => {
    setSelectedTopics(prev =>
      prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
    );
  };

  const handleGoalToggle = (id: string) => {
    setSelectedGoals(prev =>
      prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]
    );
  };

  // Sync state mapping and commit to Firestore
  const handleFinalize = async () => {
    setIsFinalizing(true);
    try {
      // Map writing energy & style to existing vibeMix tags in Settings
      const vibeMap: string[] = [];
      if (selectedStyle === "Bold") vibeMap.push("direct");
      if (selectedStyle === "Storytelling") vibeMap.push("storyteller");
      if (selectedStyle === "Educational" || selectedStyle === "Technical") vibeMap.push("academic");
      if (selectedStyle === "Casual") vibeMap.push("funny");

      if (selectedEnergy === "Inspirational") vibeMap.push("high-energy");
      if (selectedEnergy === "Calm") vibeMap.push("direct");

      // Ensure we have some default vibes if array is empty
      if (vibeMap.length === 0) vibeMap.push("storyteller");

      // Map emojiStyle string to settings emojiStyleNum
      const emojiMapNum = emojiLevel === "None" ? 0 : emojiLevel === "Minimal" ? 1 : 2;

      // Sync and merge into users collection
      const userRef = doc(db, "users", user.uid);
      await setDoc(userRef, {
        // 1. Technical required keys
        industries: selectedTopics,
        writingStyle: selectedStyle,
        goals: selectedGoals,
        emojiStyle: emojiLevel,
        toneProfile: {
          energy: selectedEnergy,
          signoffStyle: customSignoffActive && customSignoffText ? customSignoffText : "None"
        },
        onboardingCompleted: true,

        // 2. Synchronized legacy fields for immediate settings integration
        vibeMix: vibeMap,
        whoAreYou: `A writer focusing on ${selectedTopics.slice(0, 3).join(", ")} aiming to ${selectedGoals.slice(0, 2).join(" & ")}.`,
        emojiStyleNum: emojiMapNum,
        defaultSignoff: customSignoffActive && customSignoffText ? customSignoffText : "",
        audienceType: selectedGoals[0] || "Target Audience",
        customInstructions: `Onboarding setup: Tone style is ${selectedStyle} (${selectedEnergy} energy). Selected industries: ${selectedTopics.join(", ")}. Primary Goals: ${selectedGoals.join(", ")}.`,
        settingsVersion: 1,

        // Timestamps
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Call success complete trigger
      onComplete();
    } catch (e) {
      console.error("Firestore onboarding save failed:", e);
      alert("Failed to save your personalization details. Please try again.");
    } finally {
      setIsFinalizing(false);
    }
  };

  const progressPercent = currentStep === 1 ? 0 : Math.round(((currentStep - 1) / 5) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Workspace personalization setup"
      className="fixed inset-0 bg-[var(--pa-bg-base)] text-[var(--pa-text-primary)] flex flex-col z-50 select-none overflow-y-auto"
    >
      {/* Background Orbs */}
      <div className="absolute top-[-15%] left-[-15%] w-[600px] h-[600px] rounded-full bg-[#D4522A]/8 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[-15%] w-[600px] h-[600px] rounded-full bg-[#D4522A]/4 blur-[160px] pointer-events-none" />

      {/* Top Header & Lightweight Progress */}
      {currentStep < 7 && (
        <div className="w-full max-w-4xl mx-auto px-6 pt-8 flex items-center justify-between gap-4 z-10 shrink-0">
          {currentStep > 1 ? (
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-wider uppercase text-[#D4522A]">Calibration</span>
              <span className="text-xs text-[var(--pa-text-tertiary)]">Step {currentStep - 1} of 5</span>
            </div>
          ) : (
            <div className="text-xs font-mono uppercase tracking-wider text-[var(--pa-text-tertiary)]">
              Personalize Workspace
            </div>
          )}
          <div className="flex items-center gap-4">
            {currentStep > 1 && (
              <div className="w-36 sm:w-48 h-1 bg-[var(--pa-bg-overlay)] rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-[#D4522A]"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={handleSkip}
              disabled={isFinalizing}
              className="text-xs text-[var(--pa-text-tertiary)] hover:text-[var(--pa-text-primary)] transition-colors cursor-pointer"
            >
              Skip for now
            </button>
          </div>
        </div>
      )}

      {/* Main Wizard Container */}
      <div className="flex-1 flex items-center justify-center p-4 min-h-0 z-10">
        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.4 }}
              className="w-full max-w-2xl text-center flex flex-col items-center py-8"
            >
              <div className="size-16 rounded-[var(--pa-radius-lg)] bg-[var(--pa-bg-raised)] border border-[0.5px] border-[var(--pa-border)]/80 flex items-center justify-center mb-8 shadow-[0_0_30px_rgba(212,82,42,0.1)]">
                <Sparkles className="size-8 text-[#D4522A]" />
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white max-w-xl leading-tight">
                Let’s make PostAura <br />
                <span className="bg-gradient-to-r from-white via-zinc-100 to-[#D4522A] bg-clip-text text-transparent">feel like you.</span>
              </h1>
              <p className="mt-4 text-[var(--pa-text-secondary)] text-lg max-w-md">
                We’ll personalize your AI writing experience in under a minute.
              </p>

              {/* Emotional Brand Statement */}
              <div className="mt-10 px-6 py-4 rounded-[var(--pa-radius-lg)] bg-[var(--pa-bg-raised)]/40 border border-zinc-900 backdrop-blur-md max-w-md shadow-inner text-[var(--pa-text-primary)] text-sm leading-relaxed italic">
                "PostAura learns how you think, so posting feels effortless."
              </div>

              <button
                onClick={handleNext}
                className="mt-10 group flex items-center gap-2 px-8 py-3.5 rounded-[var(--pa-radius-md)] bg-[#D4522A] hover:bg-[var(--pa-accent-hover)] text-white font-semibold shadow-lg shadow-[#D4522A]/25 transition-all hover:scale-[1.02]"
              >
                Let’s begin
                <ArrowRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </motion.div>
          )}

          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="w-full max-w-3xl flex flex-col items-center py-6"
            >
              <h2 className="text-3xl font-bold text-white text-center">What topics do you usually talk about?</h2>
              <p className="mt-2 text-[var(--pa-text-secondary)] text-sm text-center max-w-md">This helps PostAura suggest better hooks and ideas.</p>

              <div className="mt-8 grid grid-cols-2 md:grid-cols-3 gap-3 w-full px-2">
                {TOPICS.map((topic) => {
                  const isSelected = selectedTopics.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      onClick={() => handleTopicToggle(topic.id)}
                      className={cn(
                        "flex items-center justify-between p-4 rounded-[var(--pa-radius-md)] border text-left transition-all duration-200 select-none",
                        isSelected
                          ? "border-[#D4522A] bg-[var(--pa-bg-raised)]/60 text-white shadow-[0_0_15px_rgba(212,82,42,0.1)]"
                          : "border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)]/20 text-[var(--pa-text-secondary)] hover:border-[0.5px] border-[var(--pa-border-strong)] hover:bg-[var(--pa-bg-raised)]/40"
                      )}
                    >
                      <span className="text-sm font-medium">{topic.label}</span>
                      {isSelected && (
                        <div className="size-4 rounded-full bg-[#D4522A] flex items-center justify-center shrink-0 ml-2">
                          <Check className="size-2.5 text-white" strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-10 flex gap-4 w-full justify-between items-center max-w-md px-4">
                <button
                  onClick={handleBack}
                  className="flex items-center gap-2 text-[var(--pa-text-tertiary)] hover:text-[var(--pa-text-primary)] font-medium transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
                >
                  <ArrowLeft className="size-4" /> Back
                </button>
                <button
                  onClick={handleNext}
                  disabled={selectedTopics.length === 0}
                  className={cn(
                    "flex items-center gap-2 px-6 py-2.5 rounded-[var(--pa-radius-md)] font-semibold shadow-md transition-all",
                    selectedTopics.length > 0
                      ? "bg-white text-[var(--pa-text-primary)] hover:bg-[var(--pa-bg-overlay)] hover:scale-[1.01]"
                      : "bg-[var(--pa-bg-overlay)] text-[var(--pa-text-disabled)] pointer-events-none"
                  )}
                >
                  Continue <ArrowRight className="size-4" />
                </button>
              </div>
            </motion.div>
          )}

          {currentStep === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="w-full max-w-4xl flex flex-col items-center py-4"
            >
              <h2 className="text-3xl font-bold text-white text-center">How do you like to sound?</h2>
              <p className="mt-2 text-[var(--pa-text-secondary)] text-sm text-center max-w-md">Each style has a unique hook structure and storytelling flow.</p>

              <div className="mt-8 flex flex-col md:flex-row gap-6 w-full px-4 items-stretch">
                {/* Options List */}
                <div className="flex-1 flex flex-col gap-2.5 max-h-[480px] overflow-y-auto pr-2 custom-scrollbar">
                  {WRITING_STYLES.map((style) => {
                    const isSelected = selectedStyle === style.id;
                    const Icon = style.icon;
                    return (
                      <button
                        key={style.id}
                        onClick={() => setSelectedStyle(style.id)}
                        className={cn(
                          "w-full flex items-start gap-4 p-4 rounded-[var(--pa-radius-md)] border text-left transition-all duration-200",
                          isSelected
                            ? "border-[#D4522A] bg-[var(--pa-bg-raised)]/60 text-white shadow-[0_0_15px_rgba(212,82,42,0.08)]"
                            : "border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)]/20 text-[var(--pa-text-secondary)] hover:border-[0.5px] border-[var(--pa-border-strong)] hover:bg-[var(--pa-bg-raised)]/35"
                        )}
                      >
                        <div className={cn(
                          "p-2.5 rounded-lg border shrink-0",
                          isSelected ? "border-[#D4522A]/50 bg-[#D4522A]/10 text-[#D4522A]" : "border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-base)] text-[var(--pa-text-tertiary)]"
                        )}>
                          <Icon className="size-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-sm text-white">{style.label}</div>
                          <div className="text-xs text-[var(--pa-text-secondary)] mt-1 line-clamp-1">{style.desc}</div>
                        </div>
                        {isSelected && (
                          <div className="size-4 rounded-full bg-[#D4522A] flex items-center justify-center shrink-0 self-center">
                            <Check className="size-2.5 text-white" strokeWidth={3} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Live Preview Panel */}
                <div className="flex-1 flex flex-col bg-[var(--pa-bg-raised)]/40 border border-zinc-900 rounded-[var(--pa-radius-lg)] p-5 shadow-inner">
                  <div className="flex items-center gap-2 mb-4 shrink-0">
                    <Sparkles className="size-4 text-[#D4522A]" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--pa-text-secondary)]">Tone preview</span>
                  </div>

                  {/* LinkedIn post preview window */}
                  <div className="flex-1 flex flex-col border border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-base)] rounded-[var(--pa-radius-md)] p-4 overflow-y-auto max-h-[380px]">
                    <div className="flex items-center gap-2.5 mb-3">
                      <div className="size-8 rounded-full bg-[var(--pa-bg-overlay)] border border-[0.5px] border-[var(--pa-border-strong)] flex items-center justify-center font-bold text-xs text-[#D4522A]">
                        PA
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">PostAura Writer</div>
                        <div className="text-[10px] text-[var(--pa-text-tertiary)]">Previewing {selectedStyle}</div>
                      </div>
                    </div>

                    <div className="text-xs text-[var(--pa-text-primary)] leading-relaxed font-mono whitespace-pre-wrap select-text">
                      <span className="font-bold text-white block mb-2">
                        {WRITING_STYLES.find(s => s.id === selectedStyle)?.previewHook}
                      </span>
                      {WRITING_STYLES.find(s => s.id === selectedStyle)?.previewSample}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex gap-4 w-full justify-between items-center max-w-md px-4">
                <button
                  onClick={handleBack}
                  className="flex items-center gap-2 text-[var(--pa-text-tertiary)] hover:text-[var(--pa-text-primary)] font-medium transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
                >
                  <ArrowLeft className="size-4" /> Back
                </button>
                <button
                  onClick={handleNext}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-[var(--pa-radius-md)] bg-white text-[var(--pa-text-primary)] hover:bg-[var(--pa-bg-overlay)] font-semibold shadow-md transition-all hover:scale-[1.01]"
                >
                  Continue <ArrowRight className="size-4" />
                </button>
              </div>
            </motion.div>
          )}

          {currentStep === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="w-full max-w-2xl flex flex-col items-center py-6"
            >
              <h2 className="text-3xl font-bold text-white text-center">What’s your main goal on LinkedIn?</h2>
              <p className="mt-2 text-[var(--pa-text-secondary)] text-sm text-center max-w-md">We’ll tailor your ideas and hooks to optimize for this outcome.</p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full px-4">
                {GOALS.map((goal) => {
                  const isSelected = selectedGoals.includes(goal.id);
                  return (
                    <button
                      key={goal.id}
                      onClick={() => handleGoalToggle(goal.id)}
                      className={cn(
                        "flex items-center justify-between p-4 rounded-[var(--pa-radius-md)] border text-left transition-all duration-200",
                        isSelected
                          ? "border-[#D4522A] bg-[var(--pa-bg-raised)]/60 text-white shadow-[0_0_15px_rgba(212,82,42,0.1)]"
                          : "border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)]/20 text-[var(--pa-text-secondary)] hover:border-[0.5px] border-[var(--pa-border-strong)] hover:bg-[var(--pa-bg-raised)]/35"
                      )}
                    >
                      <span className="text-sm font-semibold">{goal.label}</span>
                      {isSelected && (
                        <div className="size-4 rounded-full bg-[#D4522A] flex items-center justify-center shrink-0 ml-2">
                          <Check className="size-2.5 text-white" strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-10 flex gap-4 w-full justify-between items-center max-w-md px-4">
                <button
                  onClick={handleBack}
                  className="flex items-center gap-2 text-[var(--pa-text-tertiary)] hover:text-[var(--pa-text-primary)] font-medium transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
                >
                  <ArrowLeft className="size-4" /> Back
                </button>
                <button
                  onClick={handleNext}
                  disabled={selectedGoals.length === 0}
                  className={cn(
                    "flex items-center gap-2 px-6 py-2.5 rounded-[var(--pa-radius-md)] font-semibold shadow-md transition-all",
                    selectedGoals.length > 0
                      ? "bg-white text-[var(--pa-text-primary)] hover:bg-[var(--pa-bg-overlay)] hover:scale-[1.01]"
                      : "bg-[var(--pa-bg-overlay)] text-[var(--pa-text-disabled)] pointer-events-none"
                  )}
                >
                  Continue <ArrowRight className="size-4" />
                </button>
              </div>
            </motion.div>
          )}

          {currentStep === 5 && (
            <motion.div
              key="step5"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="w-full max-w-2xl flex flex-col items-center py-4"
            >
              <h2 className="text-3xl font-bold text-white text-center">Calibrate your AI voice.</h2>
              <p className="mt-2 text-[var(--pa-text-secondary)] text-sm text-center max-w-md">Fine-tune the finishing touches of your writing personality.</p>

              <div className="mt-8 flex flex-col gap-6 w-full px-4 text-left">
                {/* Emoji style calibration */}
                <div className="flex flex-col gap-3">
                  <label className="text-sm font-semibold text-[var(--pa-text-primary)]">Emoji style</label>
                  <div className="grid grid-cols-3 gap-2 bg-[var(--pa-bg-raised)]/35 p-1 border border-zinc-900 rounded-[var(--pa-radius-md)]">
                    {["None", "Minimal", "Expressive"].map((level) => {
                      const isActive = emojiLevel === level;
                      return (
                        <button
                          key={level}
                          onClick={() => setEmojiLevel(level as any)}
                          className={cn(
                            "py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-200",
                            isActive
                              ? "bg-[#D4522A] text-white shadow-sm"
                              : "text-[var(--pa-text-tertiary)] hover:text-[var(--pa-text-primary)]"
                          )}
                        >
                          {level}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Energy style calibration */}
                <div className="flex flex-col gap-3">
                  <label className="text-sm font-semibold text-[var(--pa-text-primary)]">Writing energy</label>
                  <div className="grid grid-cols-4 gap-2 bg-[var(--pa-bg-raised)]/35 p-1 border border-zinc-900 rounded-[var(--pa-radius-md)]">
                    {["Calm", "Confident", "Aggressive", "Inspirational"].map((level) => {
                      const isActive = selectedEnergy === level;
                      return (
                        <button
                          key={level}
                          onClick={() => setSelectedEnergy(level as any)}
                          className={cn(
                            "py-2 px-1 rounded-lg text-[10px] sm:text-xs font-semibold transition-all duration-200",
                            isActive
                              ? "bg-[#D4522A] text-white shadow-sm"
                              : "text-[var(--pa-text-tertiary)] hover:text-[var(--pa-text-primary)]"
                          )}
                        >
                          {level}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sign-off calibration */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-[var(--pa-text-primary)]">Default signoff style</label>
                    <button
                      onClick={() => setCustomSignoffActive(!customSignoffActive)}
                      className={cn(
                        "text-xs font-semibold transition-colors",
                        customSignoffActive ? "text-[#D4522A]" : "text-[var(--pa-text-tertiary)] hover:text-[var(--pa-text-secondary)]"
                      )}
                    >
                      {customSignoffActive ? "Disable signature" : "Enable signature"}
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {customSignoffActive ? (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <textarea
                          value={customSignoffText}
                          onChange={(e) => setCustomSignoffText(e.target.value)}
                          placeholder={`e.g. Talk soon,\n- [Your Name]`}
                          className="w-full h-20 bg-[var(--pa-bg-raised)]/30 border border-[0.5px] border-[var(--pa-border)] rounded-[var(--pa-radius-md)] px-4 py-2.5 text-xs text-white placeholder-stone-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus:border-[#D4522A] resize-none"
                        />
                      </motion.div>
                    ) : (
                      <div className="py-3 px-4 rounded-[var(--pa-radius-md)] border border-zinc-900 bg-[var(--pa-bg-raised)]/10 text-xs text-[var(--pa-text-disabled)] italic">
                        No sign-off line will be automatically appended to generated posts.
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="mt-10 flex gap-4 w-full justify-between items-center max-w-md px-4">
                <button
                  onClick={handleBack}
                  className="flex items-center gap-2 text-[var(--pa-text-tertiary)] hover:text-[var(--pa-text-primary)] font-medium transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
                >
                  <ArrowLeft className="size-4" /> Back
                </button>
                <button
                  onClick={handleNext}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-[var(--pa-radius-md)] bg-white text-[var(--pa-text-primary)] hover:bg-[var(--pa-bg-overlay)] font-semibold shadow-md transition-all hover:scale-[1.01]"
                >
                  Continue <ArrowRight className="size-4" />
                </button>
              </div>
            </motion.div>
          )}

          {currentStep === 6 && (
            <motion.div
              key="step6"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.3 }}
              className="w-full max-w-2xl flex flex-col items-center py-4"
            >
              <h2 className="text-3xl font-bold text-white text-center">Here’s how PostAura writes for you.</h2>
              <p className="mt-2 text-[var(--pa-text-secondary)] text-sm text-center max-w-md">Your calibrated AI personality preview is fully generated.</p>

              <div className="mt-8 w-full px-4">
                <div className="relative border border-[0.5px] border-[var(--pa-border)]/80 bg-[var(--pa-bg-raised)]/30 backdrop-blur-md rounded-[var(--pa-radius-lg)] p-6 shadow-2xl">
                  {/* Decorative LinkedIn card element */}
                  <div className="flex items-center justify-between mb-4 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded-full border border-[0.5px] border-[var(--pa-border-strong)] bg-[var(--pa-bg-overlay)] flex items-center justify-center font-bold text-sm text-[#D4522A] shadow-sm">
                        {user?.displayName ? user.displayName.substring(0, 2).toUpperCase() : "PA"}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {user?.displayName || "Your Name"}
                        </div>
                        <div className="text-[10px] text-[var(--pa-text-tertiary)] mt-0.5 max-w-[280px] truncate">
                          Creator focusing on {selectedTopics.slice(0, 2).join(" & ")}
                        </div>
                      </div>
                    </div>
                    <div className="text-[10px] px-2 py-0.5 rounded-full border border-[#D4522A]/20 bg-[#D4522A]/5 text-[#D4522A] font-medium">
                      AI Generated
                    </div>
                  </div>

                  {/* LinkedIn post content area */}
                  <div className="min-h-[220px] max-h-[300px] overflow-y-auto border border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-base)]/70 p-4 rounded-[var(--pa-radius-md)] relative">
                    <AnimatePresence mode="wait">
                      {isPreviewLoading ? (
                        <motion.div
                          key="loader"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--pa-bg-base)]/80 gap-3"
                        >
                          <Loader2 className="size-8 text-[#D4522A] animate-spin" />
                          <span className="text-xs text-[var(--pa-text-secondary)] font-medium">Synthesizing personalized preview...</span>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="content"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.3 }}
                          className="text-xs text-[var(--pa-text-primary)] font-mono leading-relaxed whitespace-pre-wrap select-text pr-1"
                        >
                          {previewContent}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Mock Action Likes */}
                  <div className="mt-4 pt-3 border-t border-[0.5px] border-[var(--pa-border)] flex items-center justify-between text-[var(--pa-text-tertiary)] text-xs px-2 shrink-0">
                    <span className="flex items-center gap-1"><ThumbsUp className="size-3" /> Like</span>
                    <span className="flex items-center gap-1"><MessageSquare className="size-3" /> Comment</span>
                    <span className="flex items-center gap-1"><Share2 className="size-3" /> Share</span>
                    <span className="flex items-center gap-1"><Send className="size-3" /> Send</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full justify-center items-center px-4">
                <button
                  onClick={generatePreview}
                  disabled={isPreviewLoading}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-[var(--pa-radius-md)] border border-[0.5px] border-[var(--pa-border)] hover:border-[0.5px] border-[var(--pa-border-strong)] bg-[var(--pa-bg-raised)]/10 text-[var(--pa-text-secondary)] hover:text-zinc-200 font-semibold transition-all disabled:opacity-50"
                >
                  Regenerate
                </button>
                <button
                  onClick={handleNext}
                  disabled={isPreviewLoading}
                  className="w-full sm:w-auto px-8 py-2.5 rounded-[var(--pa-radius-md)] bg-[#D4522A] text-white hover:bg-[var(--pa-accent-hover)] font-semibold shadow-lg shadow-[#D4522A]/25 transition-all hover:scale-[1.01]"
                >
                  Looks good
                </button>
              </div>
            </motion.div>
          )}

          {currentStep === 7 && (
            <motion.div
              key="step7"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full max-w-xl text-center flex flex-col items-center py-8"
            >
              <div className="size-20 rounded-full bg-[#D4522A]/10 border border-[#D4522A]/30 flex items-center justify-center mb-8 relative shadow-[0_0_40px_rgba(212,82,42,0.15)]">
                <Check className="size-10 text-[#D4522A]" strokeWidth={3.5} />
              </div>
              <h2 className="text-4xl font-bold tracking-tight text-white leading-tight">
                You’re ready to post.
              </h2>
              <p className="mt-3 text-[var(--pa-text-secondary)] text-base max-w-md leading-relaxed">
                Your AI creator system is now personalized for you. Let's create your first post.
              </p>

              <button
                onClick={handleFinalize}
                disabled={isFinalizing}
                className="mt-10 group w-full max-w-xs flex items-center justify-center gap-2 px-8 py-4 rounded-[var(--pa-radius-md)] bg-[#D4522A] hover:bg-[var(--pa-accent-hover)] text-white font-semibold shadow-xl shadow-[#D4522A]/30 transition-all hover:scale-[1.02] disabled:opacity-50"
              >
                {isFinalizing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    Start writing
                    <ArrowRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Styles for scrollbar */}
      <style dangerouslySetInnerHTML={{
        __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255,255,255,0.02);
          border-radius: 99px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.1);
          border-radius: 99px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.2);
        }
      `}} />
    </div>
  );
}
