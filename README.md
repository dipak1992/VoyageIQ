# SnapTripAI — Travel Decision Hub from a Photo

> **Turn travel inspiration into a trip you can actually take.**

SnapTripAI is a production-ready travel decision hub. Upload any travel photo, paste a Google Maps/travel link, or ask a plain-English question like `5 days under $900 from Dallas` — SnapTripAI checks cost, ease, season, visa friction, hidden costs, airport transfer simplicity, and traveler fit before building the itinerary.

ChatGPT gives ideas. SnapTripAI tells you which trip you can actually take, what it will really cost, what can go wrong, and what to do next.

**Live at:** [snaptripai.com](https://snaptripai.com)

---

## Table of Contents

1. [What It Does](#what-it-does)
2. [Core Features](#core-features)
3. [How It Works](#how-it-works)
4. [Pricing & Paywall](#pricing--paywall)
5. [Tech Stack](#tech-stack)
6. [Project Structure](#project-structure)
7. [Pages & Routes](#pages--routes)
8. [API Routes](#api-routes)
9. [AI Pipeline](#ai-pipeline)
10. [Nepal / Himalayan Module](#nepal--himalayan-module)
11. [Authentication](#authentication)
12. [Database Schema (Prisma)](#database-schema-prisma)
13. [Stripe Integration](#stripe-integration)
14. [Email (Resend)](#email-resend)
15. [Push Notifications](#push-notifications)
16. [Analytics (PostHog)](#analytics-posthog)
17. [Environment Variables](#environment-variables)
18. [Local Development](#local-development)
19. [Deployment (Vercel + Neon)](#deployment-vercel--neon)

---

## What It Does

SnapTripAI solves the biggest pain point in travel planning: **travelers do not know which trip is realistic enough to plan**. Users start from inspiration and get:

- **Destination detection** — AI identifies the location from any travel photo using OpenAI + Google Vision
- **Cheapest Realistic Trip Finder** — natural-language searches like `5 days under $900 from Dallas`
- **Travel Confidence Score** — budget, visa, weather, transit, safety, crowd, pace, and hidden-cost realism
- **Hidden Cost Detector** — permits, transfers, baggage-like buffers, tips, SIM/eSIM, taxis, visa fees, emergency cushion
- **Airport Transfer Simplicity Score** — whether landing will be easy, tiring, confusing, or scam-prone
- **Visa Complexity Score** — planning risk by destination, with explicit “verify before booking” guidance
- **Decision cards** — cost, budget status, best month, hidden costs, stress level, family reality, watch-out, better-if
- **Smart rewrites** — make cheaper, make easier, weather-safe, stress-free, reduce walking, avoid crowds, weekend escape
- **Trip readiness checklist** — flights, stay, visa, packing, bookings, notes, sharing, export
- **Day-by-day itinerary** — generated after the trip passes the decision layer
- **Shareable trip link** — share `/trip/[shareId]` with anyone, no account needed to view
- **PDF export and collaboration** — premium operational tools after the trip is worth keeping

---

## Core Features

### 🔍 Snap Mode (Photo → Trip)
- Upload any photo (JPG, PNG, WebP, up to 10MB)
- Client-side image compression before upload (cuts upload size 60–70%)
- EXIF GPS extraction — if the photo has GPS metadata, location is confirmed automatically
- OpenAI + Google Vision API for destination identification
- Confidence scoring: `high` / `medium` / `low` with fallback to Google Vision
- Alternative location suggestions when confidence is low
- Animated scan-line UI during analysis with fun travel facts

### 🔗 URL Mode (Link → Trip)
- Paste any Google Maps URL, YouTube travel video, or travel blog link
- Extracts destination from Open Graph metadata or Google Maps coordinates
- Reverse geocoding via Google Maps API

### 🧭 Vibe Wizard (No Photo → Trip)
- 4-step wizard: duration → budget → traveler type → vibe
- AI picks the best destination based on answers
- No photo or link required — great for "surprise me" planning
- Guest-friendly: no signup required to complete the wizard

### 💸 Cheapest Realistic Trip Finder
- Accepts plain-English requests such as `5 days under $900 from Dallas`
- Parses budget, days, departure city, traveler type, passport country, and month
- Returns 3–5 decision cards that answer “Can I realistically take this?”
- Shows confidence, budget status, realistic cost, airport transfer simplicity, visa complexity, stress, weather, and hidden-cost risk

### 📋 Trip Output
Every generated trip includes:
- **Destination header** — city, country, region, travel confidence score
- **Decision signals** — budget status, visa complexity, airport transfer simplicity, hidden-cost risk, stress level, weather risk
- **Score bars** — budget fit, interest match, ease of travel, group compatibility
- **Hidden-cost warnings** — costs travelers forget before booking
- **Budget vs comfort slider** — shows tradeoffs between cheapest realistic and higher-comfort versions
- **Logistics reality panel** — arrival, visa, family reality, stress-free summary
- **Readiness checklist** — flights, stay, visa, packing, bookings
- **Day-by-day itinerary** — timed activities with icons, descriptions, tips
- **Budget breakdown** — flights, stay, food, activities, transit, airport transfer, visa/permits, emergency buffer
- **Accommodation picks** — hotel name, area, style, price/night, star rating
- **Restaurant picks** — name, cuisine, price range, must-try dishes
- **Shareable link** — public `/trip/[shareId]` page

### 🗺️ Dashboard
- Recent trips with quick access
- AI memory — saved travel preferences (pace, budget style, interests)
- Smart ideas — make a saved trip cheaper, easier, or better timed
- Activity alerts — readiness checklist, seasonal timing, budget shifts
- Snap widget — upload a photo directly from dashboard
- Trips in motion — continue, improve, check readiness
- Power features — compare trips, budget tools, collaboration, alerts

### 💬 Maya AI Chat
- Contextual trip assistant, not a generic travel chatbot
- Answers why a trip is over budget, what to book first, whether kids can handle it, and what could go wrong
- Free tier: 5 messages/month
- Pro: expanded contextual trip help
- Lives best inside trip detail, budget, checklist, and Nepal trek context

### 🏔️ Nepal / Himalayan Expert Module
- Dedicated Nepal planning engine (separate from the main AI pipeline)
- 15 curated treks/routes from Poon Hill to Three Passes, Upper Dolpo, Kanchenjunga, and Pokhara + Chitwan
- Real altitude data, permit costs (TIMS, national park fees), teahouse-by-teahouse itineraries
- Trek readiness score, altitude risk, guide requirement, permit/rule checker, fitness match, season fit
- Altitude safety actions and gear checklist built in
- **Always free** — Himalayan trek plans never consume a trip credit

### 🌍 Destination Explorer
- Browse realistic destination ideas
- Each country page has a confidence-check planning entry point
- Filter by continent
- Popular country cards with images

### 📖 Blog
- Travel guides and destination content
- SEO-optimized static pages
- FAQ content per destination

### 🔔 Push Notifications
- Web push via VAPID keys
- Trip reminders
- Seasonal travel alerts
- Budget shift notifications

### 🤝 Collaboration
- Share trip with a travel partner
- Collaborative notes
- Role-based access (Pro feature)

### 📤 Trip Sharing
- Public shareable link for any saved trip
- Open Graph image generation for social sharing
- View-only for non-logged-in users
- "Make it yours" CTA to duplicate the trip

### 🎯 Referral System
- Unique referral URL per user
- Track referral conversions

---

## How It Works

```
User uploads photo / pastes URL / asks "5 days under $900 from Dallas"
         ↓
[Client] Image compressed (resizeImage) + EXIF GPS extracted
         ↓
[API] /api/trip/from-image or /api/trip/from-url
         ↓
[AI] Google Vision extracts visual evidence, then OpenAI analyzes image/URL
     + Google Vision API for landmark detection
         ↓
[AI] Destination identified with confidence score
     + Alternative locations suggested
         ↓
[Client] User reviews detection or cheapest-trip decision cards
         ↓
[API] /api/trip/generate
         ↓
[AI Pipeline] runTripPipeline()
  - buildUserPrompt() → structured prompt with destination, days, budget, traveler type, interests, season
  - OpenAI generates: itinerary, budget, accommodations, restaurants, tips
  - buildItinerary() → day-by-day with timed activities
  - buildAccommodations() → hotel picks with metadata
  - buildRestaurants() → food picks with metadata
  - scoring/engine.ts → trip fit score (budget fit, vibe match, ease of travel)
  - trip-confidence.ts → confidence, visa, hidden costs, airport transfer, stress, family reality, smart actions
         ↓
[DB] Trip saved to Postgres (Neon) via Prisma
         ↓
[Client] Decision hub displayed: confidence, budget, logistics, itinerary, checklist, share/export
```

---

## Pricing & Paywall

### Plans

| Feature | Free | Trip Pack | Premium Trip | Pro Monthly | Pro Yearly |
|---------|------|-----------|--------------|-------------|------------|
| Price | $0 | $9.99 / 3 credits | $14.99 one-time | $9.99/mo | $79/yr |
| Realistic trip checks | 1/month | 3 credits | 1 polished trip | High-volume | High-volume |
| Snap Mode detection | ✓ | ✓ | ✓ | ✓ | ✓ |
| Basic confidence score | ✓ | ✓ | ✓ | ✓ | ✓ |
| Budget breakdown | Basic | Full | Full | Full | Full |
| Costs travelers forget | Basic | Full | Full | Full | Full |
| Make cheaper/easier/weather-safe | 1 basic rewrite | ✓ | ✓ | ✓ | ✓ |
| Compare mode | ✗ | Limited | Compare 3 options | ✓ | ✓ |
| Readiness checklist | Basic | ✓ | ✓ | Advanced | Advanced |
| Nepal trek matcher | ✓ Always free | ✓ | ✓ | ✓ | ✓ |
| Contextual Maya | 5 msg/mo | 5 msg/mo | Trip-specific | Expanded | Expanded |
| Collaboration/export | ✗ | Export | Export | ✓ | ✓ |
| Save/share | Branded | ✓ | ✓ | Unbranded options | Unbranded options |

### Paywall Logic

The paywall is enforced server-side in `src/lib/trip-limits.ts`:

1. **Pro users** (`plan === "pro"` and `planExpiresAt > now`) → high-volume premium planning
2. **Trip credits** (`tripCredits > 0`) → deduct 1 credit per generation
3. **Free tier** → `monthlyTripsUsed < FREE_TRIPS_PER_MONTH` (currently 1)
4. **Blocked** → redirect to `/pricing` with feature context

Monthly counters reset automatically at the start of each calendar month.

### Stripe Products

Stripe price types supported:
- `pro_monthly` — recurring monthly subscription
- `pro_yearly` — recurring yearly subscription
- `per_trip` — one-time payment for 1 trip credit ($4.99)
- `first_trip` — discounted first trip credit ($2.99, 40% off)
- `trip_pack` — 3 premium trip credits
- `premium_trip` — one polished premium trip

Stripe webhooks handle:
- `checkout.session.completed` → upgrade user plan or add trip credits
- `customer.subscription.deleted` → downgrade to free
- `invoice.payment_failed` → handle failed renewals

### Feature-Gated Upsell

The pricing page accepts `?feature=` query params to show contextual upsell copy:

| Feature param | Upsell message |
|--------------|----------------|
| `make_cheaper` | "Pro unlocks cheaper regenerations, smart budget comparisons, and constraint-based trip rewrites." |
| `compare` | "Pro gives you compare mode, confidence explanations, and smarter saved-trip decisions." |
| `collaboration` | "Pro adds collaboration roles, share-ready exports, notes, and planning boards." |
| `smart_alerts` | "Pro tracks seasonal timing, budget shifts, saved-trip updates, and cheaper options." |
| `dashboard_memory` | "Pro makes saved preferences work harder across trips, ideas, alerts, and budget tools." |
| `concierge` | "Pro is best for bigger trips that need revisions, exports, and deeper planning support." |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16.2 (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS v4 |
| UI Components | shadcn/ui + Base UI |
| Animation | Framer Motion 12 |
| AI | OpenAI Responses API (default: gpt-5.5) |
| Vision | Google Cloud Vision API |
| Database | PostgreSQL via Neon (serverless) |
| ORM | Prisma 7 with `@prisma/adapter-neon` |
| Auth | Custom JWT (jose + bcryptjs) |
| Payments | Stripe (subscriptions + one-time) |
| Email | Resend |
| Push | Web Push (VAPID) |
| Analytics | PostHog |
| PDF | jsPDF |
| Charts | Recharts |
| Deployment | Vercel |
| Image CDN | Unsplash (editorial images) |

---

## Project Structure

```
TripAI/
├── prisma/                    # Database schema & migrations
├── public/                    # Static assets
├── scripts/                   # Utility scripts
└── src/
    ├── app/                   # Next.js App Router pages
    │   ├── page.tsx           # Landing page
    │   ├── api/               # API routes
    │   ├── auth/              # Auth pages (login, signup, reset)
    │   ├── dashboard/         # User dashboard
    │   ├── snap-trip/         # Main trip generation page
    │   ├── trip/[shareId]/    # Public shared trip view
    │   ├── trips/             # Saved trips list
    │   ├── plan/[country]/    # Country-specific planning
    │   ├── nepal/             # Nepal/Himalayan expert module
    │   ├── trek/              # Trek detail pages
    │   ├── pricing/           # Pricing & checkout
    │   ├── destinations/      # Country explorer
    │   ├── explore/           # Trip inspiration
    │   ├── inspire/           # AI trip ideas
    │   ├── budget/            # Budget planning tool
    │   ├── bucket-list/       # Bucket list feature
    │   ├── chat/              # Maya AI chat
    │   ├── blog/              # Travel blog
    │   ├── account/           # Account settings
    │   ├── notifications/     # Notification center
    │   ├── shared/            # Shared trips gallery
    │   ├── about/             # About page
    │   ├── privacy/           # Privacy policy
    │   └── terms/             # Terms of service
    ├── components/
    │   ├── brand/             # Logo component
    │   ├── landing/           # Landing page sections
    │   │   ├── comparison-table.tsx
    │   │   ├── faq.tsx
    │   │   └── testimonials.tsx
    │   ├── layout/            # Header, Footer, Providers
    │   ├── onboarding/        # Onboarding quiz
    │   ├── planner/           # Trip planner UI components
    │   ├── public/            # Public-facing conversion components
    │   ├── results/           # Trip result display components
    │   ├── trek/              # Trek-specific components
    │   ├── trip/              # Trip detail components
    │   └── ui/                # shadcn/ui primitives
    ├── hooks/
    │   ├── use-auth.ts        # Auth context hook
    │   ├── use-trip.ts        # Trip generation hook
    │   └── use-user-plan.ts   # Plan/quota hook
    └── lib/
        ├── ai/                # AI pipeline
        │   ├── pipeline.ts    # Main trip generation pipeline
        │   ├── client.ts      # OpenAI API client
        │   ├── google-vision.ts # Google Vision integration
        │   ├── prompts.ts     # AI prompt templates
        │   └── cache.ts       # Response caching
        ├── nepal/             # Nepal-specific logic
        │   ├── index.ts
        │   ├── treks.ts       # Trek definitions
        │   ├── itinerary.ts   # Trek itinerary builder
        │   ├── budget.ts      # Nepal budget engine
        │   ├── permits.ts     # Permit costs
        │   ├── safety.ts      # Safety warnings
        │   └── scoring.ts     # Trek fit scoring
        ├── scoring/           # Trip scoring engine
        ├── budget/            # Budget calculation engine
        ├── destinations/      # Destination content
        ├── blog/              # Blog posts & FAQs
        ├── snap/              # Image utilities
        │   └── image-utils.ts # Resize + EXIF extraction
        ├── auth.ts            # JWT auth helpers
        ├── prisma.ts          # Prisma client singleton
        ├── stripe.ts          # Stripe client
        ├── email.ts           # Resend email helpers
        ├── push.ts            # Web push helpers
        ├── trip-limits.ts     # Paywall enforcement
        ├── rate-limit.ts      # API rate limiting
        ├── analytics.ts       # PostHog server-side
        └── editorial-images.ts # Curated image URLs
```

---

## Pages & Routes

| Route | Description | Auth Required |
|-------|-------------|---------------|
| `/` | Landing page | No |
| `/snap-trip` | Main trip generation (photo/URL/wizard) | No (save requires auth) |
| `/trip/[shareId]` | Public shared trip view | No |
| `/dashboard` | User dashboard | Yes |
| `/trips` | Saved trips list | Yes |
| `/trips/[id]` | Individual saved trip | Yes |
| `/plan/[country]` | Country-specific trip planning | No |
| `/nepal` | Nepal/Himalayan expert hub | No |
| `/trek` | Trek listing | No |
| `/trek/[slug]` | Individual trek detail | No |
| `/destinations` | Country explorer (77+ countries) | No |
| `/destinations/[country]` | Country detail page | No |
| `/explore` | Trip inspiration feed | No |
| `/inspire` | AI trip idea generator | No |
| `/budget` | Budget planning tool | No |
| `/bucket-list` | Bucket list manager | Yes |
| `/chat` | Maya AI chat | No (limited) |
| `/pricing` | Pricing & checkout | No |
| `/blog` | Travel blog index | No |
| `/blog/[slug]` | Blog post | No |
| `/account` | Account settings & preferences | Yes |
| `/notifications` | Notification center | Yes |
| `/shared` | Public shared trips gallery | No |
| `/auth/login` | Login | No |
| `/auth/signup` | Sign up | No |
| `/auth/forgot-password` | Password reset request | No |
| `/auth/reset-password` | Password reset | No |
| `/about` | About page | No |
| `/privacy` | Privacy policy | No |
| `/terms` | Terms of service | No |

---

## API Routes

### Auth
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/register` | POST | Create account (email + password) |
| `/api/auth/login` | POST | Login, returns JWT cookie |
| `/api/auth/logout` | POST | Clear auth cookie |
| `/api/auth/me` | GET | Get current user |
| `/api/auth/google` | GET | Initiate Google OAuth |
| `/api/auth/google/callback` | GET | Google OAuth callback |
| `/api/auth/forgot-password` | POST | Send password reset email |
| `/api/auth/reset-password` | POST | Reset password with token |
| `/api/auth/verify-email` | GET | Verify email address |
| `/api/auth/resend-verification` | POST | Resend verification email |

### Trip Generation
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/trip/from-image` | POST | Analyze photo → detect destination |
| `/api/trip/from-url` | POST | Analyze URL → detect destination |
| `/api/trip/generate` | POST | Generate full trip plan (paywall enforced) |
| `/api/trip/regenerate` | POST | Regenerate with feedback (Pro) |
| `/api/trip/customize` | POST | Customize trip settings (Pro) |
| `/api/trip/inspire` | POST | Generate trip inspiration ideas |

### Trip Management
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/trip/save` | POST | Save trip to account |
| `/api/trip/list` | GET | List user's saved trips |
| `/api/trip/[id]` | GET/DELETE | Get or delete a trip |
| `/api/trip/[id]/itinerary` | GET | Get trip itinerary |
| `/api/trip/share` | POST | Generate shareable link |
| `/api/trip/publish` | POST | Publish trip to public gallery |
| `/api/trip/duplicate` | POST | Duplicate a trip |
| `/api/trip/collaborate` | POST | Add collaborator (Pro) |
| `/api/trip/notes` | POST | Add/update trip notes |
| `/api/trip/remind` | POST | Set trip reminder |
| `/api/trips/public` | GET | Get public trips gallery |

### User & Plan
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/user/plan` | GET | Get user's plan, usage, credits |
| `/api/user/profile` | GET/POST | Get or update user profile |

### Payments
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/stripe/checkout` | POST | Create Stripe checkout session |
| `/api/stripe/portal` | POST | Open Stripe billing portal |
| `/api/stripe/webhook` | POST | Handle Stripe webhook events |

### Other
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/chat` | POST | Maya AI chat message |
| `/api/chat/status` | GET | Chat quota status |
| `/api/referral` | GET/POST | Referral link management |
| `/api/trek/inquiry` | POST | Trek inquiry form |
| `/api/push/subscribe` | POST | Subscribe to push notifications |
| `/api/push/unsubscribe` | POST | Unsubscribe from push |
| `/api/push/send` | POST | Send push notification (admin) |

---

## AI Pipeline

The core trip generation pipeline lives in `src/lib/ai/pipeline.ts`:

```typescript
runTripPipeline(input: TripInputData): Promise<TripResult>
```

**Input:**
```typescript
{
  destination: string        // "Kyoto, Japan"
  days: number               // 7
  budget: number             // 2100
  travelerType: string       // "couple"
  travelPace: string         // "moderate"
  interests: string[]        // ["culture", "food", "history"]
  season: string             // "spring"
  departureCity?: string     // "Chicago"
}
```

**Pipeline steps:**
1. `buildUserPrompt()` — constructs a detailed structured prompt
2. `aiJsonRequest()` — calls OpenAI Responses API with JSON output
3. `buildItinerary()` — converts AI output to typed day-by-day structure
4. `buildAccommodations()` — hotel picks with metadata
5. `buildRestaurants()` — food picks with metadata
6. `scoring/engine.ts` — calculates trip fit scores (0–100)
7. Returns typed `TripResult` saved to Postgres

**Image analysis pipeline** (`/api/trip/from-image`):
1. Receive multipart form data
2. Detect MIME type + validate
3. Extract GPS from EXIF (if available)
4. Call Google Vision for OCR/landmark/web evidence, then OpenAI vision with that structured context
5. Call Google Vision API in parallel for landmark/entity detection
6. Merge results with confidence scoring
7. Reverse geocode GPS coordinates if available
8. Return `ImageAnalysis` with location, confidence, alternatives

---

## Nepal / Himalayan Module

The Nepal module (`src/lib/nepal/`) is a specialized planning engine separate from the main AI pipeline:

- **`treks.ts`** — 5 trek definitions with waypoints, altitude profiles, difficulty ratings
- **`itinerary.ts`** — day-by-day teahouse itinerary builder for each trek
- **`budget.ts`** — permit costs, teahouse prices, gear estimates by season
- **`permits.ts`** — TIMS card, national park entry fees, restricted area permits
- **`safety.ts`** — altitude sickness warnings, acclimatization rules, emergency contacts
- **`scoring.ts`** — fitness-based trek matching (beginner/intermediate/advanced)

Trek plans are **always free** — they never consume a trip credit. This is enforced in the trip access check.

---

## Authentication

Custom JWT-based auth (no NextAuth):

- **Registration** — email + password, bcrypt hashing, email verification via Resend
- **Login** — JWT signed with `jose`, stored as `httpOnly` cookie
- **Google OAuth** — OAuth 2.0 flow via `/api/auth/google`
- **Password reset** — time-limited token sent via email
- **Email verification** — required before full access
- **Session** — `useAuth()` hook reads `/api/auth/me` on mount

JWT payload:
```typescript
{ userId: string, email: string, iat: number, exp: number }
```

---

## Database Schema (Prisma)

Key models in `prisma/schema.prisma`:

```
User
  id, email, password, name, avatar
  plan (free | pro), isPremium, planExpiresAt
  tripCredits, monthlyTripsUsed, monthlyTripsResetAt
  emailVerified, googleId
  travelPreferences (JSON)
  referralCode, referredBy

Trip
  id, shareId (unique public ID)
  userId, title, destination
  days, budget, travelerType, travelPace, season
  status (draft | published)
  destinations → Destination[]

Destination
  tripId, destinationSlug, name, country
  tripFitScore, budgetFitScore, vibeFitScore, easeScore
  itinerary → DayPlan[]
  accommodations → Accommodation[]
  restaurants → Restaurant[]
  budgetBreakdown → BudgetItem[]

DayPlan
  destinationId, dayNumber, theme
  items → ItineraryItem[]

ItineraryItem
  dayPlanId, time, title, description
  type (activity | meal | transport | rest)
  cost, tip, icon

PushSubscription
  userId, endpoint, p256dh, auth

ReferralLink
  userId, code, clicks, conversions
```

---

## Stripe Integration

`src/lib/stripe.ts` — Stripe client singleton

**Checkout flow:**
1. User clicks upgrade → `POST /api/stripe/checkout`
2. Server creates Stripe Checkout Session with `success_url` and `cancel_url`
3. User completes payment on Stripe-hosted page
4. Stripe webhook fires `checkout.session.completed`
5. Webhook handler upgrades user plan or adds trip credits in DB

**Webhook events handled** (`/api/stripe/webhook`):
- `checkout.session.completed` — upgrade plan / add credits
- `customer.subscription.updated` — sync plan status
- `customer.subscription.deleted` — downgrade to free
- `invoice.payment_failed` — handle failed renewal

**Billing portal:**
- `POST /api/stripe/portal` → redirect to Stripe Customer Portal
- Users can cancel, update payment method, view invoices

---

## Email (Resend)

`src/lib/email.ts` — email sending via Resend API

Emails sent:
- **Welcome email** — on registration
- **Email verification** — verify email address
- **Password reset** — reset link with expiry
- **Trip saved confirmation** — when user saves a trip
- **Trek inquiry confirmation** — when user submits trek inquiry

---

## Push Notifications

`src/lib/push.ts` — Web Push via VAPID keys

Notification types:
- Trip reminders (before departure date)
- Seasonal travel alerts
- Budget shift notifications
- New feature announcements

Subscription stored in `PushSubscription` table. Users can subscribe/unsubscribe from `/account` settings.

---

## Analytics (PostHog)

PostHog is used for product analytics:

- **Client-side** — `posthog-js` via `PostHogProvider` in `providers.tsx`
- **Server-side** — `posthog-node` for server events

Key events tracked:
- `checkout_started` — when user initiates checkout
- `trip_generated` — when AI generates a trip
- `photo_uploaded` — when user uploads a photo
- `destination_detected` — when AI identifies a destination
- `trip_saved` — when user saves a trip
- `trip_shared` — when user shares a trip
- `cheapest_trip_search` — when a user runs the realistic trip finder
- `cheapest_trip_selected` — when a user selects a decision card from the finder
- `confidence_score_viewed` — when a saved trip detail page displays the confidence panel
- `hidden_costs_viewed` — when hidden-cost warnings are exposed on a saved trip
- `make_cheaper_clicked` — when a user requests a cheaper version
- `make_easier_clicked` — when a user requests an easier version
- `weather_safe_clicked` — when a user requests a weather-safe version
- `stress_free_clicked` — when a user requests a lower-stress version
- `nepal_readiness_viewed` — when Nepal trek readiness is shown
- `pricing_from_confidence_action` — when a confidence-related paywall sends a user to pricing

---

## Environment Variables

Create `.env.local` from `.env.example`:

```bash
# Database
DATABASE_URL=postgresql://...

# Auth
JWT_SECRET=your-jwt-secret-min-32-chars
NEXTAUTH_URL=http://localhost:3000

# AI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-5.5
OPENAI_FAST_MODEL=gpt-5.5
GOOGLE_CLOUD_VISION_KEY=...
GOOGLE_MAPS_API_KEY=...

# Google OAuth
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_PRO_MONTHLY=price_...
STRIPE_PRICE_PRO_YEARLY=price_...
STRIPE_PRICE_PER_TRIP=price_...
STRIPE_PRICE_FIRST_TRIP=price_...
STRIPE_PRICE_TRIP_PACK=price_...
STRIPE_PRICE_PREMIUM_TRIP=price_...

# Email
RESEND_API_KEY=re_...
FROM_EMAIL=noreply@snaptripai.com

# Push Notifications
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:hello@snaptripai.com

# Analytics
NEXT_PUBLIC_POSTHOG_KEY=phc_...
NEXT_PUBLIC_POSTHOG_HOST=https://app.posthog.com

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Local Development

```bash
# 1. Clone the repo
git clone https://github.com/dipak1992/VoyageIQ.git
cd VoyageIQ/TripAI

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env.local
# Edit .env.local with your keys

# 4. Set up the database
npx prisma generate
npx prisma db push

# 5. Run the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Useful commands:**
```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run lint         # ESLint
npx tsc --noEmit     # TypeScript type check
npx prisma studio    # Database GUI
npx prisma db push   # Push schema changes
```

---

## Deployment (Vercel + Neon)

**Database:** [Neon](https://neon.tech) — serverless Postgres with connection pooling via `@prisma/adapter-neon`

**Hosting:** [Vercel](https://vercel.com) — automatic deployments from `main` branch

**Deployment steps:**
1. Push to `main` → Vercel auto-deploys
2. Set all environment variables in Vercel dashboard
3. Add Stripe webhook endpoint: `https://snaptripai.com/api/stripe/webhook`
4. Configure Google OAuth redirect URI for production domain

**`vercel.json`** configures:
- Function memory/timeout for AI routes
- Rewrites for clean URLs

---

## Key Design Decisions

- **No NextAuth** — custom JWT auth for full control over session shape and cookie behavior
- **Guest-first flow** — users can generate a trip without signing up; signup is only required to save
- **Client-side image compression** — reduces upload size 60–70% before sending to API
- **Parallel AI + Vision** — Claude and Google Vision run in parallel for faster detection
- **Nepal always free** — strategic decision to drive organic traffic from trekking community
- **Per-trip credits** — lower barrier to entry than subscription-only; credits never expire
- **Prisma + Neon** — serverless-compatible ORM with connection pooling for Vercel edge functions
- **PostHog** — self-hostable analytics with feature flags for A/B testing
