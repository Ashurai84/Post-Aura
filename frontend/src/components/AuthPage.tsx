import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  ArrowRight,
  Shield,
  Edit3,
  Sparkles,
  BarChart2,
  Folder,
  Calendar,
  Copy,
  Scissors,
  Wand2,
  Users,
  CheckCircle2,
} from "lucide-react";
import { sendPasswordResetEmail } from "firebase/auth";
import {
  auth,
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  handleRedirectResult,
} from "../firebase";

export type AuthMode = "login" | "register" | "forgot-password";

export interface AuthPageProps {
  mode?: AuthMode;
}

export function AuthPage({ mode: propMode }: AuthPageProps = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  // Determine current auth mode from prop or URL pathname
  const currentMode: AuthMode =
    propMode ||
    (location.pathname === "/register" || location.pathname === "/signup"
      ? "register"
      : location.pathname === "/forgot-password"
        ? "forgot-password"
        : "login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const consentRef = useRef<HTMLInputElement>(null);

  const CONSENT_ERROR_MSG =
    "Please agree to the Terms and Privacy Policy and confirm you are 18 or older.";

  // Clear errors and reset state when route/mode changes
  useEffect(() => {
    setError(null);
    setResetSent(false);
    setAcceptedTerms(false);
  }, [currentMode]);

  // Authentication redirect listener for OAuth / persisting session
  useEffect(() => {
    let isMounted = true;
    handleRedirectResult()
      .then((user) => {
        if (isMounted && (user || auth.currentUser)) {
          navigate("/dashboard", { replace: true });
        }
      })
      .catch(() => { });

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  // Google Sign-In
  const handleGoogleSignIn = async () => {
    if (isLoading) return;
    if (currentMode === "register" && !acceptedTerms) {
      setError(CONSENT_ERROR_MSG);
      consentRef.current?.focus();
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      navigate("/dashboard", { replace: true });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (
        code !== "auth/popup-closed-by-user" &&
        code !== "auth/cancelled-popup-request"
      ) {
        setError("Google authentication could not be completed. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Password Reset Flow
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    if (!email.trim()) {
      setError("Please enter your email to receive a password reset link.");
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetSent(true);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/user-not-found") {
        setError("No account found with this email address.");
      } else if (code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else {
        setError("Unable to send reset email. Please try again later.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Email / Password submission for login & register
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    if (currentMode === "register" && !acceptedTerms) {
      setError(CONSENT_ERROR_MSG);
      consentRef.current?.focus();
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      if (currentMode === "register") {
        if (password.length < 6) {
          setError("Password must be at least 6 characters.");
          setIsLoading(false);
          return;
        }
        const defaultName = name.trim() || email.split("@")[0];
        await signUpWithEmail(email.trim(), password, defaultName);
      } else {
        await signInWithEmail(email.trim(), password);
      }
      navigate("/dashboard", { replace: true });
    } catch (err: unknown) {
      const errorObj = err as { code?: string; message?: string };
      if (errorObj.code === "auth/user-not-found") {
        setError("No account found with this email. You can create one below.");
      } else if (
        errorObj.code === "auth/wrong-password" ||
        errorObj.code === "auth/invalid-credential"
      ) {
        setError("Invalid email or password. Please verify your credentials.");
      } else if (errorObj.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (errorObj.code === "auth/email-already-in-use") {
        setError("This email is already registered. Please sign in instead.");
      } else if (errorObj.code === "auth/weak-password") {
        setError("Password is too weak. Please use at least 6 characters.");
      } else {
        setError(
          currentMode === "register"
            ? "Account creation failed. Please try again."
            : "Sign-in failed. Please try again."
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isConsentError = error === CONSENT_ERROR_MSG;
  const isEmailError = Boolean(
    !isConsentError &&
    error &&
    (error.toLowerCase().includes("email") || error.toLowerCase().includes("account"))
  );
  const isPasswordError = Boolean(
    !isConsentError && error && error.toLowerCase().includes("password")
  );
  const isGeneralError = Boolean(
    error && !isConsentError && !isEmailError && !isPasswordError
  );

  // Animation variants
  const fadeUp = {
    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 16 },
    visible: (custom: number = 0) => ({
      opacity: 1,
      y: 0,
      transition: {
        duration: shouldReduceMotion ? 0 : 0.6,
        delay: shouldReduceMotion ? 0 : custom * 0.1,
        ease: [0.16, 1, 0.3, 1] as const,
      },
    }),
  };

  const nodeVariant = (delay: number) => ({
    hidden: { opacity: 0, scale: 0.5 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: {
        duration: shouldReduceMotion ? 0 : 0.4,
        delay: shouldReduceMotion ? 0 : delay,
      },
    },
  });

  return (
    <div className="min-h-screen w-full bg-[#0C0A09] text-[#F5F5F4] flex flex-col justify-between selection:bg-[#EA541C]/25 selection:text-[#F5F5F4] antialiased relative overflow-x-hidden font-sans">
      {/* Ambient background lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/4 w-[650px] h-[450px] rounded-full bg-[#EA541C]/[0.035] blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 right-1/4 w-[450px] h-[450px] rounded-full bg-[#EA541C]/[0.025] blur-[120px]"
      />

      {/* Decorative Aura Contour Waves on top left */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute top-[-30px] left-[-30px] w-[500px] h-[360px] opacity-15 overflow-visible select-none"
        viewBox="0 0 500 360"
        fill="none"
      >
        <path
          d="M 0 70 C 140 100, 240 60, 380 160 C 440 200, 470 280, 500 320"
          stroke="#EA541C"
          strokeWidth="0.8"
          strokeDasharray="4 4"
        />
        <path
          d="M 0 100 C 160 130, 260 80, 400 190 C 450 230, 480 300, 500 350"
          stroke="#EA541C"
          strokeWidth="0.8"
        />
        <path
          d="M 0 130 C 180 150, 280 110, 420 220 C 470 260, 490 320, 500 380"
          stroke="#EA541C"
          strokeWidth="0.8"
          strokeDasharray="3 3"
        />
      </svg>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* 1. BRAND HEADER                                              */}
      {/* (Product/Pricing/Blog removed; unobtrusive Back link present) */}
      {/* ──────────────────────────────────────────────────────────── */}
      <header className="w-full relative z-20 border-b border-stone-900/60">
        <div className="max-w-[1400px] mx-auto px-6 sm:px-10 py-5 flex items-center justify-between">
          {/* Logo with Orange 'P' badge */}
          <Link to="/" className="flex items-center gap-3 select-none group">
            <div className="w-8 h-8 rounded-full bg-[#EA541C] flex items-center justify-center shadow-[0_2px_12px_rgba(234,84,28,0.4)] transition-transform group-hover:scale-105">
              <span className="font-serif italic font-bold text-white text-[16px] leading-none">
                P
              </span>
            </div>
            <div className="font-serif text-[23px] tracking-tight leading-none text-[#F5F5F4]">
              <span>Post</span>
              <span className="text-[#EA541C]">Aura</span>
            </div>
          </Link>

          {/* Unobtrusive Back to homepage link */}
          <Link
            to="/"
            className="text-[13px] font-sans text-stone-400 hover:text-stone-200 transition-colors flex items-center gap-1.5"
          >
            ← Back to homepage
          </Link>
        </div>
      </header>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* 2. MAIN TWO-COLUMN CONTENT                                   */}
      {/* ──────────────────────────────────────────────────────────── */}
      <main className="max-w-[1400px] mx-auto w-full px-6 sm:px-10 py-8 lg:py-12 flex-1 flex flex-col justify-center relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-14 items-center relative">
          {/* ────────────────────────────────────────────────────────── */}
          {/* LEFT COLUMN: HERO, BENEFIT PILLS, AND MAC APP PREVIEW       */}
          {/* (On mobile: order-2, sitting beneath the login card)       */}
          {/* ────────────────────────────────────────────────────────── */}
          <div className="lg:col-span-7 order-2 lg:order-1 flex flex-col justify-center relative">
            {/* Eyebrow */}
            <motion.div
              custom={0}
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              className="text-[11px] font-mono tracking-[0.2em] uppercase text-[#EA541C] font-semibold mb-3.5 select-none"
            >
              YOUR IDEAS. YOUR NEXT OPPORTUNITY.
            </motion.div>

            {/* Headline */}
            <motion.h1
              custom={1}
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              className="font-serif text-[38px] sm:text-[46px] xl:text-[52px] leading-[1.08] tracking-tight text-[#F5F5F4]"
            >
              Your next opportunity <br />
              <span className="italic text-[#EA541C]">is waiting in your ideas.</span>
            </motion.h1>

            {/* Supporting text */}
            <motion.p
              custom={2}
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              className="mt-3.5 text-[15px] sm:text-[16px] text-stone-400 font-sans font-light leading-relaxed max-w-xl"
            >
              Capture your thoughts, shape your writing, and return to a consistent publishing rhythm — all in one focused workspace.
            </motion.p>

            {/* Benefit Indicators */}
            <motion.div
              custom={3}
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              className="mt-6 flex flex-wrap items-center gap-3 sm:gap-4"
            >
              {/* Pillar 1 */}
              <div className="px-3.5 py-2 rounded-full bg-[#161311] border border-[#2B2420] flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[#2A1E18] flex items-center justify-center text-[#EA541C]">
                  <Edit3 className="w-3.5 h-3.5" />
                </div>
                <div className="text-[11px] font-sans text-stone-200 leading-tight">
                  <div>Your ideas,</div>
                  <div className="text-stone-400">in one place.</div>
                </div>
              </div>

              {/* Pillar 2 */}
              <div className="px-3.5 py-2 rounded-full bg-[#161311] border border-[#2B2420] flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[#2A1E18] flex items-center justify-center text-[#EA541C]">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="text-[11px] font-sans text-stone-200 leading-tight">
                  <div>Clear, structured</div>
                  <div className="text-stone-400">drafts.</div>
                </div>
              </div>

              {/* Pillar 3 */}
              <div className="px-3.5 py-2 rounded-full bg-[#161311] border border-[#2B2420] flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[#2A1E18] flex items-center justify-center text-[#EA541C]">
                  <BarChart2 className="w-3.5 h-3.5" />
                </div>
                <div className="text-[11px] font-sans text-stone-200 leading-tight">
                  <div>Publishing</div>
                  <div className="text-stone-400">on your terms.</div>
                </div>
              </div>
            </motion.div>

            {/* ─── Real Product Preview: PostAura Mac Window ─── */}
            <motion.div
              custom={4}
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              className="mt-8 rounded-[16px] bg-[#141210] border border-stone-800/80 shadow-2xl overflow-hidden relative"
            >
              {/* Window Title Bar */}
              <div className="px-4 py-2.5 bg-[#171412] border-b border-[#24201D] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
                  </div>
                  <span className="font-serif italic text-stone-400 text-[12px] ml-2 select-none">
                    PostAura
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-mono text-stone-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Interactive Workspace Preview</span>
                </div>
              </div>

              {/* Window Body: Sidebar + 2 Editor Panels */}
              <div className="flex flex-col sm:flex-row">
                {/* Mini Sidebar */}
                <div className="w-full sm:w-[130px] bg-[#110F0D] border-b sm:border-b-0 sm:border-r border-[#24201D] p-3 flex flex-row sm:flex-col justify-between shrink-0">
                  <div className="space-y-1 w-full flex flex-row sm:flex-col gap-1 sm:gap-0">
                    <div className="px-2.5 py-1.5 rounded-[6px] bg-[#2A1E18] text-[#F5F5F4] border border-[#3E2B22] text-[11px] font-medium flex items-center gap-2">
                      <Edit3 className="w-3.5 h-3.5 text-[#EA541C]" />
                      <span>Write</span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[6px] text-stone-400 hover:text-stone-200 text-[11px] flex items-center gap-2 transition-colors cursor-default">
                      <Folder className="w-3.5 h-3.5" />
                      <span>Library</span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[6px] text-stone-400 hover:text-stone-200 text-[11px] flex items-center gap-2 transition-colors cursor-default">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Calendar</span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-[6px] text-stone-400 hover:text-stone-200 text-[11px] flex items-center gap-2 transition-colors cursor-default">
                      <BarChart2 className="w-3.5 h-3.5" />
                      <span>Analytics</span>
                    </div>
                  </div>

                  {/* User Profile Tag */}
                  <div className="hidden sm:flex items-center gap-2 pt-3 border-t border-[#24201D] mt-4">
                    <div className="w-6 h-6 rounded-full bg-[#EA541C] text-white flex items-center justify-center font-bold text-[9px]">
                      CR
                    </div>
                    <div className="text-[10px] leading-tight overflow-hidden">
                      <div className="text-stone-200 font-medium truncate">Creator</div>
                      <div className="text-stone-400 text-[9px]">Free Plan</div>
                    </div>
                  </div>
                </div>

                {/* Workspace Panels (Raw Thought → Transformed Draft) */}
                <div className="flex-1 p-4 grid grid-cols-1 md:grid-cols-2 gap-3 items-center relative bg-[#141210]">
                  {/* Panel 1: 1. YOUR THOUGHT */}
                  <div className="flex flex-col h-full justify-between">
                    <div className="text-[10px] font-mono text-stone-400 uppercase tracking-wider mb-2">
                      1. YOUR THOUGHT
                    </div>
                    <div className="p-3.5 rounded-[8px] bg-[#181614] border border-[#262220] flex-1 flex flex-col justify-between">
                      <p className="font-mono text-[11px] text-stone-200 leading-relaxed font-light">
                        I spent 3 weeks building our MVP with 0 users. It was exhausting but I learned a lot about focus, product, and consistency.
                        <span className="inline-block w-1.5 h-3.5 bg-[#EA541C] ml-1 animate-pulse align-middle" />
                      </p>
                      <div className="text-right text-[10px] font-mono text-stone-400 mt-3">
                        120/1000
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-[4px] bg-[#221E1C] border border-[#332C28] text-[10px] font-mono text-stone-400">
                        mvp +
                      </span>
                      <span className="px-2 py-0.5 rounded-[4px] bg-[#221E1C] border border-[#332C28] text-[10px] font-mono text-stone-400">
                        learning +
                      </span>
                      <span className="px-2 py-0.5 rounded-[4px] bg-[#221E1C] border border-[#332C28] text-[10px] font-mono text-stone-400">
                        consistency +
                      </span>
                    </div>
                  </div>

                  {/* Center transition arrow connector */}
                  <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
                    <div className="w-7 h-7 rounded-full bg-[#EA541C] text-white flex items-center justify-center shadow-[0_0_16px_rgba(234,84,28,0.7)] transition-transform hover:scale-110">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Panel 2: 2. STRUCTURED DRAFT */}
                  <div className="flex flex-col h-full justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono text-stone-400 uppercase tracking-wider">
                        2. STRUCTURED DRAFT
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#26201D] border border-[#382F2A] text-[9px] font-sans text-stone-300">
                        My Voice ▾
                      </span>
                    </div>
                    <div className="p-3.5 rounded-[8px] bg-[#181614] border border-[#262220] flex-1 text-[11px] font-sans leading-relaxed space-y-1.5">
                      <div className="flex items-center gap-1.5 text-stone-100 font-semibold text-[11px] leading-tight">
                        <Sparkles className="w-3 h-3 text-[#EA541C] shrink-0" />
                        <span>3 underrated lessons from building our MVP (with 0 users)</span>
                      </div>
                      <p className="text-stone-300 font-light pt-1">
                        I spent 3 weeks building our MVP with no users. It was exhausting, but it taught me:
                      </p>
                      <ul className="text-stone-300 font-light space-y-0.5 pl-2">
                        <li>• Focus beats motivation</li>
                        <li>• Small progress compounds</li>
                        <li>• Real learning comes from doing</li>
                      </ul>
                      <p className="text-stone-400 italic text-[10px]">
                        Here&apos;s what I&apos;d do differently next time...
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-2.5 text-[10px] font-sans text-stone-400">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1 hover:text-stone-200 cursor-default">
                          <Wand2 className="w-3 h-3 text-[#EA541C]" /> Improve
                        </span>
                        <span className="flex items-center gap-1 hover:text-stone-200 cursor-default">
                          <Scissors className="w-3 h-3" /> Shorten
                        </span>
                        <span className="hover:text-stone-200 cursor-default">... More</span>
                      </div>
                      <Copy className="w-3 h-3 text-stone-400 hover:text-stone-200 cursor-default" />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* ────────────────────────────────────────────────────────── */}
          {/* SIGNATURE ANIMATION: THE POSTAURA IDEA PATH                */}
          {/* Swoops gracefully across and floats cleanly above the card */}
          {/* ────────────────────────────────────────────────────────── */}
          <div
            aria-hidden="true"
            className="hidden xl:block absolute right-0 top-[-18px] w-[660px] h-[340px] pointer-events-none z-20 overflow-visible"
          >
            <svg
              className="w-full h-full overflow-visible"
              viewBox="0 0 660 340"
              fill="none"
            >
              {/* Soft glow background path */}
              <path
                d="M 25 240 C 80 210, 110 170, 165 130 C 220 90, 270 45, 360 35 C 440 25, 530 28, 615 30"
                stroke="#EA541C"
                strokeWidth="7"
                strokeOpacity="0.14"
                fill="none"
              />
              {/* Animated glowing Idea Path */}
              <motion.path
                d="M 25 240 C 80 210, 110 170, 165 130 C 220 90, 270 45, 360 35 C 440 25, 530 28, 615 30"
                stroke="#EA541C"
                strokeWidth="2.5"
                strokeOpacity="0.88"
                fill="none"
                initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: shouldReduceMotion ? 0 : 1.4, ease: "easeInOut" }}
                filter="drop-shadow(0 0 10px rgba(234,84,28,0.75))"
              />

              {/* Sequential Glowing Nodes along path */}
              {/* 1. Ideas Node */}
              <motion.circle
                cx="25"
                cy="240"
                r="4"
                fill="#EA541C"
                variants={nodeVariant(0.1)}
                initial="hidden"
                animate="visible"
              />
              <circle cx="25" cy="240" r="8" fill="#EA541C" fillOpacity="0.25" />

              {/* 2. Structure Node */}
              <motion.circle
                cx="110"
                cy="175"
                r="3.5"
                fill="#EA541C"
                variants={nodeVariant(0.35)}
                initial="hidden"
                animate="visible"
              />

              {/* 3. Polish Node */}
              <motion.circle
                cx="195"
                cy="110"
                r="4"
                fill="#EA541C"
                variants={nodeVariant(0.6)}
                initial="hidden"
                animate="visible"
              />
              <circle cx="195" cy="110" r="7" fill="#EA541C" fillOpacity="0.25" />

              {/* 4. Schedule Node */}
              <motion.circle
                cx="330"
                cy="38"
                r="4"
                fill="#EA541C"
                variants={nodeVariant(0.85)}
                initial="hidden"
                animate="visible"
              />
              <circle cx="330" cy="38" r="8" fill="#EA541C" fillOpacity="0.25" />

              {/* 5. Intermediate Node */}
              <motion.circle
                cx="460"
                cy="28"
                r="3.5"
                fill="#EA541C"
                variants={nodeVariant(1.05)}
                initial="hidden"
                animate="visible"
              />
              <circle cx="460" cy="28" r="7" fill="#EA541C" fillOpacity="0.25" />

              {/* 6. Terminal Node before publish */}
              <motion.circle
                cx="580"
                cy="30"
                r="4"
                fill="#EA541C"
                variants={nodeVariant(1.15)}
                initial="hidden"
                animate="visible"
              />
              <circle cx="580" cy="30" r="7" fill="#EA541C" fillOpacity="0.25" />
            </svg>

            {/* Labels along the path */}
            <motion.span
              variants={nodeVariant(0.15)}
              initial="hidden"
              animate="visible"
              className="absolute left-[38px] top-[220px] font-serif italic text-[14px] text-[#EA541C]/85 select-none"
            >
              Ideas
            </motion.span>

            <motion.span
              variants={nodeVariant(0.4)}
              initial="hidden"
              animate="visible"
              className="absolute left-[122px] top-[155px] font-serif italic text-[13px] text-[#EA541C]/85 select-none"
            >
              Structure
            </motion.span>

            <motion.span
              variants={nodeVariant(0.65)}
              initial="hidden"
              animate="visible"
              className="absolute left-[208px] top-[90px] font-serif italic text-[14px] text-[#EA541C] select-none"
            >
              Polish
            </motion.span>

            <motion.span
              variants={nodeVariant(0.9)}
              initial="hidden"
              animate="visible"
              className="absolute left-[310px] top-[10px] font-serif italic text-[14px] text-[#EA541C] select-none"
            >
              Schedule
            </motion.span>

            <motion.span
              variants={nodeVariant(1.15)}
              initial="hidden"
              animate="visible"
              className="absolute right-[56px] top-[4px] font-serif italic text-[16px] text-[#EA541C] select-none"
            >
              Publish
            </motion.span>

            {/* LinkedIn Logo badge at path end */}
            <motion.div
              variants={nodeVariant(1.2)}
              initial="hidden"
              animate="visible"
              className="absolute right-[10px] top-[14px] w-8 h-8 rounded-[8px] bg-[#EA541C] flex items-center justify-center text-white font-bold text-sm shadow-[0_0_18px_rgba(234,84,28,0.7)]"
            >
              in
            </motion.div>
          </div>

          {/* ────────────────────────────────────────────────────────── */}
          {/* RIGHT COLUMN: FOCUSED AUTH CARD (LOGIN / REGISTER / RESET) */}
          {/* (On mobile: order-1, appearing first on the screen)        */}
          {/* ────────────────────────────────────────────────────────── */}
          <div className="lg:col-span-5 order-1 lg:order-2 flex justify-center lg:justify-end relative z-10">
            <motion.div
              custom={2}
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              className="w-full max-w-[430px] rounded-[24px] bg-[#141210]/95 border border-stone-800/80 p-8 sm:p-10 shadow-2xl relative backdrop-blur-md"
            >
              {/* PostAura Wordmark */}
              <div className="font-serif text-[24px] tracking-tight text-[#F5F5F4] select-none">
                <span>Post</span>
                <span className="text-[#EA541C]">Aura</span>
              </div>

              {/* Card Headline & Subtitle */}
              {currentMode === "forgot-password" ? (
                <>
                  <h2 className="font-serif text-[28px] sm:text-[30px] font-normal tracking-tight text-[#F5F5F4] leading-tight mt-4">
                    Reset your password.
                  </h2>
                  <p className="mt-2 text-[13px] font-sans font-light text-stone-400 leading-relaxed">
                    Enter your email address and we&apos;ll send you instructions to reset your password.
                  </p>
                </>
              ) : currentMode === "register" ? (
                <>
                  <h2 className="font-serif text-[28px] sm:text-[30px] font-normal tracking-tight text-[#F5F5F4] leading-tight mt-4">
                    Create your account.
                  </h2>
                  <p className="mt-2 text-[13px] font-sans font-light text-stone-400 leading-relaxed">
                    Start turning your thinking into consistent publishing momentum.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-serif text-[28px] sm:text-[30px] font-normal tracking-tight text-[#F5F5F4] leading-tight mt-4">
                    Welcome back.
                  </h2>
                  <p className="mt-2 text-[13px] font-sans font-light text-stone-400 leading-relaxed">
                    Pick up where your next great idea begins.
                  </p>
                </>
              )}

              {/* ─── Mode 1: Forgot Password Flow ─── */}
              {currentMode === "forgot-password" ? (
                <div className="mt-6">
                  {resetSent ? (
                    <div className="p-4 rounded-[8px] bg-emerald-950/30 border border-emerald-800/50 text-emerald-200 text-sm space-y-2">
                      <div className="flex items-center gap-2 font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Reset link sent</span>
                      </div>
                      <p className="text-xs text-emerald-300 font-light leading-relaxed">
                        We sent a password reset link to <strong className="text-emerald-100">{email}</strong>. Check your inbox and follow the link.
                      </p>
                      <Link
                        to="/login"
                        className="mt-3 text-xs text-[#EA541C] hover:underline font-medium inline-block"
                      >
                        Return to sign in
                      </Link>
                    </div>
                  ) : (
                    <form onSubmit={handlePasswordReset} className="space-y-4">
                      {isGeneralError && (
                        <div
                          role="alert"
                          className="text-xs font-sans text-rose-300 bg-rose-950/25 border border-rose-900/40 rounded-[6px] px-3 py-2 flex items-start gap-2"
                        >
                          <span className="text-rose-400 select-none">!</span>
                          <span>{error}</span>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="reset-email"
                          className="block font-sans font-normal text-[12px] text-stone-300 mb-1.5"
                        >
                          Email
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="reset-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (error) setError(null);
                            }}
                            disabled={isLoading}
                            placeholder="name@example.com"
                            className="w-full h-10 bg-[#181614] border border-stone-800 focus:border-[#EA541C] rounded-[8px] pl-10 pr-3 text-[14px] font-sans text-[#F5F5F4] placeholder:text-stone-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C] transition-colors"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full h-11 bg-[#EA541C] hover:bg-[#d64713] active:bg-[#bf3d0e] text-white font-sans font-medium text-[15px] rounded-[8px] transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 shadow-lg mt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C]"
                      >
                        {isLoading ? "Sending link..." : "Send reset link"}
                      </button>

                      <div className="text-center mt-3">
                        <Link
                          to="/login"
                          className="text-xs text-stone-400 hover:text-stone-200 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C]"
                        >
                          Cancel and return to sign in
                        </Link>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                /* ─── Mode 2 & 3: Login and Register Flows ─── */
                <>
                  {/* Continue / Sign up with Google */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isLoading}
                    className="w-full h-11 bg-[#F0ECE4] hover:bg-[#F8F5EE] active:bg-[#E8E2D8] text-[#18181B] font-sans font-medium text-[14px] rounded-[8px] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm mt-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C]"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <path
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        fill="#4285F4"
                      />
                      <path
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        fill="#34A853"
                      />
                      <path
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        fill="#FBBC05"
                      />
                      <path
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        fill="#EA4335"
                      />
                    </svg>
                    <span>{currentMode === "register" ? "Sign up with Google" : "Continue with Google"}</span>
                  </button>

                  {/* Divider */}
                  <div className="flex items-center gap-3 my-5">
                    <div className="flex-1 h-[1px] bg-stone-800" />
                    <span className="font-sans font-light text-[12px] text-stone-400">
                      or
                    </span>
                    <div className="flex-1 h-[1px] bg-stone-800" />
                  </div>

                  {/* General Error Alert */}
                  {isGeneralError && (
                    <div
                      role="alert"
                      aria-live="assertive"
                      className="mb-4 text-xs font-sans text-rose-300 bg-rose-950/25 border border-rose-900/40 rounded-[6px] px-3 py-2 flex items-start gap-2"
                    >
                      <span className="text-rose-400 select-none">!</span>
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Form */}
                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    {/* Full Name Field (Register Mode Only) */}
                    {currentMode === "register" && (
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="block font-sans font-normal text-[12px] text-stone-300 mb-1.5"
                        >
                          Full name
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="auth-name"
                            name="name"
                            type="text"
                            autoComplete="name"
                            value={name}
                            onChange={(e) => {
                              setName(e.target.value);
                              if (error) setError(null);
                            }}
                            disabled={isLoading}
                            placeholder="Alex Morgan"
                            className="w-full h-10 bg-[#181614] border border-stone-800 focus:border-[#EA541C] rounded-[8px] pl-10 pr-3 text-[14px] font-sans text-[#F5F5F4] placeholder:text-stone-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C] transition-colors disabled:opacity-50"
                          />
                        </div>
                      </div>
                    )}

                    {/* Email Field with Mail Icon */}
                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block font-sans font-normal text-[12px] text-stone-300 mb-1.5"
                      >
                        Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                        <input
                          id="auth-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError(null);
                          }}
                          disabled={isLoading}
                          placeholder="name@example.com"
                          className="w-full h-10 bg-[#181614] border border-stone-800 focus:border-[#EA541C] rounded-[8px] pl-10 pr-3 text-[14px] font-sans text-[#F5F5F4] placeholder:text-stone-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C] transition-colors disabled:opacity-50"
                        />
                      </div>
                      {isEmailError && (
                        <p role="alert" className="mt-1 text-[12px] font-sans text-rose-400">
                          {error}
                        </p>
                      )}
                    </div>

                    {/* Password Field with Lock & Eye Icons */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="auth-password"
                          className="block font-sans font-normal text-[12px] text-stone-300"
                        >
                          Password
                        </label>
                        {currentMode === "login" && (
                          <Link
                            to="/forgot-password"
                            className="text-[11px] font-sans text-stone-400 hover:text-stone-200 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C]"
                          >
                            Forgot password?
                          </Link>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                        <input
                          id="auth-password"
                          name="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete={currentMode === "register" ? "new-password" : "current-password"}
                          required
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError(null);
                          }}
                          disabled={isLoading}
                          placeholder={currentMode === "register" ? "At least 6 characters" : "••••••••"}
                          className="w-full h-10 bg-[#181614] border border-stone-800 focus:border-[#EA541C] rounded-[8px] pl-10 pr-10 text-[14px] font-sans text-[#F5F5F4] placeholder:text-stone-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C] transition-colors disabled:opacity-50"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          disabled={isLoading}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200 cursor-pointer p-1 bg-transparent border-none rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C]"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {isPasswordError && (
                        <p role="alert" className="mt-1 text-[12px] font-sans text-rose-400">
                          {error}
                        </p>
                      )}
                    </div>

                    {currentMode === "register" && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-start gap-2.5">
                          <input
                            ref={consentRef}
                            id="auth-consent"
                            name="acceptedTerms"
                            type="checkbox"
                            required
                            checked={acceptedTerms}
                            onChange={(e) => {
                              setAcceptedTerms(e.target.checked);
                              if (isConsentError) setError(null);
                            }}
                            disabled={isLoading}
                            aria-invalid={isConsentError}
                            aria-describedby={isConsentError ? "auth-consent-error" : undefined}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border border-stone-700 bg-[#181614] accent-[#EA541C] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C] disabled:opacity-50"
                          />
                          <label
                            htmlFor="auth-consent"
                            className="text-[12px] font-sans text-stone-300 leading-relaxed cursor-pointer"
                          >
                            I agree to the{" "}
                            <Link
                              to="/terms"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#EA541C] underline hover:opacity-90 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C]"
                            >
                              Terms
                            </Link>{" "}
                            and{" "}
                            <Link
                              to="/privacy"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#EA541C] underline hover:opacity-90 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C]"
                            >
                              Privacy Policy
                            </Link>{" "}
                            and confirm I am 18 or older
                          </label>
                        </div>
                        {isConsentError && (
                          <p
                            id="auth-consent-error"
                            role="alert"
                            className="text-[12px] font-sans text-rose-400"
                          >
                            {error}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full h-11 bg-[#EA541C] hover:bg-[#d64713] active:bg-[#bf3d0e] text-white font-sans font-medium text-[15px] rounded-[8px] transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg mt-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA541C]"
                    >
                      {isLoading ? (
                        <span>{currentMode === "register" ? "Creating account..." : "Signing in..."}</span>
                      ) : (
                        <>
                          <span>{currentMode === "register" ? "Create account" : "Sign in"}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Mode Navigation Link */}
                  <div className="text-center mt-5 text-[13px] font-sans text-stone-400">
                    {currentMode === "register" ? (
                      <>
                        Already have an account?{" "}
                        <Link
                          to="/login"
                          className="text-[#EA541C] hover:underline font-medium inline"
                        >
                          Sign in
                        </Link>
                      </>
                    ) : (
                      <>
                        New to PostAura?{" "}
                        <Link
                          to="/register"
                          className="text-[#EA541C] hover:underline font-medium inline"
                        >
                          Create an account.
                        </Link>
                      </>
                    )}
                  </div>

                  {/* Back to Homepage */}
                  <div className="text-center mt-4">
                    <Link
                      to="/"
                      className="text-[12px] font-sans font-light text-stone-400 hover:text-stone-200 transition-colors inline-block"
                    >
                      ← Back to homepage
                    </Link>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        </div>
      </main>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* 3. BOTTOM TRUST STRIP                                        */}
      {/* ──────────────────────────────────────────────────────────── */}
      <footer className="w-full relative z-10 border-t border-stone-900/80 py-6">
        <div className="max-w-[1400px] mx-auto px-6 sm:px-10">
          <div className="text-[10px] font-mono tracking-[0.2em] uppercase text-stone-400 mb-3 text-center sm:text-left select-none">
            TRUSTED WORKSPACE FOR AMBITIOUS PROFESSIONALS
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 text-[12px] font-sans text-stone-400">
            <div className="flex flex-wrap items-center gap-6 sm:gap-8">
              <span className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#EA541C]" />
                Drafts stay private
              </span>
              <span className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-sm bg-[#D95C33] text-white font-bold text-[9px] flex items-center justify-center leading-none">
                  in
                </span>
                Official LinkedIn integration
              </span>
              <span className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-[#EA541C]" />
                You control what gets published
              </span>
              <span className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-[#EA541C]" />
                Built for consistent visibility
              </span>
            </div>
            <div className="font-mono text-[11px] text-stone-400">
              PostAura v2.4
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
