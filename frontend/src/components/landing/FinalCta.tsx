import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

interface FinalCtaProps {
  onStart?: () => void;
}

export function FinalCta({ onStart }: FinalCtaProps) {
  return (
    <section className="relative py-28 lg:py-36 bg-[#0C0A09] text-stone-100 overflow-hidden border-t border-stone-800/80">
      {/* Warm bottom radial ambient glow */}
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] sm:w-[900px] h-[340px] pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at bottom, rgba(212, 82, 42, 0.16) 0%, rgba(212, 82, 42, 0.04) 50%, transparent 80%)",
        }}
        aria-hidden="true"
      />

      <div className="max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-16 text-center space-y-8 relative z-10">
        <div className="inline-block">
          <span className="font-mono text-xs uppercase tracking-widest text-[#D4522A] font-semibold">
            Begin Today
          </span>
        </div>

        <h2 className="font-serif italic font-normal text-4xl sm:text-5xl lg:text-6xl text-stone-100 leading-[1.12] max-w-3xl mx-auto">
          Your best thinking shouldn't stay trapped in notes. <br />
          <span className="text-[#D4522A]">Start publishing with clarity.</span>
        </h2>

        <p className="text-base sm:text-lg text-stone-300 font-light max-w-xl mx-auto leading-relaxed">
          No credit card required. Experience the calm editorial workspace and transform your first
          draft in under two minutes.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link
            to="/register"
            id="final-start-writing-btn"
            className="w-full sm:w-auto h-12 px-8 rounded-lg bg-[#D4522A] hover:bg-[#b8431e] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(212,82,42,0.3)] hover:shadow-[0_8px_24px_rgba(212,82,42,0.4)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
          >
            <span>Start Writing Free</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            to="/login"
            id="final-signin-link"
            className="w-full sm:w-auto h-12 px-6 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white font-medium text-sm flex items-center justify-center gap-2 border border-stone-800 transition-colors"
          >
            Sign in to Existing Account
          </Link>
        </div>

        <p className="text-xs font-mono text-stone-400 pt-2">
          3 free generations to try PostAura · Instant setup · Full draft privacy
        </p>
      </div>
    </section>
  );
}
