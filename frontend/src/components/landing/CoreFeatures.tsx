import { useRef } from "react";
import { Link } from "react-router-dom";
import { FileText, Sliders, Hash, Calendar, ArrowRight } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger);

interface CoreFeaturesProps {
  onStart?: () => void;
}

export function CoreFeatures({ onStart }: CoreFeaturesProps) {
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

  const features = [
    {
      step: "01",
      badge: "Idea Capture",
      title: "Raw thought capture",
      desc: "Jot down rough thoughts or type unfiltered brain dumps. PostAura turns your raw notes into structured drafts from one distraction-free scratchpad.",
      icon: FileText,
      preview: (
        <div className="rounded-xl bg-stone-950 p-4 border border-stone-800 space-y-2 text-xs font-mono">
          <div className="flex items-center justify-between text-stone-400">
            <span className="flex items-center gap-1.5 text-[#D4522A]">
              <span className="w-2 h-2 rounded-full bg-[#D4522A]" /> Scratchpad Note
            </span>
            <span>Raw draft</span>
          </div>
          <p className="text-stone-300 italic">
            "Clients don't care how many hours you work, they care about clarity of outcome..."
          </p>
        </div>
      ),
    },
    {
      step: "02",
      badge: "Editorial Structure",
      title: "Writing & rhythm refinement",
      desc: "Transform rambling paragraphs into punchy, mobile-optimized posts with structured arguments, deliberate whitespace, and clear takeaways.",
      icon: Sliders,
      preview: (
        <div className="rounded-xl bg-stone-950 p-4 border border-stone-800 space-y-2.5 text-xs font-mono">
          <div className="flex items-center justify-between">
            <span className="text-stone-400">Readability Score</span>
            <span className="text-stone-100 font-semibold px-2 py-0.5 rounded bg-stone-800 border border-stone-700">
              98 / 100
            </span>
          </div>
          <div className="space-y-1 text-[11px] text-stone-400">
            <div className="text-emerald-400">✓ Strong curiosity opening</div>
            <div className="text-emerald-400">✓ 2-line pacing structure</div>
            <div className="text-emerald-400">✓ High-signal conclusion</div>
          </div>
        </div>
      ),
    },
    {
      step: "03",
      badge: "Hook Frameworks",
      title: "Curated opening library",
      desc: "Stop agonizing over the first three lines. Draw from proven frameworks—contrarian, case study, technical post-mortem, and minimal—designed to halt scrolling.",
      icon: Hash,
      preview: (
        <div className="rounded-xl bg-stone-950 p-3.5 border border-stone-800 space-y-2 text-xs font-mono">
          <div className="text-[10px] text-stone-400 uppercase tracking-wider">Select Framework:</div>
          <div className="space-y-1.5">
            <div className="p-2 rounded bg-stone-900 border border-stone-800 text-stone-300 flex items-center justify-between">
              <span>Contrarian Truth</span>
              <span className="text-[10px] text-[#D4522A]">Selected</span>
            </div>
            <div className="p-2 rounded bg-stone-900/50 border border-stone-800/60 text-stone-400">
              Technical Post-Mortem
            </div>
          </div>
        </div>
      ),
    },
    {
      step: "04",
      badge: "Queue & Calendar",
      title: "Consistent weekly scheduling",
      desc: "View your upcoming posts across a visual calendar grid. Schedule drafts to publish at peak engagement slots without opening LinkedIn manually.",
      icon: Calendar,
      preview: (
        <div className="rounded-xl bg-stone-950 p-4 border border-stone-800 space-y-2 text-xs font-mono">
          <div className="flex justify-between text-[11px] text-stone-400 pb-1 border-b border-stone-800">
            <span>Tue 08:30 AM</span>
            <span className="text-[#D4522A]">Scheduled</span>
          </div>
          <div className="flex justify-between text-[11px] text-stone-400">
            <span>Thu 09:15 AM</span>
            <span className="text-stone-300">Queued</span>
          </div>
          <div className="text-[10px] text-stone-400 pt-1">
            Linked to personal LinkedIn profile
          </div>
        </div>
      ),
    },
  ];

  return (
    <section
      id="product"
      ref={containerRef}
      className="py-24 lg:py-32 bg-[#0C0A09] text-stone-100 border-t border-stone-800/80 scroll-mt-20"
    >
      <div className="max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-16 space-y-16">
        {/* Section Header */}
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-stone-900 border border-stone-800 text-xs font-mono font-medium text-stone-400 uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D4522A]" />
            Core Capabilities
          </div>

          <h2 className="font-serif italic font-normal text-3xl sm:text-4xl lg:text-5xl text-stone-100 leading-[1.15]">
            Four focused tools. <br />
            <span className="text-[#D4522A]">One effortless publishing system.</span>
          </h2>

          <p className="text-base sm:text-lg text-stone-300 font-light leading-relaxed">
            Everything you need to turn raw observations into polished thought leadership, with zero
            bloat or distracting gimmicks.
          </p>
        </div>

        {/* 4 Cards Grid */}
        <div ref={cardsRef} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-2xl bg-stone-900 border border-stone-800 p-6 shadow-sm hover:border-stone-700 hover:-translate-y-1 transition-all duration-300 group"
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 rounded-xl bg-stone-950 border border-stone-800 text-[#D4522A] group-hover:border-[#D4522A]/40 transition-colors">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs text-stone-400 font-medium">
                      {feat.step}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-stone-400">
                      {feat.badge}
                    </span>
                    <h3 className="font-serif italic text-xl text-stone-100 font-normal">
                      {feat.title}
                    </h3>
                  </div>

                  <p className="text-sm text-stone-300 leading-relaxed font-light">
                    {feat.desc}
                  </p>
                </div>

                <div className="pt-6 mt-6 border-t border-stone-800/80">
                  {feat.preview}
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick CTA strip */}
        <div className="p-6 rounded-2xl bg-stone-900/60 border border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h4 className="font-serif italic text-lg text-stone-200">
              Ready to see the workspace in action?
            </h4>
            <p className="text-xs font-mono text-stone-400">
              3 free generations to try PostAura · No credit card required · Instant setup
            </p>
          </div>

          <Link
            to="/register"
            id="features-start-writing-btn"
            className="h-10 px-6 rounded-lg bg-[#D4522A] hover:bg-[#b8431e] text-white font-medium text-xs flex items-center gap-2 transition-all duration-200 shadow-sm shrink-0"
          >
            <span>Start Writing Free</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
