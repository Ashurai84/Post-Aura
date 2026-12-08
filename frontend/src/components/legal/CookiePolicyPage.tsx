import { useEffect, useState } from "react";
import { LegalLayout } from "./LegalLayout";
import {
  clearCookieConsent,
  getCookieConsent,
  setCookieConsent,
  type CookieConsentState,
} from "../../firebase";
import { OPERATOR_DETAILS } from "../../data/legal";

export function CookiePolicyPage() {
  const [consent, setConsent] = useState<CookieConsentState>(() => getCookieConsent());

  useEffect(() => {
    const syncConsent = () => setConsent(getCookieConsent());
    window.addEventListener("postaura:cookie-consent-change", syncConsent);
    window.addEventListener("storage", syncConsent);
    return () => {
      window.removeEventListener("postaura:cookie-consent-change", syncConsent);
      window.removeEventListener("storage", syncConsent);
    };
  }, []);

  return (
    <LegalLayout
      title="Cookie Policy"
      description="Details on strictly necessary storage and optional analytics in PostAura."
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">1. Essential Authentication &amp; Preferences</h2>
        <p>
          PostAura uses strictly necessary browser storage (via Firebase Authentication&apos;s session
          persistence and local storage for your cookie preference) so you can sign in cleanly and
          remember whether you accepted or declined analytics.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">2. Optional Firebase Analytics</h2>
        <p>
          We integrate <strong>Firebase Analytics (Google LLC)</strong> only when you explicitly
          click <strong>Accept</strong> on the cookie consent banner. If you click{" "}
          <strong>Decline</strong> or have not made a choice, Firebase Analytics is never initialized.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">3. Third-Party Requests (Google Fonts)</h2>
        <p>
          PostAura loads web fonts from <strong>Google Fonts</strong> (
          <code>fonts.googleapis.com</code> and <code>fonts.gstatic.com</code>). While Google Fonts
          does not set tracking cookies for PostAura, your browser sends standard HTTP request
          details to Google when downloading font stylesheets.
        </p>
      </section>

      <section className="space-y-4 rounded-xl border border-stone-800 bg-stone-900/70 p-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-stone-100">Manage Cookie Preference</h2>
          <p className="text-xs text-stone-300">
            Current status:{" "}
            <span className="font-mono text-stone-100">
              {consent === "accepted"
                ? "Analytics accepted"
                : consent === "declined"
                  ? "Analytics declined"
                  : "Not set (analytics disabled)"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setCookieConsent("accepted")}
            className="px-4 py-2 rounded-md bg-[#D4522A] hover:bg-[#b8431e] text-white text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus-visible:ring-offset-2 focus-visible:ring-offset-stone-900"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => setCookieConsent("declined")}
            className="px-4 py-2 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-100 border border-stone-700 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
          >
            Decline
          </button>
          {consent !== null && (
            <button
              type="button"
              onClick={() => clearCookieConsent()}
              className="px-3 py-2 rounded-md text-stone-300 hover:text-white border border-stone-800 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Reset choice
            </button>
          )}
        </div>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">4. Questions</h2>
        <p>
          If you have any questions about cookies or storage in PostAura, email{" "}
          <a
            href={`mailto:${OPERATOR_DETAILS.contactEmail}`}
            className="text-[#D4522A] underline hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
          >
            {OPERATOR_DETAILS.contactEmail}
          </a>
          .
        </p>
      </section>
    </LegalLayout>
  );
}
