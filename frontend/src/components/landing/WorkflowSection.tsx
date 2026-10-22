import { useRef } from "react";
import { PenLine, FileText, Sparkles, CalendarCheck, SendHorizontal } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger);

export function WorkflowSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stepsRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion || !stepsRef.current) return;

      const steps = stepsRef.current.children;
      gsap.fromTo(
        steps,
        { opacity: 0, y: 25 },
        {
          opacity: 1,
          y: 0,
          duration: 0.55,
          stagger: 0.12,
          ease: "power2.out",
          scrollTrigger: {
            trigger: stepsRef.current,
            start: "top 80%",
            toggleActions: "play none none none",
          },
        }
      );
    },
    { scope: containerRef }
  );

  const steps = [
    {
      num: "01",
      title: "Dump Raw Thinking",
      desc: "Record voice notes or paste rough notes directly from client calls, Slack threads, or personal notebooks.",
      icon: PenLine,
      detail: "No formatting required at input",
    },
    {
      num: "02",
      title: "Format & Structure",
      desc: "PostAura extracts the core thesis, creates conversational whitespace, and structures arguments for mobile reading.",
      icon: FileText,
      detail: "Eliminates dense text blocks",
    },
    {
      num: "03",
      title: "Tune the Hook",
      desc: "Test opening lines against proven retention frameworks and check your draft's strength score before publishing.",
      icon: Sparkles,
      detail: "Maximizes dwell time & clicks",
    },
    {
      num: "04",
      title: "Visual Queue Calendar",
      desc: "Distribute drafts across the week. Maintain consistent visibility without last-minute scrambling.",
      icon: CalendarCheck,
      detail: "Drag & drop queue management",
    },
    {
      num: "05",
      title: "Deliver to LinkedIn",
      desc: "Publish directly to your connected LinkedIn profile via authorized API, or copy clean formatted text with one click.",
      icon: SendHorizontal,
      detail: "100% manual review & control",
    },
  ];

  return (
    <section
      id="workflow"
      ref={containerRef}
      className="py-24 lg:py-32 bg-[#0C0A09] text-stone-100 border-t border-stone-800/80 scroll-mt-20"
    >
      <div className="max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-16 space-y-16">
        {/* Header */}
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-stone-900 border border-stone-800 text-xs font-mono font-medium text-stone-400 uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D4522A]" />
            The Editorial Loop
          </div>

          <h2 className="font-serif italic font-normal text-3xl sm:text-4xl lg:text-5xl text-stone-100 leading-[1.15]">
            How raw ideas become <br />
            <span className="text-[#D4522A]">consistent professional authority.</span>
          </h2>

          <p className="text-base sm:text-lg text-stone-300 font-light leading-relaxed">
            A calm, step-by-step workflow designed to eliminate publishing friction forever.
          </p>
        </div>

        {/* Steps Grid */}
        <div
          ref={stepsRef}
          className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 lg:gap-5 items-stretch"
        >
          {steps.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-xl bg-stone-900 border border-stone-800 p-5 shadow-xs hover:border-stone-700 hover:-translate-y-1 transition-all duration-300 group"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#D4522A] tracking-wider">
                      {item.num}
                    </span>
                    <div className="p-2 rounded-lg bg-stone-950 border border-stone-800 text-stone-400 group-hover:text-[#D4522A] group-hover:border-[#D4522A]/40 transition-colors">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>

                  <h3 className="font-serif italic text-lg text-stone-100 font-normal">
                    {item.title}
                  </h3>

                  <p className="text-xs text-stone-300 font-light leading-relaxed">
                    {item.desc}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-stone-800/80 font-mono text-[10px] text-stone-400">
                  {item.detail}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
