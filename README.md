# SnapTrip AI — Snap a Photo. Get a Trip Plan.

SnapTrip is an AI-powered travel planner that turns any photo into a complete trip itinerary. Upload a travel photo from Instagram, TikTok, or your camera roll — the AI detects the destination and generates a full day-by-day plan with budget, hotels, and restaurants in seconds.

**Live:** [snaptripai.com](https://snaptripai.com)

---

## What it does

Upload any travel photo and SnapTrip:

1. **Detects the location** — reads GPS metadata, visible text (geotags, signs, captions), landmark recognition via Google Vision, and visual analysis via Claude AI
2. **Builds a full itinerary** — day-by-day schedule with activities, time slots, and local tips
3. **Calculates a real budget** — cost-of-living calibrated per country, broken down by category
4. **Recommends hotels & restaurants** — curated picks matched to your travel style and budget
5. **Generates a shareable link** — share your trip plan with travel buddies; each shared link has a custom social preview card

---

## Main features

| Feature | Details |
|---|---|
| **Snap Mode** | Upload photo → AI detects place → full trip plan in ~60 seconds |
| **Country Planner** | Manual destination entry with preferences (budget, pace, interests, traveler type) |
| **Nepal Expert Mode** | Dedicated trekking database with altitude data, permit costs, and teahouse itineraries |
| **Maya AI Chat** | In-trip AI assistant for follow-up questions and itinerary adjustments |
| **Trip Sharing** | Shareable links with dynamic OG images for social previews |
| **Reels View** | TikTok-style swipeable trip cards for mobile browsing |
| **Push Notifications** | Web push for trip updates (PWA-ready) |
| **Pro Subscription** | Unlimited trips, all days unlocked, unlimited Maya chat via Stripe |
| **$2.99 First Trip** | Discounted first per-trip purchase for new users |

---

## Benefits

- **No forms** — one photo replaces destination research, preference surveys, and hours of planning
- **Real budgets** — not generic estimates; calibrated daily rates per country (Nepal $45/day, Japan $160/day, etc.)
- **Works from social media** — screenshots from Instagram, TikTok, and Pinterest work just as well as camera photos
- **Shareable & collaborative** — every trip gets a public link; anyone can duplicate and customize it
- **Fast** — parallel GPS + Claude AI detection; average plan ready in under 60 seconds

---

## Tech stack

- **Framework:** Next.js (App Router, TypeScript)
- **AI:** Anthropic Claude (Haiku for detection, Sonnet for planning)
- **Vision:** Google Cloud Vision API (landmark detection fallback)
- **Database:** PostgreSQL via Prisma ORM (Neon serverless)
- **Auth:** JWT with bcrypt, email verification
- **Payments:** Stripe (subscriptions + per-trip credits)
- **Email:** Resend (welcome sequence, trip-ready, first-trip follow-up)
- **Analytics:** PostHog
- **Images:** Unsplash API (destination photos)
- **Push:** Web Push API with VAPID keys
- **Deployment:** Vercel

---

## Run locally

### Prerequisites

- Node.js 18+
- PostgreSQL database (local or [Neon](https://neon.tech) free tier)
- Anthropic API key ([console.anthropic.com](https://console.anthropic.com))

### 1. Clone and install

```bash
git clone https://github.com/dipak1992/VoyageIQ.git
cd VoyageIQ
npm install
```

### 2. Configure environment variables

Copy the example and fill in your values:

```bash
cp .env.example .env.local
```

**Required to run:**

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/tripai"

# Auth
JWT_SECRET="your-random-secret-32-chars-min"

# AI (leave ANTHROPIC_API_KEY empty + set USE_MOCK=true to use mock data without API calls)
ANTHROPIC_API_KEY="sk-ant-..."
USE_MOCK="false"

# App URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

**Optional (features degrade gracefully without these):**

```env
# Email (Resend — skip to disable emails)
RESEND_API_KEY="re_..."
FROM_EMAIL="SnapTrip <onboarding@resend.dev>"

# Payments (Stripe — skip to disable Pro/checkout)
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
STRIPE_PRICE_PRO_MONTHLY="price_..."
STRIPE_PRICE_PRO_YEARLY="price_..."
STRIPE_PRICE_PER_TRIP="price_..."
STRIPE_PRICE_FIRST_TRIP="price_..."

# Google Vision (improves photo detection for low-confidence images)
GOOGLE_CLOUD_VISION_KEY="AIza..."

# Unsplash (destination photos in trip cards)
UNSPLASH_ACCESS_KEY="..."

# Push notifications (Web Push VAPID)
NEXT_PUBLIC_VAPID_PUBLIC_KEY="..."
VAPID_PRIVATE_KEY="..."
VAPID_SUBJECT="mailto:hello@snaptripai.com"

# Analytics (PostHog)
NEXT_PUBLIC_POSTHOG_KEY="phc_..."
NEXT_PUBLIC_POSTHOG_HOST="https://app.posthog.com"
```

> **Tip:** Set `USE_MOCK="true"` to run the full UI with realistic fake trip data — no API keys needed at all.

### 3. Set up the database

```bash
npx prisma db push
```

This creates all tables. For a fresh local Postgres instance:

```bash
# macOS (Homebrew)
brew install postgresql && brew services start postgresql
createdb tripai
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Generate VAPID keys (push notifications)

```bash
npx web-push generate-vapid-keys
```

Copy the output into `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`.

---

## Deploy

The fastest path is Vercel:

1. Push to GitHub
2. Import the repo at [vercel.com/new](https://vercel.com/new)
3. Add all env vars from `.env.local` in the Vercel dashboard
4. Run `npx prisma db push` against your production database URL

After first deploy, run the DB migration:

```bash
DATABASE_URL="your-prod-url" npx prisma db push
```
