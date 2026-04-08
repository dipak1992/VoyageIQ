import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — SnapTrip",
  description: "Learn how SnapTrip collects, uses, and protects your personal information.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
        Privacy Policy
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Effective Date: April 8, 2026 &middot; Last Updated: April 8, 2026
      </p>

      <div className="mt-10 space-y-10 text-slate-700 leading-relaxed text-[15px]">
        {/* 1 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            1. Introduction
          </h2>
          <p>
            SnapTrip (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) operates the website{" "}
            <a href="https://snaptripai.com" className="text-blue-600 hover:underline">
              snaptripai.com
            </a>{" "}
            and related services (collectively, the &quot;Service&quot;). This Privacy
            Policy explains how we collect, use, disclose, and safeguard your
            information when you use our Service.
          </p>
          <p className="mt-2">
            By accessing or using the Service, you agree to this Privacy Policy. If
            you do not agree, please do not use the Service.
          </p>
        </section>

        {/* 2 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            2. Information We Collect
          </h2>

          <h3 className="font-semibold text-slate-800 mt-4 mb-1">
            2.1 Information You Provide
          </h3>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              <strong>Account Data:</strong> Name, email address, and password
              when you create an account.
            </li>
            <li>
              <strong>Trip Preferences:</strong> Budget, travel dates, interests,
              traveler type, pace, and destination choices you submit to generate
              trip plans.
            </li>
            <li>
              <strong>Uploaded Images:</strong> Photos you upload via Snap Trip
              for AI-based destination recognition.
            </li>
            <li>
              <strong>Chat Messages:</strong> Conversations with Maya, our AI
              travel assistant.
            </li>
            <li>
              <strong>Payment Information:</strong> Processed securely through
              Stripe. We never store your full card number.
            </li>
          </ul>

          <h3 className="font-semibold text-slate-800 mt-4 mb-1">
            2.2 Information Collected Automatically
          </h3>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              <strong>Usage Data:</strong> Pages visited, features used, trip
              generation events, and interaction patterns.
            </li>
            <li>
              <strong>Device Data:</strong> Browser type, operating system, IP
              address, and general location (country/region level).
            </li>
            <li>
              <strong>Cookies:</strong> We use essential cookies for
              authentication (JWT session token). We do not use third-party
              advertising cookies.
            </li>
          </ul>

          <h3 className="font-semibold text-slate-800 mt-4 mb-1">
            2.3 Third-Party Sign-In
          </h3>
          <p>
            If you sign in with Google, we receive your name, email, and profile
            picture from Google. We do not access your Google contacts, calendar,
            or other data.
          </p>
        </section>

        {/* 3 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            3. How We Use Your Information
          </h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>Generate personalized AI trip plans and recommendations.</li>
            <li>Process and analyze uploaded images for destination identification.</li>
            <li>Send transactional emails (verification, password reset, trip reminders).</li>
            <li>Process payments and manage subscriptions via Stripe.</li>
            <li>Improve our AI models, Service quality, and user experience.</li>
            <li>Prevent fraud, abuse, and enforce rate limits.</li>
            <li>Respond to support inquiries.</li>
          </ul>
          <p className="mt-2">
            We do <strong>not</strong> sell, rent, or trade your personal information to
            third parties for marketing purposes.
          </p>
        </section>

        {/* 4 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            4. AI & Data Processing
          </h2>
          <p>
            SnapTrip uses Anthropic&apos;s Claude AI to generate trip plans and power
            the Maya assistant. When you use these features:
          </p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>
              Your trip preferences and chat messages are sent to Anthropic&apos;s API
              for processing.
            </li>
            <li>
              Uploaded images are sent to the AI for visual analysis and are not
              stored permanently on our servers after processing.
            </li>
            <li>
              We may cache AI-generated results (trip plans) for up to 24 hours to
              improve performance. Cached data is anonymized and does not include
              personal identifiers.
            </li>
            <li>
              Anthropic&apos;s data handling is governed by their own privacy policy at{" "}
              <a
                href="https://www.anthropic.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                anthropic.com/privacy
              </a>
              .
            </li>
          </ul>
        </section>

        {/* 5 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            5. Data Sharing & Third Parties
          </h2>
          <p>We share data only with the following service providers:</p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>
              <strong>Anthropic:</strong> AI trip generation and chat processing.
            </li>
            <li>
              <strong>Stripe:</strong> Payment processing and subscription
              management.
            </li>
            <li>
              <strong>Resend:</strong> Transactional email delivery.
            </li>
            <li>
              <strong>Neon (PostgreSQL):</strong> Database hosting.
            </li>
            <li>
              <strong>Vercel:</strong> Application hosting and deployment.
            </li>
          </ul>
          <p className="mt-2">
            We may also disclose information if required by law, court order, or to
            protect the safety and rights of our users.
          </p>
        </section>

        {/* 6 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            6. Data Retention
          </h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              <strong>Account data:</strong> Retained as long as your account is
              active. Deleted within 30 days of account deletion request.
            </li>
            <li>
              <strong>Trip plans:</strong> Stored indefinitely for your access.
              Deleted when you delete a trip or your account.
            </li>
            <li>
              <strong>Uploaded images:</strong> Processed in-memory and not stored
              after AI analysis is complete.
            </li>
            <li>
              <strong>AI cache:</strong> Automatically expires after 24 hours.
            </li>
            <li>
              <strong>Analytics events:</strong> Retained for up to 12 months for
              product improvement.
            </li>
          </ul>
        </section>

        {/* 7 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            7. Data Security
          </h2>
          <p>We implement industry-standard security measures including:</p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>Passwords hashed with bcrypt (never stored in plain text).</li>
            <li>JWT-based authentication with httpOnly secure cookies.</li>
            <li>HTTPS encryption for all data in transit.</li>
            <li>Rate limiting to prevent brute-force and abuse.</li>
            <li>Database hosted on Neon with encryption at rest.</li>
          </ul>
          <p className="mt-2">
            While we strive to protect your data, no method of electronic
            transmission or storage is 100% secure. We cannot guarantee absolute
            security.
          </p>
        </section>

        {/* 8 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            8. Your Rights
          </h2>
          <p>Depending on your jurisdiction, you may have the right to:</p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>Access the personal data we hold about you.</li>
            <li>Correct inaccurate or incomplete data.</li>
            <li>Delete your account and associated data.</li>
            <li>Export your trip data.</li>
            <li>Withdraw consent for data processing.</li>
            <li>Object to certain processing activities.</li>
          </ul>
          <p className="mt-2">
            To exercise any of these rights, contact us at{" "}
            <a
              href="mailto:hello@snaptripai.com"
              className="text-blue-600 hover:underline"
            >
              hello@snaptripai.com
            </a>
            . We will respond within 30 days.
          </p>
        </section>

        {/* 9 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            9. Cookies
          </h2>
          <p>
            We use only <strong>essential cookies</strong> required for the Service
            to function:
          </p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>
              <strong>Session cookie (token):</strong> Stores your encrypted
              authentication token. httpOnly, secure, expires on logout or after
              7 days.
            </li>
          </ul>
          <p className="mt-2">
            We do not use analytics cookies, advertising cookies, or any
            third-party tracking cookies.
          </p>
        </section>

        {/* 10 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            10. Children&apos;s Privacy
          </h2>
          <p>
            SnapTrip is not intended for children under 13 years of age. We do not
            knowingly collect personal information from children under 13. If we
            learn that we have collected data from a child under 13, we will delete
            it promptly.
          </p>
        </section>

        {/* 11 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            11. International Users
          </h2>
          <p>
            Our Service is hosted in the United States. If you access the Service
            from the European Union, United Kingdom, or other regions with data
            protection laws, please note that your data may be transferred to and
            processed in the United States. By using the Service, you consent to
            this transfer.
          </p>
        </section>

        {/* 12 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            12. Changes to This Policy
          </h2>
          <p>
            We may update this Privacy Policy from time to time. We will notify you
            of material changes by posting the updated policy on this page and
            updating the &quot;Last Updated&quot; date. Continued use of the Service after
            changes constitutes acceptance of the revised policy.
          </p>
        </section>

        {/* 13 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            13. Contact Us
          </h2>
          <p>
            If you have questions or concerns about this Privacy Policy, contact
            us at:
          </p>
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <p className="font-semibold text-slate-900">SnapTrip</p>
            <p className="mt-1">
              Email:{" "}
              <a
                href="mailto:hello@snaptripai.com"
                className="text-blue-600 hover:underline"
              >
                hello@snaptripai.com
              </a>
            </p>
            <p>
              Website:{" "}
              <a
                href="https://snaptripai.com"
                className="text-blue-600 hover:underline"
              >
                snaptripai.com
              </a>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
