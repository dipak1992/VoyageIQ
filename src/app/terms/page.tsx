import Link from "next/link";
import { publicUrl } from "@/lib/public-url";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: publicUrl(`/terms`) },
  openGraph: { url: publicUrl(`/terms`) },
  title: "Terms of Service",
  description: "Terms and conditions for using the SnapTrip AI travel planning service.",
};

export default function TermsOfServicePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
        Terms of Service
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Effective Date: April 8, 2026 &middot; Last Updated: April 8, 2026
      </p>

      <div className="mt-10 space-y-10 text-slate-700 leading-relaxed text-[15px]">
        {/* 1 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            1. Acceptance of Terms
          </h2>
          <p>
            By accessing or using SnapTrip (&quot;Service&quot;), operated at{" "}
            <Link href="/" className="text-blue-600 hover:underline">
              snaptripai.com
            </Link>
            , you agree to be bound by these Terms of Service (&quot;Terms&quot;). If you
            do not agree, do not use the Service.
          </p>
          <p className="mt-2">
            We may update these Terms at any time. Continued use after changes
            constitutes acceptance. We will notify users of material changes via
            email or in-app notice.
          </p>
        </section>

        {/* 2 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            2. Description of Service
          </h2>
          <p>
            SnapTrip is an AI-powered travel planning platform that provides:
          </p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>Personalized destination recommendations based on your preferences.</li>
            <li>Day-by-day itinerary generation with budget breakdowns.</li>
            <li>Snap Trip — image-based destination recognition and trip planning.</li>
            <li>Maya — an AI travel assistant for travel advice and tips.</li>
            <li>Trip saving, sharing, collaboration, and PDF export.</li>
          </ul>
        </section>

        {/* 3 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            3. Account Registration
          </h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>You must be at least 13 years old to create an account.</li>
            <li>You must provide accurate and complete information during registration.</li>
            <li>You are responsible for maintaining the confidentiality of your password.</li>
            <li>You are responsible for all activity under your account.</li>
            <li>
              Notify us immediately at{" "}
              <a href="mailto:hello@snaptripai.com" className="text-blue-600 hover:underline">
                hello@snaptripai.com
              </a>{" "}
              if you suspect unauthorized access.
            </li>
          </ul>
          <p className="mt-2">
            We reserve the right to suspend or terminate accounts that violate
            these Terms or engage in abusive behavior.
          </p>
        </section>

        {/* 4 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            4. Free & Paid Plans
          </h2>

          <h3 className="font-semibold text-slate-800 mt-4 mb-1">
            4.1 Free Plan
          </h3>
          <ul className="list-disc pl-6 space-y-1">
            <li>Up to 1 full AI-generated trip plan per month unless your account shows additional promotional credits.</li>
            <li>Snap Trip photo detection is free; generating a full itinerary may count toward your monthly trip limit.</li>
            <li>Access to Maya AI travel assistant.</li>
            <li>Trip saving and sharing.</li>
          </ul>

          <h3 className="font-semibold text-slate-800 mt-4 mb-1">
            4.2 Pro Plan (see Stripe checkout for current price)
          </h3>
          <ul className="list-disc pl-6 space-y-1">
            <li>AI trip generation without the free monthly cap. Request limits apply.</li>
            <li>Photo analysis subject to request limits.</li>
            <li>Trip regeneration and customization.</li>
            <li>All free plan features.</li>
          </ul>

          <h3 className="font-semibold text-slate-800 mt-4 mb-1">
            4.3 Per-Trip Credits (see checkout for current price)
          </h3>
          <ul className="list-disc pl-6 space-y-1">
            <li>A credit can be applied to generation or a revision. Further revisions of that same credited trip are included.</li>
            <li>No monthly commitment.</li>
          </ul>
        </section>

        {/* 5 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            5. Payments & Billing
          </h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              All payments are processed securely through{" "}
              <a
                href="https://stripe.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                Stripe
              </a>
              . We do not store your credit card information.
            </li>
            <li>
              Subscription plans renew automatically. You can cancel anytime from
              your account settings.
            </li>
            <li>
              Cancellation takes effect at the end of the current billing period.
              No prorated refunds for partial months.
            </li>
            <li>Prices are in USD and may be subject to applicable taxes.</li>
            <li>
              We reserve the right to change pricing with 30 days&apos; notice. Existing
              subscribers will be notified before any price change applies to
              their account.
            </li>
          </ul>
        </section>

        {/* 6 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            6. Refund Policy
          </h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              <strong>Subscriptions:</strong> You may request a refund within 7
              days of your initial purchase if you have not used the Service
              extensively. Contact{" "}
              <a href="mailto:hello@snaptripai.com" className="text-blue-600 hover:underline">
                hello@snaptripai.com
              </a>
              .
            </li>
            <li>
              <strong>Per-trip purchases:</strong> Non-refundable once a trip plan
              has been generated.
            </li>
            <li>
              <strong>Renewal charges:</strong> Not eligible for refund. Please
              cancel before your renewal date if you wish to stop.
            </li>
          </ul>
        </section>

        {/* 7 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            7. AI-Generated Content
          </h2>
          <p>
            <strong>Important:</strong> All trip plans, itineraries, budget
            estimates, and recommendations are generated by artificial
            intelligence and are provided for informational purposes only.
          </p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>
              AI-generated content may contain inaccuracies, outdated information,
              or errors. Always verify critical details (visa requirements, safety
              advisories, pricing) with official sources before traveling.
            </li>
            <li>
              Budget estimates are approximate and based on general data. Actual
              costs may vary significantly based on season, availability, exchange
              rates, and personal choices.
            </li>
            <li>
              SnapTrip is not a travel agency and does not book flights, hotels,
              or activities on your behalf.
            </li>
            <li>
              We are not responsible for any decisions made based on AI-generated
              recommendations.
            </li>
          </ul>
        </section>

        {/* 8 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            8. User Content & Conduct
          </h2>

          <h3 className="font-semibold text-slate-800 mt-4 mb-1">
            8.1 Your Content
          </h3>
          <p>
            You retain ownership of content you upload (images, notes, trip
            preferences). By uploading content, you grant SnapTrip a limited,
            non-exclusive license to process it for the purpose of providing the
            Service.
          </p>

          <h3 className="font-semibold text-slate-800 mt-4 mb-1">
            8.2 Prohibited Conduct
          </h3>
          <p>You agree not to:</p>
          <ul className="list-disc pl-6 space-y-1 mt-1">
            <li>Use the Service for any unlawful purpose.</li>
            <li>
              Attempt to reverse-engineer, scrape, or extract data from the
              Service systematically.
            </li>
            <li>
              Circumvent rate limits, authentication, or security measures.
            </li>
            <li>Upload malicious, offensive, or illegal content.</li>
            <li>
              Create multiple accounts to abuse free-tier limits.
            </li>
            <li>
              Resell, redistribute, or commercially exploit AI-generated trip
              plans without permission.
            </li>
            <li>Impersonate another person or entity.</li>
          </ul>
        </section>

        {/* 9 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            9. Intellectual Property
          </h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              The SnapTrip name, logo, design, and codebase are owned by SnapTrip
              and protected by intellectual property laws.
            </li>
            <li>
              AI-generated trip plans are provided to you for personal,
              non-commercial use. You may share them with travel companions and
              download them as PDFs for personal use.
            </li>
            <li>
              You may not use SnapTrip&apos;s branding, trademarks, or materials
              without written permission.
            </li>
          </ul>
        </section>

        {/* 10 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            10. Third-Party Services
          </h2>
          <p>
            SnapTrip integrates with third-party services. Your use of these
            services is subject to their respective terms:
          </p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>
              <strong>OpenAI:</strong> Powers trip generation and
              Maya assistant.
            </li>
            <li>
              <strong>Stripe:</strong> Handles payment processing.
            </li>
            <li>
              <strong>Google:</strong> Provides OAuth sign-in.
            </li>
            <li>
              <strong>Unsplash:</strong> Provides destination imagery.
            </li>
          </ul>
          <p className="mt-2">
            We are not responsible for the availability, accuracy, or practices of
            these third-party services.
          </p>
        </section>

        {/* 11 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            11. Limitation of Liability
          </h2>
          <p>
            To the maximum extent permitted by law:
          </p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>
              The Service is provided &quot;as is&quot; and &quot;as available&quot; without
              warranties of any kind, express or implied.
            </li>
            <li>
              We do not guarantee that the Service will be uninterrupted,
              error-free, or secure.
            </li>
            <li>
              SnapTrip shall not be liable for any indirect, incidental, special,
              consequential, or punitive damages arising from your use of the
              Service.
            </li>
            <li>
              Our total liability for any claim related to the Service shall not
              exceed the amount you paid us in the 12 months preceding the claim.
            </li>
          </ul>
        </section>

        {/* 12 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            12. Indemnification
          </h2>
          <p>
            You agree to indemnify and hold harmless SnapTrip and its owners,
            employees, and affiliates from any claims, damages, losses, or
            expenses (including legal fees) arising from:
          </p>
          <ul className="list-disc pl-6 space-y-1 mt-2">
            <li>Your violation of these Terms.</li>
            <li>Your use or misuse of the Service.</li>
            <li>Any content you upload to the Service.</li>
            <li>Any travel decisions made based on AI-generated content.</li>
          </ul>
        </section>

        {/* 13 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            13. Account Termination
          </h2>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              <strong>By you:</strong> You may delete your account at any time.
              Your data will be removed within 30 days.
            </li>
            <li>
              <strong>By us:</strong> We may suspend or terminate your account for
              violation of these Terms, abusive behavior, or non-payment. We will
              provide notice where reasonably possible.
            </li>
            <li>
              Upon termination, your right to use the Service ceases immediately.
              Saved trip data may be deleted.
            </li>
          </ul>
        </section>

        {/* 14 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            14. Governing Law & Disputes
          </h2>
          <p>
            These Terms are governed by the laws of the United States. Any
            disputes arising from these Terms or the Service shall be resolved
            through good-faith negotiation first. If unresolved, disputes shall be
            subject to binding arbitration under the rules of the American
            Arbitration Association (AAA), conducted in English.
          </p>
          <p className="mt-2">
            You waive any right to participate in class-action lawsuits or
            class-wide arbitration.
          </p>
        </section>

        {/* 15 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            15. Severability
          </h2>
          <p>
            If any provision of these Terms is found to be invalid or
            unenforceable, the remaining provisions shall remain in full force and
            effect.
          </p>
        </section>

        {/* 16 */}
        <section>
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            16. Contact Us
          </h2>
          <p>
            For questions about these Terms of Service, contact us at:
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
              <Link
                href="/"
                className="text-blue-600 hover:underline"
              >
                snaptripai.com
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
