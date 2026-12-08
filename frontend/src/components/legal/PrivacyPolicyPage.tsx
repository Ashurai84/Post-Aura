import { Link } from "react-router-dom";
import { LegalLayout } from "./LegalLayout";
import { OPERATOR_DETAILS } from "../../data/legal";

export function PrivacyPolicyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      description="How PostAura collects, uses, stores, and deletes your personal data."
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">1. Who Operates PostAura</h2>
        <p>
          PostAura is operated by <strong>{OPERATOR_DETAILS.ownerName}</strong>, based in{" "}
          <strong>
            {OPERATOR_DETAILS.city}, {OPERATOR_DETAILS.country}
          </strong>
          . For privacy questions or data requests, contact{" "}
          <a
            href={`mailto:${OPERATOR_DETAILS.contactEmail}`}
            className="text-[#D4522A] underline hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
          >
            {OPERATOR_DETAILS.contactEmail}
          </a>
          .
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">2. Age Requirement</h2>
        <p>
          PostAura is intended exclusively for individuals aged <strong>18 years or older</strong>.
          By creating an account, you confirm that you meet this age requirement. We do not knowingly
          collect personal data from anyone under 18.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">3. Data We Collect</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Account details:</strong> Email address, display name, authentication provider
            identifier, Firebase user ID, and optional Google profile avatar URL.
          </li>
          <li>
            <strong>Posts &amp; workspace content:</strong> Post drafts, scheduled dates and times,
            publishing status, AI prompts/notes you submit, generation usage count, and optional
            feedback or survey responses.
          </li>
          <li>
            <strong>LinkedIn integration data:</strong> When you voluntarily connect your LinkedIn
            account via OAuth 2.0, we store your LinkedIn person identifier (URN), display name,
            profile metadata, and your LinkedIn OAuth access token encrypted at rest using AES-256-GCM.
          </li>
          <li>
            <strong>Optional usage analytics:</strong> Firebase Analytics telemetry is collected
            only if you explicitly click <strong>Accept</strong> on our cookie banner.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">4. Third-Party Services We Use</h2>
        <p>PostAura relies on the following third-party providers to operate its features:</p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Firebase (Google LLC):</strong> Handles user authentication, Cloud Firestore
            database storage for accounts/posts/encrypted tokens, and optional Firebase Analytics
            (gated on your cookie consent).
          </li>
          <li>
            <strong>Groq &amp; Google Gemini:</strong> Process the topic prompts and post text you
            submit to generate, refine, hook-check, or score drafts.
          </li>
          <li>
            <strong>NewsAPI:</strong> Queried by the backend for general industry news headlines and
            topic inspiration. No personal user identifiers are sent to NewsAPI.
          </li>
          <li>
            <strong>LinkedIn (LinkedIn Corporation):</strong> Used for OAuth login authorization and
            to publish posts to your LinkedIn profile when you schedule or publish a post.
          </li>
          <li>
            <strong>Google Fonts:</strong> Delivers typeface files when pages render; your browser
            sends standard HTTP request metadata (such as IP address and user-agent) to Google&apos;s
            font CDN.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">5. Data Retention &amp; Deletion</h2>
        <p>
          We retain your account profile, posts, and encrypted LinkedIn credentials only for as long
          as your account remains active.
        </p>
        <p>You can delete your data in either of two ways:</p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>In the app:</strong> Open <strong>Settings</strong> and choose{" "}
            <strong>Delete Account</strong>, which removes your user profile, posts, analytics
            records, feedback/survey entries, and Firebase Authentication account, and disconnects
            stored LinkedIn tokens.
          </li>
          <li>
            <strong>By email:</strong> Send a deletion request from your registered email address to{" "}
            <a
              href={`mailto:${OPERATOR_DETAILS.contactEmail}?subject=Data%20Deletion%20Request`}
              className="text-[#D4522A] underline hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
            >
              {OPERATOR_DETAILS.contactEmail}
            </a>
            .
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-semibold text-stone-100">6. Cookies &amp; Consent Choices</h2>
        <p>
          See our{" "}
          <Link
            to="/cookies"
            className="text-[#D4522A] underline hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] rounded-sm"
          >
            Cookie Policy
          </Link>{" "}
          to review or change your analytics preference at any time.
        </p>
      </section>
    </LegalLayout>
  );
}

