import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger);

interface PricingSectionProps {
  onStart?: () => void;
}

export function PricingSection({ onStart }: PricingSectionProps) {
  const [isYearly, setIsYearly] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion || !cardsRef.current) return;

      const cards = cardsRef.current.children;
      gsap.fromTo(
        cards,
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.15,
          ease: "power2.out",
          scrollTrigger: {
            trigger: cardsRef.current,
            start: "top 80%",
            toggleActions: "play none none none",
          },
        }
      );
    },
    { scope: containerRef }
  );

  return (
    <section
      id="pricing"
      ref={containerRef}
      className="py-24 lg:py-32 bg-[#0C0A09] text-stone-100 border-t border-stone-800/80 scroll-mt-20"
    >
      <div className="max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-16 space-y-16">
        {/* Header Block */}
        <div className="max-w-2xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-stone-900 border border-stone-800 text-xs font-mono font-medium text-stone-400 uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D4522A]" />
            Transparent Pricing
          </div>

          <h2 className="font-serif italic font-normal text-3xl sm:text-4xl lg:text-5xl text-stone-100 leading-[1.15]">
            Simple, honest pricing. <br />
            <span className="text-[#D4522A]">No surprise subscriptions.</span>
          </h2>

          <p className="text-base sm:text-lg text-stone-300 font-light leading-relaxed">
            Start with 3 free generations to try PostAura — no credit card required. Pro is coming soon.
          </p>

          {/* Monthly / Annual Planned Pricing Toggle */}
          <div className="flex items-center justify-center gap-3 pt-6">
            <div className="relative inline-flex items-center bg-stone-900 border border-stone-800 rounded-full p-1 shadow-inner" role="tablist">
              <button
                type="button"
                id="pricing-monthly-btn"
                role="tab"
                aria-selected={!isYearly}
                onClick={() => setIsYearly(false)}
                className={`relative px-4 py-1.5 rounded-full text-xs font-mono transition-all duration-200 cursor-pointer ${!isYearly
                  ? "bg-stone-800 text-stone-100 font-semibold border border-stone-700 shadow-xs"
                  : "text-stone-400 hover:text-stone-200"
                  }`}
              >
                Monthly
              </button>
              <button
                type="button"
                id="pricing-annual-btn"
                role="tab"
                aria-selected={isYearly}
                onClick={() => setIsYearly(true)}
                className={`relative px-4 py-1.5 rounded-full text-xs font-mono transition-all duration-200 cursor-pointer ${isYearly
                  ? "bg-stone-800 text-stone-100 font-semibold border border-stone-700 shadow-xs"
                  : "text-stone-400 hover:text-stone-200"
                  }`}
              >
                Annual Billing
              </button>
            </div>

            {isYearly && (
              <span className="inline-flex items-center text-[11px] font-mono font-medium px-2.5 py-1 rounded-md bg-stone-900 border border-[#D4522A]/40 text-[#D4522A]">
                Save 20%
              </span>
            )}
          </div>
        </div>

        {/* Pricing Cards */}
        <div
          ref={cardsRef}
          className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto items-stretch"
        >
          {/* Free Tier */}
          <div className="flex flex-col justify-between rounded-2xl bg-stone-900 border border-stone-800 p-8 shadow-sm hover:border-stone-700 transition-all duration-300">
            <div className="space-y-6">
              <div className="space-y-1">
                <span className="font-mono text-xs uppercase tracking-wider text-stone-400 font-medium">
                  Starter Plan
                </span>
                <h3 className="font-serif italic text-2xl text-stone-100 font-normal">
                  Starter Trial
                </h3>
                <p className="text-xs text-stone-400">
                  Ideal for testing the writing workspace.
                </p>
              </div>

              <div className="flex items-baseline gap-1.5 pt-2">
                <span className="font-serif italic text-5xl text-stone-100">₹0</span>
                <span className="font-mono text-xs text-stone-400">· 3 free generations to try PostAura</span>
              </div>

              <div className="pt-4 border-t border-stone-800/80 space-y-3 font-sans text-xs text-stone-300">
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-stone-400 shrink-0" />
                  <span>3 free generations to try PostAura</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-stone-400 shrink-0" />
                  <span>Basic hook framework generation</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-stone-400 shrink-0" />
                  <span>Editorial post editor &amp; drafts</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-stone-400 shrink-0" />
                  <span>Personal draft storage</span>
                </div>
              </div>
            </div>

            <div className="pt-8 mt-6 border-t border-stone-800/80 space-y-3">
              <Link
                to="/register"
                id="pricing-free-plan-btn"
                className="w-full h-11 rounded-lg bg-stone-950 hover:bg-stone-800 text-stone-200 font-medium text-xs flex items-center justify-center gap-2 border border-stone-800 transition-colors"
              >
                <span>Start Writing Free</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <p className="text-[11px] font-mono text-stone-400 text-center">
                No credit card required
              </p>
            </div>
          </div>

          {/* Pro Tier (Coming Soon) */}
          <div className="flex flex-col justify-between rounded-2xl bg-stone-900 border-2 border-[#D4522A] p-8 shadow-[0_8px_32px_rgba(212,82,42,0.15)] relative">
            <div className="absolute -top-3 left-8 px-3 py-0.5 rounded-full bg-[#D4522A] text-white text-[10px] font-mono uppercase tracking-wider font-semibold flex items-center gap-1 shadow-sm">
              <Sparkles className="h-3 w-3" /> Coming Soon
            </div>

            <div className="space-y-6">
              <div className="space-y-1">
                <span className="font-mono text-xs uppercase tracking-wider text-[#D4522A] font-semibold">
                  Pro Plan
                </span>
                <h3 className="font-serif italic text-2xl text-stone-100 font-normal">
                  Full Authority Studio
                </h3>
                <p className="text-xs text-stone-400">
                  For creators, founders & operators building visible authority.
                </p>
              </div>

              <div className="space-y-1 pt-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-serif italic text-4xl text-stone-100">
                    Pro is coming soon
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[#D4522A]">
                  {isYearly
                    ? "Planned rate: ₹79/mo (billed annually) when live"
                    : "Planned rate: ₹99/mo when live"}
                </p>
              </div>

              <div className="pt-4 border-t border-stone-800/80 space-y-3 font-sans text-xs text-stone-200">
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-[#D4522A] shrink-0" />
                  <span>Unlimited AI content generation & transformation</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-[#D4522A] shrink-0" />
                  <span>Direct LinkedIn publishing & queue scheduling</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-[#D4522A] shrink-0" />
                  <span>AI post scoring & hook retention audits</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-[#D4522A] shrink-0" />
                  <span>Complete viral hook frameworks library</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-[#D4522A] shrink-0" />
                  <span>Email support</span>
                </div>
              </div>
            </div>

            <div className="pt-8 mt-6 border-t border-stone-800/80 space-y-3">
              <div className="w-full h-11 rounded-lg bg-stone-950 text-stone-300 border border-stone-800 font-medium text-xs flex items-center justify-center">
                Pro is coming soon
              </div>
              <a
                href="mailto:hello@postaura.dev?subject=Notify%20me%20when%20PostAura%20Pro%20launches"
                id="pricing-pro-plan-btn"
                className="w-full h-11 rounded-lg bg-[#D4522A] hover:bg-[#b8431e] text-white font-medium text-xs flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(212,82,42,0.3)] hover:shadow-[0_8px_24px_rgba(212,82,42,0.4)] transition-all"
              >
                <span>Notify me</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <p className="text-[11px] font-mono text-stone-400 text-center">
                Payments are not open yet · Email hello@postaura.dev for launch updates
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
