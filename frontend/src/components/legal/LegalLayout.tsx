import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Logo } from "../Logo";
import { OPERATOR_DETAILS } from "../../data/legal";

interface LegalLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
}

export function LegalLayout({ title, description, children }: LegalLayoutProps) {
  return (
    <div className="min-h-screen bg-[#0C0A09] text-stone-200 font-sans flex flex-col">
      <header className="border-b border-stone-800/80 px-6 sm:px-10 lg:px-16 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="PostAura Home"
            className="inline-flex items-center gap-2 text-stone-200 hover:text-white rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
          >
            <Logo variant="horizontal" className="h-7 w-auto" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-stone-300 hover:text-white px-3 py-1.5 rounded-md border border-stone-800 bg-stone-900/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 px-6 sm:px-10 lg:px-16 py-12 sm:py-16">
        <article className="max-w-3xl mx-auto space-y-8">
          <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200 leading-relaxed">
            <strong>Draft Notice:</strong> This document is an initial draft reflecting PostAura&apos;s current technical architecture and data flows. It should be reviewed by qualified legal counsel before commercial launch.
          </div>

          <header className="space-y-3 border-b border-stone-800 pb-6">
            <p className="text-xs font-mono uppercase tracking-wider text-[#D4522A]">
              Legal &amp; Compliance
            </p>
            <h1 className="text-3xl sm:text-4xl font-serif italic text-stone-100 font-normal">
              {title}
            </h1>
            <p className="text-sm text-stone-300 leading-relaxed">{description}</p>
            <p className="text-xs font-mono text-stone-400">
              Last updated: {OPERATOR_DETAILS.lastUpdated} · Operated by {OPERATOR_DETAILS.ownerName}, {OPERATOR_DETAILS.city}, {OPERATOR_DETAILS.country}
            </p>
          </header>

          <div className="space-y-8 text-sm text-stone-300 leading-relaxed">
            {children}
          </div>
        </article>
      </main>

      <footer className="border-t border-stone-800/80 py-8 px-6 sm:px-10 lg:px-16 text-xs font-mono text-stone-400">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5">
            <Link
              to="/privacy"
              className="hover:text-stone-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="hover:text-stone-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
            >
              Terms of Service
            </Link>
            <Link
              to="/cookies"
              className="hover:text-stone-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
            >
              Cookie Policy
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-center sm:text-right">
            <span>
              {OPERATOR_DETAILS.ownerName} · {OPERATOR_DETAILS.city}, {OPERATOR_DETAILS.country}
            </span>
            <a
              href={`mailto:${OPERATOR_DETAILS.contactEmail}`}
              className="hover:text-[#D4522A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
            >
              {OPERATOR_DETAILS.contactEmail}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
