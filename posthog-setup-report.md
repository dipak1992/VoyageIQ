<wizard-report>
# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into TripAI (SnapTrip). The integration adds both client-side and server-side event tracking, user identification on every auth flow, exception capture, and a reverse-proxy setup to improve ad-blocker resilience.

## Summary of changes

- **`instrumentation-client.ts`** (new) — Initialises PostHog using the Next.js 15.3+ `instrumentation-client` pattern with `capture_exceptions: true` for automatic error tracking and `/ingest` as the API host.
- **`next.config.ts`** — Added `/ingest` reverse-proxy rewrites and `skipTrailingSlashRedirect: true` so PostHog requests route through the app's domain.
- **`src/lib/posthog-server.ts`** (new) — Singleton `posthog-node` client for server-side event capture and `identify` calls.
- **`src/components/layout/posthog-provider.tsx`** — Removed the `posthog.init()` call from the `useEffect` (now handled by `instrumentation-client.ts`); `PostHogProvider` wrapper and manual pageview tracking retained.
- **`src/app/auth/login/page.tsx`** — Captures `user_logged_in` and `captureException` on login error.
- **`src/app/auth/signup/page.tsx`** — Captures `user_signed_up` and `captureException` on signup error.
- **`src/app/pricing/page.tsx`** — Captures `checkout_started` with `price_type` property before redirecting to Stripe.
- **`src/app/snap-trip/page.tsx`** — Captures `snap_trip_upload` with file size and type when the user triggers image analysis.
- **`src/app/api/auth/login/route.ts`** — Server-side `identify` + `user_logged_in` capture after successful credential verification.
- **`src/app/api/auth/register/route.ts`** — Server-side `identify` + `user_signed_up` capture after account creation (alongside existing DB analytics).
- **`src/app/api/auth/google/callback/route.ts`** — Server-side `identify` + `google_auth` capture (with `is_new_user` property) after OAuth callback.
- **`src/app/api/stripe/webhook/route.ts`** — Server-side `subscription_activated`, `trip_credit_purchased`, and `subscription_canceled` captures in the Stripe webhook handler.

## Events

| Event | Description | File |
|---|---|---|
| `user_signed_up` | User completes email registration | `src/app/auth/signup/page.tsx`, `src/app/api/auth/register/route.ts` |
| `user_logged_in` | User logs in with email/password | `src/app/auth/login/page.tsx`, `src/app/api/auth/login/route.ts` |
| `google_auth` | User authenticates via Google OAuth | `src/app/api/auth/google/callback/route.ts` |
| `checkout_started` | User initiates Stripe checkout | `src/app/pricing/page.tsx` |
| `subscription_activated` | Stripe webhook confirms Pro subscription | `src/app/api/stripe/webhook/route.ts` |
| `trip_credit_purchased` | Stripe webhook confirms per-trip credit | `src/app/api/stripe/webhook/route.ts` |
| `subscription_canceled` | Stripe webhook confirms cancellation | `src/app/api/stripe/webhook/route.ts` |
| `snap_trip_upload` | User uploads image to Snap Trip | `src/app/snap-trip/page.tsx` |

## Next steps

We've built a dashboard and 5 insights to keep an eye on user behaviour:

- **Dashboard — Analytics basics**: https://us.posthog.com/project/375381/dashboard/1449389
- **New Signups by Method**: https://us.posthog.com/project/375381/insights/DRsfgTYA
- **Signup → Checkout → Subscription Funnel**: https://us.posthog.com/project/375381/insights/YocZO4ET
- **Daily Active Users (Logins)**: https://us.posthog.com/project/375381/insights/UuhLZQqr
- **Snap Trip Feature Usage**: https://us.posthog.com/project/375381/insights/0JKzZeAk
- **Revenue Events Weekly**: https://us.posthog.com/project/375381/insights/wpmClMZO

### Agent skill

We've left an agent skill folder in your project. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.

</wizard-report>
