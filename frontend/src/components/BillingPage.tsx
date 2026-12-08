import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Sparkles,
  AlertCircle,
  FileText,
  Zap,
  Send,
  Award,
  Layers,
  ChevronDown,
  Mail,
} from "lucide-react";
import { Button } from "./ui/button";

export function BillingPage() {
  const [isYearly, setIsYearly] = useState(true);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();

  // Set initial notice from location state if present (e.g. limit reached redirection)
  useEffect(() => {
    if (location.state && (location.state as any).error) {
      setPaymentError((location.state as any).error);
      navigate(location.pathname, { replace: true });
    }
  }, [location, navigate]);

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--pa-bg-base)] text-[var(--pa-text-primary)] p-8 font-sans relative">
      {/* Decorative top lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-72 bg-gradient-to-b from-[var(--pa-accent)]/5 via-orange-500/[0.02] to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-5xl mx-auto space-y-12 pb-20 relative z-10">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--pa-accent-subtle)] border border-[var(--pa-accent-border)] text-xs font-bold text-[var(--pa-accent)] uppercase tracking-wider">
            Simple, Transparent Plans
          </div>
          <h1 className="text-4xl font-heading italic tracking-tight text-[var(--pa-text-primary)] md:text-5xl">
            Supercharge Your LinkedIn Audience
          </h1>
          <div className="flex flex-col items-center gap-2">
            <p className="text-[var(--pa-text-secondary)] text-lg max-w-xl mx-auto font-light">
              Start with 3 free generations to try PostAura. Paid Pro subscriptions are coming soon.
            </p>
          </div>

          {paymentError && (
            <div className="flex items-center gap-2 bg-[rgba(163,45,45,0.08)] border border-[rgba(163,45,45,0.2)] rounded-md px-4 py-3 text-sm text-[var(--pa-error)] max-w-md mx-auto shadow-sm animate-in slide-in-from-top-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{paymentError}</span>
              <button
                type="button"
                onClick={() => setPaymentError(null)}
                className="ml-auto text-[var(--pa-error)] hover:opacity-85 text-xs font-semibold bg-transparent border-none cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Planned Monthly / Yearly Rate Toggle */}
          <div className="flex flex-col items-center justify-center gap-3 pt-4">
            <div className="relative flex items-center bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] rounded-full p-1 max-w-[280px] w-full shadow-inner">
              <div
                className="absolute top-1 bottom-1 rounded-full bg-[var(--pa-bg-overlay)] shadow-sm border border-[var(--pa-border-strong)] transition-all duration-300 ease-out"
                style={{
                  left: isYearly ? "50%" : "4px",
                  right: isYearly ? "4px" : "50%",
                  width: "calc(50% - 4px)",
                }}
              />
              <button
                type="button"
                onClick={() => setIsYearly(false)}
                className={`w-1/2 py-2 rounded-full text-sm font-semibold z-10 transition-colors duration-200 cursor-pointer border-none bg-transparent ${!isYearly
                    ? "text-[var(--pa-text-primary)] font-bold"
                    : "text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)]"
                  }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setIsYearly(true)}
                className={`w-1/2 py-2 rounded-full text-sm font-semibold z-10 transition-colors duration-200 cursor-pointer border-none bg-transparent ${isYearly
                    ? "text-[var(--pa-text-primary)] font-bold"
                    : "text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)]"
                  }`}
              >
                Yearly
              </button>
            </div>

            {isYearly && (
              <span className="bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)] text-xs font-bold px-3.5 py-1 rounded-md border border-[var(--pa-accent-border)] shadow-sm">
                Planned 20% annual discount when Pro launches
              </span>
            )}
          </div>
        </div>

        {/* 2-Card Pricing Grid */}
        <div className="grid md:grid-cols-2 max-w-4xl mx-auto gap-8 items-stretch pt-4">
          {/* Starter Trial Plan */}
          <div className="border border-[var(--pa-border)] rounded-md p-8 bg-[var(--pa-bg-raised)] flex flex-col hover:border-[var(--pa-border-strong)] hover:translate-y-[-1px] transition-all duration-300 shadow-sm relative">
            <div className="mb-6">
              <h3 className="text-2xl font-bold text-[var(--pa-text-primary)] mb-1">Starter Trial</h3>
              <p className="text-sm text-[var(--pa-text-secondary)] font-light">
                Start building your LinkedIn presence
              </p>
            </div>

            <div className="mb-8">
              <div className="flex items-end gap-1.5">
                <span className="text-5xl font-heading italic text-[var(--pa-text-primary)] tracking-tight">₹0</span>
              </div>
              <p className="text-xs text-[var(--pa-text-secondary)] mt-2">
                3 free generations to try PostAura
              </p>
            </div>

            <Button
              type="button"
              className="w-full bg-[var(--pa-bg-sunken)] hover:bg-[var(--pa-bg-overlay)] text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)] border border-[var(--pa-border-strong)] mb-8 rounded-md h-12 text-sm font-semibold transition-all shadow-sm cursor-pointer"
              onClick={() => navigate("/")}
            >
              Start Free
            </Button>

            <div className="space-y-4 flex-1">
              <p className="font-mono text-[10px] tracking-wider text-[var(--pa-text-secondary)] uppercase">
                Included Features
              </p>
              <ul className="space-y-3.5">
                {[
                  {
                    text: "3 free generations to try PostAura",
                    icon: <FileText className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" />,
                  },
                  {
                    text: "Basic hook generation",
                    icon: <Zap className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" />,
                  },
                  {
                    text: "Editorial post editor & drafts",
                    icon: <Sparkles className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" />,
                  },
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-[13.5px] text-[var(--pa-text-secondary)] font-medium">
                    {feat.icon}
                    <span>{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-center text-[var(--pa-text-secondary)] mt-6 font-medium">
              No credit card required
            </p>
          </div>

          {/* Pro Plan (Coming Soon) */}
          <div className="border-2 border-[var(--pa-accent)] rounded-lg p-8 bg-[var(--pa-bg-raised)] flex flex-col relative shadow-[0_0_35px_var(--pa-accent-glow)] md:-translate-y-2 transition-all duration-300">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-500 to-[var(--pa-accent)] text-white text-[10px] font-bold px-4 py-1.5 rounded-md uppercase tracking-wider flex items-center gap-1 shadow-sm">
              <Sparkles className="h-3 w-3 fill-white" />
              <span>Coming Soon</span>
            </div>

            <div className="mb-6">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-2xl font-bold text-[var(--pa-text-primary)]">Pro</h3>
                <span className="bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)] text-[10px] font-bold px-2 py-0.5 rounded-md border border-[var(--pa-accent-border)]">
                  Coming Soon
                </span>
              </div>
              <p className="text-sm text-[var(--pa-text-secondary)] font-light">
                Best for regular creators &amp; founders
              </p>
            </div>

            <div className="mb-8">
              <div className="flex items-end gap-1.5">
                <span className="text-3xl font-heading italic text-[var(--pa-text-primary)] tracking-tight">
                  Pro is coming soon
                </span>
              </div>
              <p className="text-xs text-[var(--pa-accent)] font-bold mt-2">
                {isYearly
                  ? "Planned rate: ₹79/mo (billed annually) when live"
                  : "Planned rate: ₹99/mo when live"}
              </p>
            </div>

            <div className="space-y-2.5 mb-8">
              <div className="w-full rounded-md h-11 bg-[var(--pa-bg-sunken)] border border-[var(--pa-border-strong)] text-sm font-semibold text-[var(--pa-text-secondary)] flex items-center justify-center">
                Pro is coming soon
              </div>
              <a
                href="mailto:hello@postaura.dev?subject=Notify%20me%20when%20PostAura%20Pro%20launches"
                className="w-full bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white rounded-md h-12 text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Mail className="h-4 w-4" />
                <span>Notify me</span>
              </a>
            </div>

            <div className="space-y-4 flex-1">
              <p className="font-mono text-[10px] tracking-wider text-[var(--pa-accent)] uppercase">
                Planned Pro Features
              </p>
              <ul className="space-y-3.5">
                {[
                  {
                    text: "Expanded AI content generation",
                    icon: <Sparkles className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" />,
                  },
                  {
                    text: "LinkedIn direct publishing & scheduling",
                    icon: <Send className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" />,
                  },
                  {
                    text: "AI scoring & post audits",
                    icon: <Award className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" />,
                  },
                  {
                    text: "Personalized creator memory",
                    icon: <Layers className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" />,
                  },
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-[13.5px] text-[var(--pa-text-primary)] font-semibold">
                    {feat.icon}
                    <span>{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-center text-[var(--pa-text-secondary)] mt-6 font-medium">
              Checkout is disabled until Pro launches
            </p>
          </div>
        </div>

        {/* Interactive FAQ Section */}
        <div className="mt-24 max-w-3xl mx-auto space-y-6 pt-12 border-t border-[var(--pa-border)]">
          <div className="text-center space-y-2 mb-10">
            <h2 className="text-3xl font-heading italic text-[var(--pa-text-primary)] tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-[var(--pa-text-secondary)] text-sm">
              What is currently available in PostAura.
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                q: "What is included for free?",
                a: "Every new account includes 3 free AI generations to try PostAura, with no credit card required to sign up.",
              },
              {
                q: "When will Pro launch?",
                a: "Paid Pro subscriptions are coming soon and checkout is currently disabled. Use the Notify me link above or write to hello@postaura.dev if you would like an email when Pro opens.",
              },
              {
                q: "How do I delete my account or data?",
                a: "You can delete your account directly from Settings in the app, or email hello@postaura.dev for assistance.",
              },
            ].map((faq, idx) => (
              <details
                key={idx}
                className="group border border-[var(--pa-border)] rounded-md bg-[var(--pa-bg-raised)] p-5 [&_summary::-webkit-details-marker]:hidden transition-all duration-300 shadow-sm hover:border-[var(--pa-border-strong)]"
              >
                <summary className="flex items-center justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] rounded-sm select-none">
                  <h3 className="font-bold text-[var(--pa-text-primary)] text-base group-hover:text-[var(--pa-accent)] transition-colors">
                    {faq.q}
                  </h3>
                  <ChevronDown className="h-4 w-4 text-[var(--pa-text-secondary)] group-open:rotate-180 transition-transform duration-200 shrink-0" />
                </summary>
                <p className="mt-4 text-[var(--pa-text-secondary)] text-[14px] leading-relaxed border-t border-[var(--pa-border)] pt-4 font-light">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
