import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCookieConsent, setCookieConsent, type CookieConsentState } from "../firebase";

export function CookieConsentBanner() {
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

  if (consent !== null) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 rounded-xl border border-stone-700 bg-[#141210]/95 backdrop-blur-md p-4 shadow-2xl text-stone-200"
    >
      <div className="space-y-3">
        <p className="text-xs leading-relaxed text-stone-300">
          PostAura uses essential storage for sign-in and optional Firebase Analytics to improve the
          product. Analytics only runs if you accept. Read our{" "}
          <Link
            to="/cookies"
            className="text-[#D4522A] underline hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
          >
            Cookie Policy
          </Link>{" "}
          and{" "}
          <Link
            to="/privacy"
            className="text-[#D4522A] underline hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
          >
            Privacy Policy
          </Link>
          .
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setCookieConsent("declined")}
            className="px-3.5 py-2 rounded-md border border-stone-700 bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => setCookieConsent("accepted")}
            className="px-3.5 py-2 rounded-md bg-[#D4522A] hover:bg-[#b8431e] text-white text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141210]"
          >
            Accept
          </button>
        </div>
      </div>
    </aside>
  );
}

