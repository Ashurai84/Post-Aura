import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import {
  CheckCircle2,
  ChevronRight,
  CircleArrowRight,
  Copy,
  FileText,
  Linkedin,
  Mail,
  MessageSquareText,
  Quote,
  Sparkles,
  Timer,
} from "lucide-react";
import { Button } from "./ui/button";

export function LandingPage() {
  const navigate = useNavigate();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const [demoState, setDemoState] = useState<"before" | "after">("before");
  const [demoInput, setDemoInput] = useState(
    "Had a great client call today. They said our product finally feels simple."
  );
  const [demoOutput, setDemoOutput] = useState(
    "Today a client said something I want to remember: \"Your product feels simple now.\"\n\nThat sentence means more than any dashboard metric. We removed extra steps, and clarity finally showed up in the experience.\n\nIf users hesitate, the interface is still doing too much.\n\n#BuildInPublic #ProductDesign #LinkedInCreators"
  );
  const [demoTone, setDemoTone] = useState<"crisp" | "story" | "opinion">("story");
  const [isGeneratingDemo, setIsGeneratingDemo] = useState(false);

  const { scrollYProgress } = useScroll();
  const progressScaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    mass: 0.2,
  });
  const heroY = useTransform(scrollYProgress, [0, 0.4], [0, shouldReduceMotion ? 0 : -30]);

  const fadeUp = {
    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 22 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
    },
  };

  const staggerContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: shouldReduceMotion ? 0 : 0.08 },
    },
  };

  // Used by all CTA buttons to navigate to auth page
  const handleSignIn = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    // Navigate to auth page instead of direct OAuth
    setTimeout(() => {
      navigate("/login");
    }, 100);
  };

  const createDemoOutput = (rawInput: string, tone: "crisp" | "story" | "opinion") => {
    const cleaned = rawInput.trim() || "I shipped something small today and learned a useful lesson.";
    const line = cleaned.endsWith(".") ? cleaned : `${cleaned}.`;

    if (tone === "crisp") {
      return `${line}\n\nSmall fix. Big signal. Less friction gets faster trust.\n\nIf your user has to think too hard, your product is still unfinished.\n\n#ProductThinking #BuildInPublic #LinkedIn`;
    }

    if (tone === "opinion") {
      return `${line}\n\nMost teams add features to look impressive. Great teams remove steps so users move faster.\n\nComplexity is not depth. Simplicity is discipline.\n\n#FounderMode #ProductStrategy #LinkedInCreators`;
    }

    return `Today this happened: ${line}\n\nA client called our product \"simple\" for the first time. That happened only after we removed unnecessary choices.\n\nThe best growth move is often subtraction, not addition.\n\n#BuildInPublic #ProductDesign #CreatorJourney`;
  };

  const triggerDemo = () => {
    if (isGeneratingDemo) return;
    setIsGeneratingDemo(true);
    setDemoState("before");
    const nextOutput = createDemoOutput(demoInput, demoTone);

    if (shouldReduceMotion) {
      setDemoOutput(nextOutput);
      setDemoState("after");
      setIsGeneratingDemo(false);
      return;
    }

    window.setTimeout(() => {
      setDemoOutput(nextOutput);
      setDemoState("after");
      setIsGeneratingDemo(false);
    }, 650);
  };

  return (
    <div
      className="min-h-screen text-[#101112] overflow-x-hidden font-sans selection:bg-[#f97316]/25"
      style={{
        background:
          "radial-gradient(circle at 10% 2%, rgba(249, 115, 22, 0.14), transparent 30%), radial-gradient(circle at 88% 6%, rgba(56, 189, 248, 0.12), transparent 34%), #f7f4ee",
      }}
    >
      <nav className="fixed top-0 w-full z-50 border-b border-white/15 bg-[#0f1116]/78 backdrop-blur-xl">
        <div className="flex items-center justify-between p-4 max-w-7xl mx-auto">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center">
              <svg width="52" height="52" viewBox="0 0 80 80">
                <defs>
                  <style dangerouslySetInnerHTML={{__html: `
                    .ring1{transform-origin:40px 40px;animation:spin1 8s linear infinite}
                    .ring2{transform-origin:40px 40px;animation:spin2 5s linear infinite}
                    .ring3{transform-origin:40px 40px;animation:spin3 3s linear infinite}
                    .glow{animation:glowpulse 2s ease-in-out infinite}
                    @keyframes spin1{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
                    @keyframes spin2{from{transform:rotate(0deg)}to{transform:rotate(-360deg)}}
                    @keyframes spin3{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
                    @keyframes glowpulse{0%,100%{opacity:1}50%{opacity:0.6}}
                  `}} />
                </defs>
                <circle cx="40" cy="40" r="38" fill="none" stroke="rgba(212,82,42,0.08)" strokeWidth="1"/>
                <g className="ring1">
                  <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(212,82,42,0.15)" strokeWidth="1" strokeDasharray="6 10"/>
                </g>
                <g className="ring2">
                  <circle cx="40" cy="40" r="24" fill="none" stroke="rgba(212,82,42,0.25)" strokeWidth="1.5" strokeDasharray="4 8"/>
                </g>
                <g className="ring3">
                  <circle cx="40" cy="40" r="16" fill="none" stroke="rgba(212,82,42,0.4)" strokeWidth="1" strokeDasharray="2 6"/>
                </g>
                <circle cx="40" cy="40" r="10" fill="#D4522A" className="glow"/>
                <text x="40" y="44.5" textAnchor="middle" fill="#F5F0E8" fontFamily="Georgia,serif" fontStyle="italic" fontSize="12">P</text>
              </svg>
            </div>
            <span className="font-bold text-lg tracking-tight text-[#F5F3EE]">PostAura</span>
          </div>
          <Button
            onClick={handleSignIn}
            variant="outline"
            className="rounded-full px-6 border-white/25 bg-white/10 text-[#F5F3EE] hover:bg-white/20"
            disabled={isSigningIn}
          >
            {isSigningIn ? "Redirecting..." : "Start writing"}
          </Button>
        </div>
      </nav>

      <motion.div
        className="fixed top-16 left-0 right-0 h-0.5 z-50 origin-left"
        style={{
          scaleX: progressScaleX,
          background: "linear-gradient(90deg, #f97316, #38bdf8)",
          boxShadow: "0 0 22px rgba(56, 189, 248, 0.45)",
        }}
      />

      <main>
        <section
          className="px-6 pt-24 pb-20"
          style={{
            background:
              "radial-gradient(circle at 14% 10%, rgba(249, 115, 22, 0.22), transparent 35%), radial-gradient(circle at 84% 4%, rgba(56, 189, 248, 0.16), transparent 32%), linear-gradient(180deg, #0a0d13 0%, #121722 100%)",
          }}
        >
          <motion.div
            className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-8 items-center"
            style={shouldReduceMotion ? undefined : { y: heroY }}
          >
            <motion.div initial="hidden" animate="visible" variants={staggerContainer} className="space-y-6">
              <motion.div variants={fadeUp} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/12 text-[#e9dfd1] text-xs sm:text-sm font-medium border border-white/15">
                <Sparkles className="h-4 w-4 text-[#ffd4a8]" />
                <span>Don't know what to post? Post anyway.</span>
              </motion.div>

              <motion.h1 variants={fadeUp} className="max-w-3xl text-3xl md:text-5xl xl:text-6xl font-bold leading-[1.06] tracking-tight text-[#f8f5ef]">
                Don't know what to post? Post anyway.
              </motion.h1>

              <motion.p variants={fadeUp} className="text-base md:text-lg text-[#d8d0c3] max-w-xl leading-relaxed">
                Type 1–2 messy lines. We turn it into a LinkedIn post. Copy. Post. Done.
              </motion.p>

              <motion.div variants={fadeUp} className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
                {[
                  { icon: <Timer className="h-4 w-4" />, value: "10 sec", label: "to first transformation" },
                  { icon: <MessageSquareText className="h-4 w-4" />, value: "Voice match", label: "sounds like your tone" },
                  { icon: <CheckCircle2 className="h-4 w-4" />, value: "No skip days", label: "built for lazy consistency" },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-white/15 bg-white/10 p-3">
                    <div className="flex items-center gap-2 text-[#ffd8b4] text-xs mb-1">{item.icon}<span>{item.value}</span></div>
                    <p className="text-xs text-[#d7cdbf]">{item.label}</p>
                  </div>
                ))}
              </motion.div>

              <motion.div variants={fadeUp} className="space-y-3">
                <label htmlFor="demo-input" className="text-xs uppercase tracking-[0.12em] text-[#cabfae]">
                  Try the live input
                </label>
                <textarea
                  id="demo-input"
                  value={demoInput}
                  onChange={(event) => {
                    setDemoInput(event.target.value);
                    setDemoState("before");
                  }}
                  className="w-full max-w-xl min-h-24 rounded-2xl border border-white/20 bg-white/10 text-[#f4efe6] placeholder:text-[#bcae9d] p-4 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/60"
                  placeholder="Had a great client call today..."
                />

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "story", label: "Story" },
                    { id: "crisp", label: "Crisp" },
                    { id: "opinion", label: "Opinion" },
                  ].map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => {
                        setDemoTone(tone.id as "story" | "crisp" | "opinion");
                        setDemoState("before");
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs border transition ${
                        demoTone === tone.id
                          ? "bg-[#38bdf8]/25 border-[#38bdf8]/60 text-[#d6f2ff]"
                          : "bg-white/10 border-white/20 text-[#d8cec0]"
                      }`}
                    >
                      {tone.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-1">
                <Button
                  onClick={triggerDemo}
                  size="lg"
                  className="rounded-full h-12 px-7 text-base bg-[#f97316] text-white hover:bg-[#fb8a35]"
                >
                  {isGeneratingDemo ? "Generating..." : "Try it in 10 seconds"}
                  <CircleArrowRight className="ml-2 h-4 w-4" />
                </Button>
                </div>
              </motion.div>

              <motion.p variants={fadeUp} className="text-xs text-[#c2b6a5] uppercase tracking-[0.12em]">No signup required for preview demo</motion.p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="relative"
            >
              <div className="absolute -inset-4 rounded-[2rem] bg-[#38bdf8]/20 blur-3xl" />
              <div className="relative rounded-[1.7rem] border border-white/15 bg-[#11151f]/92 p-5 md:p-6 shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-[11px] tracking-[0.14em] uppercase text-[#cabfae]">Live Preview</p>
                  <span className="text-[10px] px-2 py-1 rounded-full bg-[#38bdf8]/20 text-[#d6f3ff] border border-[#38bdf8]/35">Type and transform</span>
                </div>

                <div className="space-y-4">
                  <motion.div
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35 }}
                    className="rounded-2xl bg-[#f5f3ee] p-4 text-[#141414]"
                  >
                    <p className="text-[11px] uppercase tracking-[0.13em] text-[#6f6a61] mb-3">Your note</p>
                    <div className="rounded-xl border border-[#e7dfd3] bg-white p-3">
                      <p className="text-sm text-[#2a2a2a]">{demoInput || "Type one line to preview the transformation."}</p>
                    </div>
                  </motion.div>

                  <motion.div
                    animate={{ opacity: demoState === "after" ? 1 : 0.74, y: demoState === "after" ? 0 : 4 }}
                    transition={{ duration: 0.35 }}
                    className="rounded-2xl bg-[#f5f3ee] p-4 text-[#141414]"
                  >
                    <p className="text-[11px] uppercase tracking-[0.13em] text-[#6f6a61] mb-3">Ready to post output</p>
                    <div className="rounded-xl border border-[#e7dfd3] bg-white p-3 text-sm leading-relaxed space-y-2">
                      {demoOutput.split("\n").map((line, index) => {
                        if (!line.trim()) {
                          return <div key={`spacer-${index}`} className="h-1" />;
                        }

                        const isHashtagLine = line.trim().startsWith("#");
                        return (
                          <p key={`line-${index}`} className={isHashtagLine ? "text-[#13599a] font-medium" : ""}>
                            {line}
                          </p>
                        );
                      })}
                    </div>
                  </motion.div>
                </div>

                <motion.div
                  initial={false}
                  animate={demoState === "after" ? { x: [0, 0, 0], opacity: [0.95, 1, 0.95] } : { x: 0, opacity: 0.85 }}
                  transition={{ duration: 0.9 }}
                  className="mt-4 flex items-center gap-2 text-[11px] text-[#dbcfbe]"
                >
                  <ChevronRight className="h-3.5 w-3.5 text-[#38bdf8]" />
                  <span>{demoState === "before" ? "Tap Try it in 10 seconds" : "Transformation complete"}</span>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        </section>

        <section className="px-6 py-16 bg-[#f7f4ee]">
          <div className="max-w-6xl mx-auto rounded-[2rem] border border-[#eadfce] bg-white p-6 md:p-10">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={staggerContainer}
            >
              <motion.h2 variants={fadeUp} className="text-3xl md:text-5xl font-bold tracking-tight text-[#17181d]">Why posting keeps slipping</motion.h2>
              <motion.p variants={fadeUp} className="mt-3 text-[#595c66] max-w-2xl">You are not lazy. The process is heavy at the exact moment you need to publish.</motion.p>
              <motion.div variants={staggerContainer} className="mt-7 grid gap-4 md:grid-cols-3">
                {[
                  "You open LinkedIn and freeze on what to post",
                  "A simple thought turns into 30 minutes of rewriting",
                  "You skip one day, then lose momentum for a week",
                ].map((pain) => (
                  <motion.div key={pain} variants={fadeUp} className="rounded-2xl border border-[#ebe1d2] bg-[#fffcf8] p-5">
                    <p className="text-sm text-[#23252c] font-medium">{pain}</p>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </section>

        <section className="px-6 py-16 bg-[#f7f4ee]">
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.35 }}
              variants={staggerContainer}
              className="text-center max-w-3xl mx-auto mb-12"
            >
              <motion.h2 variants={fadeUp} className="text-3xl md:text-5xl font-bold tracking-tight text-[#17181d]">
                How it works
              </motion.h2>
              <motion.p variants={fadeUp} className="mt-4 text-[#4e4e55] leading-relaxed">
                3 simple steps. No overthinking loop.
              </motion.p>
            </motion.div>

            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={staggerContainer}
              className="grid gap-4 md:grid-cols-3"
            >
              {[
                {
                  icon: <FileText className="h-5 w-5" />,
                  title: "1. Type 1-2 messy lines",
                  body: "No prompt engineering. Just type what happened.",
                },
                {
                  icon: <Sparkles className="h-5 w-5" />,
                  title: "2. PostAura structures in your voice",
                  body: "Turns rough thought into a clean, human LinkedIn format.",
                },
                {
                  icon: <Copy className="h-5 w-5" />,
                  title: "3. Copy -> Paste -> Post",
                  body: "One clean output you can publish immediately.",
                },
              ].map((feature) => (
                <motion.div
                  key={feature.title}
                  variants={fadeUp}
                  whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                  className="rounded-2xl border border-[#e4ded3] bg-white p-5 shadow-[0_10px_28px_-20px_rgba(0,0,0,0.25)] relative"
                >
                  <div className="mb-4 w-10 h-10 rounded-xl bg-[#f9efe4] text-[#d4522a] flex items-center justify-center">
                    {feature.icon}
                  </div>
                  <h3 className="text-lg font-semibold text-[#17181d] mb-2">{feature.title}</h3>
                  <p className="text-sm text-[#5b5b63] leading-relaxed">{feature.body}</p>
                  <span className="hidden md:inline-flex absolute -right-4 top-1/2 -translate-y-1/2 text-[#d6ccbf]"><ChevronRight className="h-5 w-5" /></span>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        <section className="px-6 py-20 bg-gradient-to-b from-[#f7f4ee] via-[#fef9f2] to-[#f7f4ee]">
          <div className="max-w-7xl mx-auto">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.3 }}
              variants={staggerContainer}
              className="text-center mb-16"
            >
              <motion.p variants={fadeUp} className="text-[11px] uppercase tracking-[0.14em] text-[#f97316] font-semibold">Real transformations</motion.p>
              <motion.h2 variants={fadeUp} className="text-4xl md:text-6xl font-bold tracking-tight text-[#17181d] mt-3">
                Write once
                <br />
                <span className="relative">
                  be remembered
                  <span className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-[#f97316]/60 via-[#f97316] to-[#f97316]/60 rounded-full"></span>
                </span>
              </motion.h2>
              <motion.p variants={fadeUp} className="mt-6 text-lg text-[#595c66] max-w-3xl mx-auto">One thought. One tap. From messy to memorable. Every transformation proves it.</motion.p>
            </motion.div>

            {/* Main Transformation Cards */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
              variants={staggerContainer}
              className="grid gap-6 md:gap-8 mb-8"
            >
              {[
                {
                  icon: "⚡",
                  title: "The Designer's Block",
                  before: "Spent 2 hours fixing onboarding confusion today.",
                  beforeColor: "from-red-50 to-orange-50",
                  after: "I spent two hours on onboarding today, and the issue was not design quality. It was decision overload. We removed three choices and activation jumped immediately. Simpler is harder, but it wins. #ProductDesign",
                  afterColor: "from-emerald-50 to-teal-50",
                },
                {
                  icon: "🎯",
                  title: "The Career Moment",
                  before: "A recruiter asked for my portfolio and I froze.",
                  beforeColor: "from-amber-50 to-yellow-50",
                  after: "A recruiter asked for my portfolio today, and I realized I had no clear narrative. Skills mean nothing if your story is scattered. This week: rebuilding my portfolio around outcomes. #CareerGrowth",
                  afterColor: "from-blue-50 to-cyan-50",
                },
                {
                  icon: "💔",
                  title: "The Startup Reality",
                  before: "Our first paying user churned in 4 days.",
                  beforeColor: "from-red-50 to-pink-50",
                  after: "Our first paying user churned in four days. Not because of features—because onboarding felt heavy. We're rebuilding the experience before adding anything new. That's what matters. #StartupLessons",
                  afterColor: "from-orange-50 to-amber-50",
                },
              ].map((item, index) => (
                <motion.div
                  key={`transform-${index}`}
                  variants={fadeUp}
                  className="group relative"
                >
                  <div className="grid md:grid-cols-2 gap-4 md:gap-6">
                    {/* BEFORE */}
                    <motion.div
                      whileHover={{ scale: shouldReduceMotion ? 1 : 1.02, y: shouldReduceMotion ? 0 : -4 }}
                      className="rounded-2xl border-2 border-[#e5dccf] bg-gradient-to-br overflow-hidden shadow-md hover:shadow-lg transition-shadow"
                    >
                      <div className={`bg-gradient-to-br ${item.beforeColor} h-24 flex items-center justify-center text-4xl`}>
                        {item.icon}
                      </div>
                      <div className="p-5 bg-white">
                        <div className="inline-flex items-center gap-2 mb-3">
                          <div className="w-2 h-2 rounded-full bg-[#e5757b]"></div>
                          <p className="text-[10px] uppercase tracking-[0.12em] font-bold text-[#e5757b]">Before</p>
                        </div>
                        <p className="text-base font-semibold text-[#22242b] leading-snug">{item.before}</p>
                      </div>
                    </motion.div>

                    {/* AFTER */}
                    <motion.div
                      whileHover={{ scale: shouldReduceMotion ? 1 : 1.02, y: shouldReduceMotion ? 0 : -4 }}
                      className="rounded-2xl border-2 border-[#c5e7d6] bg-gradient-to-br overflow-hidden shadow-md hover:shadow-lg transition-shadow"
                    >
                      <div className={`bg-gradient-to-br ${item.afterColor} h-24 flex items-center justify-center text-4xl`}>
                        ✨
                      </div>
                      <div className="p-5 bg-white">
                        <div className="inline-flex items-center gap-2 mb-3">
                          <div className="w-2 h-2 rounded-full bg-[#10b981]"></div>
                          <p className="text-[10px] uppercase tracking-[0.12em] font-bold text-[#10b981]">After</p>
                        </div>
                        <p className="text-sm text-[#2e4f63] leading-relaxed">{item.after}</p>
                      </div>
                    </motion.div>
                  </div>
                </motion.div>
              ))}
            </motion.div>

            {/* Creator Proof Section */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={staggerContainer}
              className="mt-16 pt-12 border-t-2 border-[#e5dccf]"
            >
              <motion.div variants={fadeUp} className="text-center mb-8">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#f97316] font-semibold">Creator proof</p>
                <h3 className="text-2xl md:text-3xl font-bold text-[#17181d] mt-2">Who's already writing once, being remembered</h3>
              </motion.div>

              <motion.div variants={staggerContainer} className="grid md:grid-cols-2 gap-6">
                {[
                  {
                    avatar: "A",
                    name: "Ankit",
                    role: "Product Designer",
                    quote: "I stopped skipping days because I no longer start from a blank page.",
                    proof: "Creator-submitted screenshot",
                    gradient: "from-blue-100 to-cyan-100",
                  },
                  {
                    avatar: "R",
                    name: "Riya",
                    role: "Student Founder",
                    quote: "My rough notes now turn into posts that still sound like me.",
                    proof: "Internal product test",
                    gradient: "from-orange-100 to-amber-100",
                  },
                ].map((creator) => (
                  <motion.div
                    key={creator.name}
                    variants={fadeUp}
                    className="rounded-2xl border-2 border-[#e5dccf] bg-white p-6 hover:border-[#f97316]/30 transition-colors"
                  >
                    <div className="flex items-start gap-4">
                      <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${creator.gradient} flex items-center justify-center font-bold text-lg text-white flex-shrink-0`}>
                        {creator.avatar}
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-[#17181d]">{creator.name}</p>
                        <p className="text-xs text-[#595c66]">{creator.role}</p>
                        <blockquote className="mt-3 text-sm text-[#20222a] italic border-l-3 border-[#f97316] pl-3">
                          "{creator.quote}"
                        </blockquote>
                        <p className="mt-3 text-xs uppercase tracking-[0.1em] text-[#0c5f8e] font-medium">{creator.proof}</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </section>

        <section className="px-6 py-16 bg-[#f7f4ee]">
          <div className="max-w-6xl mx-auto rounded-[2rem] border border-[#e3d8c9] bg-white p-7 md:p-10 shadow-[0_25px_80px_-60px_rgba(8,16,32,0.45)]">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.35 }}
              variants={staggerContainer}
              className="space-y-5"
            >
              <motion.p variants={fadeUp} className="text-[11px] uppercase tracking-[0.12em] text-[#7b6f60]">Why not just use ChatGPT?</motion.p>

              <motion.div variants={staggerContainer} className="grid md:grid-cols-2 gap-4">
                <motion.div variants={fadeUp} className="rounded-2xl border border-[#eadfce] bg-[#f9f6f1] p-5">
                  <h3 className="text-xl font-semibold text-[#1f232d]">ChatGPT</h3>
                  <ul className="mt-3 space-y-2 text-sm text-[#5e636e]">
                    <li>Generic output unless you keep prompting</li>
                    <li>Prompt-heavy workflow</li>
                    <li>Hard to keep your exact tone daily</li>
                  </ul>
                </motion.div>

                <motion.div variants={fadeUp} className="rounded-2xl border border-[#d6e6f2] bg-[#f2f9ff] p-5">
                  <h3 className="text-xl font-semibold text-[#122b3f]">PostAura</h3>
                  <ul className="mt-3 space-y-2 text-sm text-[#36566b]">
                    <li>Starts from 1-2 messy lines</li>
                    <li>Instant ready-to-post transformation</li>
                    <li>Voice-matched output built for daily consistency</li>
                  </ul>
                </motion.div>
              </motion.div>

              <motion.p variants={fadeUp} className="text-center text-lg md:text-2xl font-semibold text-[#182634] pt-2">
                ChatGPT helps you write. PostAura makes you post.
              </motion.p>
            </motion.div>
          </div>
        </section>

        <section className="px-6 pt-16 pb-20 bg-[#f7f4ee]">
          <div className="max-w-5xl mx-auto rounded-[2rem] border border-white/10 bg-[#10131b] p-8 md:p-12 text-center shadow-2xl">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.35 }}
              variants={staggerContainer}
              className="space-y-4"
            >
              <motion.div variants={fadeUp} className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-[#c5b8a6]">
                <Sparkles className="h-4 w-4 text-[#ffd2a8]" />
                Fastest way to stop skipping
              </motion.div>

              <motion.h2 variants={fadeUp} className="text-3xl md:text-5xl font-semibold text-[#f5f3ee] leading-tight">
                Still thinking what to post?
                <br />
                Drop 1–2 messy lines. That's enough.
              </motion.h2>

              <motion.p variants={fadeUp} className="text-[#bcae9d] max-w-2xl mx-auto">
                No thinking required. No perfection needed. Just start.
              </motion.p>

              <motion.div variants={fadeUp}>
                <Button
                  onClick={handleSignIn}
                  size="lg"
                  className="rounded-full h-12 px-8 text-base bg-[#f97316] text-white hover:bg-[#fb8a35]"
                  disabled={isSigningIn}
                >
                  {isSigningIn ? "Redirecting..." : "Try it in 10 seconds"}
                </Button>
              </motion.div>

              <motion.p variants={fadeUp} className="text-[#9d8d7a] text-sm">
                No prompts. No overthinking.
              </motion.p>

              <motion.p variants={fadeUp} className="text-[#7a6d60] text-xs uppercase tracking-[0.08em] font-semibold">
                Free. No signup needed.
              </motion.p>
            </motion.div>
          </div>
        </section>

        <footer className="border-t border-[#e4ddd2] py-10 px-6 bg-[#f7f4ee]">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-[#17181d]">
              <Linkedin className="h-4 w-4 text-[#f97316]" />
              <span className="font-semibold">PostAura</span>
            </div>
            <p className="text-sm text-[#696970] text-center">Built for effortless daily LinkedIn consistency.</p>
            <a href="mailto:raia40094@gmail.com" className="inline-flex items-center gap-2 text-sm text-[#4e4e55] hover:text-[#f97316] transition-colors">
              <Mail className="h-4 w-4" />
              raia40094@gmail.com
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
