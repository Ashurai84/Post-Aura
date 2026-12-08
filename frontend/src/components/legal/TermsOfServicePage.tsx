import { Link } from "react-router-dom";
import { LegalLayout } from "./LegalLayout";
import { OPERATOR_DETAILS } from "../../data/legal";

export function TermsOfServicePage() {
  return (
    <LegalLayout
      title="Terms of Service"
      description="Terms governing your access to and use of the PostAura workspace."
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">1. Agreement &amp; Operator</h2>
        <p>
          PostAura is operated by <strong>{OPERATOR_DETAILS.ownerName}</strong> ({OPERATOR_DETAILS.city},{" "}
          {OPERATOR_DETAILS.country}). By creating an account or using PostAura, you agree to these
          Terms and our{" "}
          <Link
            to="/privacy"
            className="text-[#D4522A] underline hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">2. Eligibility</h2>
        <p>
          You must be at least <strong>18 years old</strong> to register for or use PostAura. You are
          responsible for keeping your account credentials secure and for any activity under your
          account.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">3. Trial Access &amp; Paid Plans</h2>
        <p>
          New accounts include <strong>3 free generations to try PostAura</strong>. Paid Pro plans
          are currently marked as coming soon and checkout is disabled. We will publish updated
          pricing, billing, and refund terms before any paid subscriptions go live.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">4. Your Content &amp; LinkedIn Publishing</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            You retain ownership of the raw notes, edits, and posts you create in PostAura.
          </li>
          <li>
            AI-assisted outputs from Groq or Google Gemini may contain inaccuracies or require human
            judgment. You are responsible for reviewing content before publishing it to LinkedIn.
          </li>
          <li>
            Connecting LinkedIn is optional. You authorize PostAura to post on your behalf only for
            actions and schedules you initiate, and you must comply with LinkedIn&apos;s user
            agreement.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">5. Acceptable Use</h2>
        <p>
          You agree not to misuse PostAura, attempt unauthorized access to other users&apos; data,
          bypass generation limits or security controls, or use the service for automated spam,
          defamation, or unlawful conduct.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">6. Availability, Warranty &amp; Contact</h2>
        <p>
          PostAura depends on external services including Firebase, Groq, Google Gemini, NewsAPI, and
          LinkedIn. The service is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
          basis without guarantees of specific audience reach or uninterrupted uptime.
        </p>
        <p>
          Questions or account termination requests can be sent to{" "}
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

