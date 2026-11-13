import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Compass } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { TransformationEngine } from "./TransformationEngine";

interface HeroProps {
  onStart?: () => void;
  isSigningIn?: boolean;
}

export function Hero({ onStart, isSigningIn = false }: HeroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const subheadRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const trustRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion) {
        return;
      }

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.fromTo(
        badgeRef.current,
        { opacity: 0, y: -10 },
        { opacity: 1, y: 0, duration: 0.6, delay: 0.1 }
      )
        .fromTo(
          headlineRef.current,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.8 },
          "-=0.3"
        )
        .fromTo(
          subheadRef.current,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.7 },
          "-=0.5"
        )
        .fromTo(
          ctaRef.current,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.6 },
          "-=0.4"
        )
        .fromTo(
          trustRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.6 },
          "-=0.3"
        );
    },
    { scope: containerRef }
  );

  const scrollToDemo = () => {
    const el = document.getElementById("demo");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section
      ref={containerRef}
      className="relative pt-32 sm:pt-36 lg:pt-40 pb-20 lg:pb-28 bg-[#0C0A09] text-stone-100 overflow-hidden"
    >
      {/* Warm ambient studio glow */}
      <div
        className="absolute top-16 left-1/2 -translate-x-1/2 w-[720px] sm:w-[980px] h-[400px] pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(212, 82, 42, 0.12) 0%, rgba(212, 82, 42, 0.03) 50%, transparent 75%)",
        }}
        aria-hidden="true"
      />

      <div className="max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-16 relative z-10 space-y-16 lg:space-y-20">
        {/* Editorial Value Proposition Block */}
        <div className="max-w-4xl mx-auto text-center space-y-7">
          {/* Eyebrow badge */}
          <div ref={badgeRef} className="inline-block opacity-100">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-900 border border-stone-800 text-xs font-mono font-medium tracking-wider uppercase text-stone-300">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4522A]" />
              The Editorial Workspace for LinkedIn
            </span>
          </div>

          {/* Headline */}
          <h1
            ref={headlineRef}
            className="font-serif font-normal text-4xl sm:text-5xl lg:text-6xl text-stone-100 tracking-tight leading-[1.12]"
          >
            Turn everyday thinking into{" "}
            <span className="italic text-[#D4522A] block sm:inline">
              visible professional authority.
            </span>
          </h1>

          {/* Subtitle */}
          <p
            ref={subheadRef}
            className="text-base sm:text-lg lg:text-xl text-stone-300 font-light max-w-2xl mx-auto leading-relaxed"
          >
            Stop staring at blank drafts. PostAura turns your scattered notes and raw insights into
            structured, high-signal LinkedIn posts that build trust and drive inbound opportunities.
          </p>

          {/* Primary CTA Row */}
          <div
            ref={ctaRef}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2"
          >
            <Link
              to="/register"
              id="hero-start-writing-btn"
              className="w-full sm:w-auto h-12 sm:h-[52px] px-8 rounded-lg bg-[#D4522A] hover:bg-[#b8431e] text-white font-medium text-sm flex items-center justify-center gap-2.5 shadow-[0_4px_16px_rgba(212,82,42,0.3)] hover:shadow-[0_8px_24px_rgba(212,82,42,0.4)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
            >
              <span>Start Writing Free</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <button
              type="button"
              id="hero-explore-demo-btn"
              onClick={scrollToDemo}
              className="w-full sm:w-auto h-12 sm:h-[52px] px-6 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white font-medium text-sm flex items-center justify-center gap-2 border border-stone-800 transition-all duration-200 cursor-pointer"
            >
              <Compass className="h-4 w-4 text-stone-400" />
              <span>Explore Live Showcase</span>
            </button>
          </div>

          {/* Trust Guarantees */}
          <div
            ref={trustRef}
            className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs font-mono text-stone-400"
          >
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#D4522A]" /> 3 free generations to try PostAura
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#D4522A]" /> No credit card required
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#D4522A]" /> Drafts stay 100% private
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#D4522A]" /> Never posts without your approval
            </span>
          </div>
        </div>

        {/* Live Transformation Demo Showcase */}
        <TransformationEngine />
      </div>
    </section>
  );
}
