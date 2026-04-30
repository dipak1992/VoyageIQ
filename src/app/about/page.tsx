import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { JourneySteps, PublicConversionStrip, PublicTrustBar } from "@/components/public/public-conversion";
import {
  Camera,
  MapPin,
  Heart,
  Lightbulb,
  Mountain,
  Users,
  ArrowRight,
  Mail,
  Zap,
  Globe,
  Sparkles,
  SlidersHorizontal,
  Compass,
  CalendarDays,
  Map,
  Plane,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About SnapTrip — Snap It. Plan It. Go. | AI Travel Planner",
  description:
    "SnapTrip was built by Dipak & Suprabha — a Nepal-born couple who spent 47 hours planning a trip they cancelled. Now their AI turns any travel photo into a complete itinerary in under 60 seconds.",
  openGraph: {
    title: "About SnapTrip — Snap It. Plan It. Go.",
    description:
      "Your camera roll is full of places you'll never visit. We built the fix. Meet the founders behind SnapTrip.",
    type: "website",
    images: [
      {
        url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&h=630&fit=crop",
        width: 1200,
        height: 630,
      },
    ],
  },
};

/* ── Differentiators ─────────────────────────────────────────── */

const DIFFERENTIATORS = [
  {
    icon: Camera,
    title: "Photo-first planning",
    description:
      "No other travel app starts from a photo. Upload any image — a screenshot, a postcard, a random snap from your camera roll — and get a real itinerary.",
    color: "text-violet-600",
    bg: "bg-violet-50",
  },
  {
    icon: Zap,
    title: "60 seconds, not 6 hours",
    description:
      "Flights, hotels, daily routes, budget breakdown — generated in under a minute. The same plan would take you an entire evening to research.",
    color: "text-amber-600",
    bg: "bg-amber-50",
  },
  {
    icon: Globe,
    title: "AI that actually knows places",
    description:
      "Enhanced AI detection identifies landmarks, hidden gems, and off-the-beaten-path spots that generic travel sites miss entirely.",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  {
    icon: Users,
    title: "Built for real life",
    description:
      "Not bucket-list fantasies for trust-fund backpackers. Plans that account for your budget, your PTO days, and the fact that you might have kids.",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
];


export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* ── Hero ─────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-violet-950 to-slate-950 py-28 px-4">
        <div className="absolute inset-0 opacity-15">
          <Image
            src="https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1400&h=600&fit=crop"
            alt="Santorini travel inspiration"
            fill
            className="object-cover"
            sizes="100vw"
          />
        </div>

        {/* Ambient glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-violet-500/10 blur-3xl" />

        <div className="relative z-10 mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm text-white/80 backdrop-blur-sm mb-8 border border-white/10">
            <Heart className="h-3.5 w-3.5 text-pink-400" />
            Built by two parents who got tired of not traveling
          </div>
          <h1 className="text-4xl md:text-6xl font-bold text-white leading-[1.1] mb-6 tracking-tight">
            Your camera roll is full of places{" "}
            <span className="bg-gradient-to-r from-violet-300 via-pink-300 to-amber-300 bg-clip-text text-transparent">
              you&apos;ll never visit.
            </span>
          </h1>
          <p className="text-lg md:text-xl text-white/80 max-w-2xl mx-auto leading-relaxed mb-10">
            Hundreds of saved photos. Zero booked trips. We built SnapTrip
            because we were tired of dreaming about travel and never actually
            going.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/snap-trip">
              <Button
                size="lg"
                className="h-13 rounded-xl bg-white text-slate-900 px-8 font-semibold hover:bg-white/90 shadow-xl"
              >
                <Camera className="mr-2 h-5 w-5" />
                Try It Free — No Signup
              </Button>
            </Link>
          </div>
          <p className="text-sm text-white/60 mt-4">
            Upload any photo. Get a full itinerary in 60 seconds.
          </p>
        </div>
      </div>

      {/* ── What is SnapTrip — one-liner ─────────────────── */}
      <section className="py-16 px-4 border-b border-slate-100">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-2xl md:text-3xl font-semibold text-slate-900 leading-snug">
            SnapTrip is an AI travel planner that builds{" "}
            <span className="bg-gradient-to-r from-violet-600 to-pink-600 bg-clip-text text-transparent">
              complete trip itineraries
            </span>{" "}
            — whether you start with a photo or your preferences — flights,
            hotels, daily plans, and budget — in under 60 seconds.
          </p>
        </div>
        <div className="mx-auto mt-10 max-w-5xl">
          <JourneySteps />
        </div>
      </section>

      {/* ── Founders Story ───────────────────────────────── */}
      <section className="relative overflow-hidden py-24 px-4">
        {/* Soft warm gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-amber-50/80 via-white to-violet-50/60" />
        {/* Decorative blobs */}
        <div className="absolute top-20 -left-32 w-64 h-64 rounded-full bg-amber-200/20 blur-3xl" />
        <div className="absolute bottom-10 -right-32 w-80 h-80 rounded-full bg-violet-200/20 blur-3xl" />

        <div className="relative z-10 mx-auto max-w-5xl">
        <div className="grid md:grid-cols-2 gap-14 items-center">
          {/* Photo */}
          <div className="relative">
            <div className="relative h-[440px] w-full overflow-hidden rounded-3xl bg-slate-100 shadow-2xl ring-1 ring-slate-200/50">
              <Image
                src="/founders.jpg"
                alt="Dipak Regmi and Suprabha Poudel — founders of SnapTrip"
                fill
                className="object-cover object-top"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-violet-100 to-pink-50 -z-10" />
            </div>
          </div>

          {/* Story */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="h-4 w-4 text-emerald-500" />
              <span className="text-sm font-medium text-emerald-700">
                Nepal → USA → Building for the world
              </span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-6 leading-tight tracking-tight">
              We spent 47 hours planning a trip we cancelled.
            </h2>

            <div className="space-y-4 text-slate-700 leading-relaxed">
              <p>
                We&apos;re Dipak and Suprabha — husband and wife, parents of
                two, and the kind of people who screenshot 200 travel photos a
                year and visit exactly zero of those places.
              </p>
              <p>
                Dipak is a software engineer and entrepreneur. Suprabha is a
                CPA. Between work, kids, school runs, and the general chaos of
                life — planning a trip felt like a part-time job nobody
                applied for.
              </p>
              <p>
                We grew up in Nepal — a country with some of the most
                breathtaking landscapes on earth — and even{" "}
                <em>we</em> couldn&apos;t find time to plan trips properly.
                The research phase alone killed every trip before it started.
              </p>
              <p className="font-semibold text-slate-800 text-lg border-l-4 border-violet-500 pl-4">
                So we asked two simple questions: what if a photo was all you
                needed to plan a trip? And what if you didn&apos;t even need the
                photo — just your preferences?
              </p>
              <p>
                Those questions became SnapTrip — an AI that can either identify
                any location from a photo <em>or</em> find your perfect
                destination based on your budget, dates, and interests — and
                build a complete, bookable itinerary in seconds. No browsing. No
                tabs. No stress.
              </p>
            </div>
          </div>
        </div>
        </div>
      </section>

      <section className="px-4 pb-20">
        <div className="mx-auto max-w-5xl space-y-5">
          <PublicConversionStrip
            title="See the product behind the story"
            description="Upload a travel photo or choose a destination. SnapTrip turns inspiration into a full itinerary with budget, stays, food, route timing, and shareable next steps."
            primaryHref="/snap-trip"
            primaryLabel="Try Snap Trip Free"
            secondaryHref="/destinations"
            secondaryLabel="Browse sample trips"
            variant="blue"
          />
          <PublicTrustBar />
        </div>
      </section>

      {/* ── The Problem ──────────────────────────────────── */}
      <section className="bg-slate-50 py-24 px-4">
        <div className="mx-auto max-w-3xl">
          <div className="text-center mb-10">
            <span className="inline-block bg-red-50 text-red-600 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
              The problem
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4 tracking-tight">
              Travel planning wasn&apos;t designed for people with actual lives.
            </h2>
          </div>
          <div className="space-y-5 text-slate-700 leading-relaxed text-base">
            <p>
              The average person spends <strong>13 hours</strong> planning a
              one-week trip. Thirteen hours of comparing flights, reading hotel
              reviews, piecing together day-by-day routes across six browser
              tabs and three apps.
            </p>
            <p>
              If you&apos;re a working parent with limited PTO, a professional
              squeezing trips between deadlines, or someone who just wants to
              make a fast decision and <em>go</em> — the current system isn&apos;t
              built for you. It&apos;s built for people with unlimited free time.
            </p>
            <p>
              The result? Most people don&apos;t plan fewer trips because they
              don&apos;t want to travel. They plan fewer trips because{" "}
              <strong>planning is the bottleneck</strong>.
            </p>
            <div className="rounded-2xl bg-white border border-slate-200 p-6 mt-8">
              <div className="grid grid-cols-3 gap-6 text-center">
                <div>
                  <p className="text-3xl font-bold text-red-500">13h</p>
                  <p className="text-sm text-slate-600 mt-1">
                    avg. planning time per trip
                  </p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-red-500">73%</p>
                  <p className="text-sm text-slate-600 mt-1">
                    abandon trips due to planning fatigue
                  </p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-red-500">6+</p>
                  <p className="text-sm text-slate-600 mt-1">
                    browser tabs per trip plan
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Two Ways We Solve It ────────────────────────── */}
      <section className="relative overflow-hidden py-24 px-4">
        {/* Subtle travel-themed background */}
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1400&h=600&fit=crop"
            alt=""
            fill
            className="object-cover"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-white/[0.93] backdrop-blur-sm" />
        </div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-violet-300/10 blur-3xl" />

        <div className="relative z-10 mx-auto max-w-5xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-violet-50 text-violet-600 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
              The solution
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4 tracking-tight">
              Two ways to plan. Zero hours of research.
            </h2>
            <p className="text-slate-600 max-w-2xl mx-auto text-lg">
              Whether you already know where you want to go or you&apos;re
              starting from scratch — SnapTrip meets you where you are and
              builds the full plan.
            </p>
          </div>

          {/* ── Two mode cards ── */}
          <div className="grid md:grid-cols-2 gap-6 mb-20">
            {/* Snap Trip card */}
            <div className="group rounded-3xl bg-white border border-slate-200 p-8 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 relative overflow-hidden">
              {/* Accent gradient top bar */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-violet-500 to-pink-500" />

              <div className="flex items-center gap-3 mb-5">
                <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 shadow-lg shadow-violet-500/20">
                  <Camera className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-xl">Snap Trip</h3>
                  <p className="text-xs text-violet-600 font-medium">Photo → Itinerary</p>
                </div>
              </div>

              <p className="text-slate-900 font-semibold mb-3 text-lg">
                &ldquo;I saw a place — plan the trip for me.&rdquo;
              </p>
              <p className="text-base text-slate-600 leading-relaxed mb-6">
                Upload any travel photo — a screenshot, a postcard, a random
                snap — and our AI identifies the location and builds a complete
                itinerary in seconds.
              </p>

              {/* Steps */}
              <div className="space-y-3 mb-6">
                {[
                  { icon: Camera, text: "Upload any travel photo" },
                  { icon: Sparkles, text: "AI identifies the exact location" },
                  { icon: Map, text: "Get flights, hotels & daily plans instantly" },
                ].map(({ icon: StepIcon, text }) => (
                  <div key={text} className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-violet-50">
                      <StepIcon className="h-4 w-4 text-violet-600" />
                    </div>
                    <span className="text-sm text-slate-700">{text}</span>
                  </div>
                ))}
              </div>

              <Link href="/snap-trip">
                <Button className="w-full bg-gradient-to-r from-violet-600 to-pink-600 text-white font-semibold hover:opacity-90 shadow-md">
                  <Camera className="mr-2 h-4 w-4" />
                  Try Snap Trip
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>

            {/* AI Trip Planner card */}
            <div className="group rounded-3xl bg-white border border-slate-200 p-8 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 relative overflow-hidden">
              {/* Accent gradient top bar */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-500 to-emerald-500" />

              <div className="flex items-center gap-3 mb-5">
                <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-emerald-500 shadow-lg shadow-blue-500/20">
                  <Compass className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-xl">AI Trip Planner</h3>
                  <p className="text-xs text-blue-600 font-medium">Preferences → Perfect Trip</p>
                </div>
              </div>

              <p className="text-slate-900 font-semibold mb-3 text-lg">
                &ldquo;I want to travel — find the perfect trip for me.&rdquo;
              </p>
              <p className="text-base text-slate-600 leading-relaxed mb-6">
                Tell us your budget, dates, interests, and who&apos;s traveling
                — our AI picks the ideal destination and builds a personalized
                itinerary tailored to your life.
              </p>

              {/* Steps */}
              <div className="space-y-3 mb-6">
                {[
                  { icon: SlidersHorizontal, text: "Set budget, dates & travel style" },
                  { icon: CalendarDays, text: "Add interests, pace & group size" },
                  { icon: Plane, text: "Get a personalized trip — destination included" },
                ].map(({ icon: StepIcon, text }) => (
                  <div key={text} className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50">
                      <StepIcon className="h-4 w-4 text-blue-600" />
                    </div>
                    <span className="text-sm text-slate-700">{text}</span>
                  </div>
                ))}
              </div>

              <Link href="/dashboard">
                <Button className="w-full bg-gradient-to-r from-blue-600 to-emerald-600 text-white font-semibold hover:opacity-90 shadow-md">
                  <Compass className="mr-2 h-4 w-4" />
                  Plan a Trip
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          {/* ── Connector text ── */}
          <div className="text-center mb-6">
            <p className="inline-flex items-center gap-2 text-slate-500 text-sm font-medium">
              <span className="h-px w-8 bg-slate-300" />
              Both modes generate the same detailed output
              <span className="h-px w-8 bg-slate-300" />
            </p>
          </div>

          {/* ── What you get strip ── */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              {[
                { label: "Day-by-day itinerary", icon: CalendarDays },
                { label: "Flight & hotel picks", icon: Plane },
                { label: "Full budget breakdown", icon: SlidersHorizontal },
                { label: "Visa & permit info", icon: Globe },
              ].map(({ label, icon: ItemIcon }) => (
                <div key={label} className="flex flex-col items-center gap-2">
                  <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200 shadow-sm">
                    <ItemIcon className="h-5 w-5 text-slate-600" />
                  </div>
                  <span className="text-sm font-medium text-slate-700">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── What Makes Us Different ──────────────────────── */}
      <section className="relative overflow-hidden py-24 px-4">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50 via-blue-50/40 to-slate-50" />
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-blue-100/30 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-72 h-72 rounded-full bg-violet-100/30 blur-3xl" />
        <div className="relative z-10 mx-auto max-w-5xl">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
              Not another travel app.
            </h2>
            <p className="mt-3 text-slate-600 text-lg max-w-xl mx-auto">
              Most travel tools help you search. SnapTrip eliminates the
              search entirely.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            {DIFFERENTIATORS.map(
              ({ icon: Icon, title, description, color, bg }) => (
                <div
                  key={title}
                  className="rounded-2xl bg-white border border-slate-200 p-7 hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5"
                >
                  <div className={`inline-flex rounded-xl ${bg} p-2.5 mb-4`}>
                    <Icon className={`h-5 w-5 ${color}`} />
                  </div>
                  <h3 className="font-bold text-slate-900 mb-2 text-lg">
                    {title}
                  </h3>
                  <p className="text-base text-slate-600 leading-relaxed">
                    {description}
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      </section>

      {/* ── Nepal Mission ────────────────────────────────── */}
      <section className="relative overflow-hidden py-24 px-4">
        <div className="absolute inset-0 opacity-10">
          <Image
            src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1400&h=500&fit=crop"
            alt="Himalayas Nepal"
            fill
            className="object-cover"
            sizes="100vw"
          />
        </div>
        <div className="relative z-10 mx-auto max-w-4xl">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
                <Mountain className="h-3 w-3" /> Our Nepal Mission
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-5 leading-tight tracking-tight">
                The world only knows 1% of Nepal.{" "}
                <span className="text-emerald-600">We&apos;re fixing that.</span>
              </h2>
              <p className="text-slate-700 leading-relaxed mb-4">
                Everyone knows Everest. Almost nobody knows Tsum Valley, Rara
                Lake, or Upper Dolpo — places that would make your jaw drop.
                Information asymmetry keeps incredible destinations invisible.
              </p>
              <p className="text-slate-700 leading-relaxed mb-6">
                As Nepalis, this is deeply personal. SnapTrip&apos;s Nepal
                module surfaces 15 world-class treks with real permit costs,
                altitude safety data, and detailed itineraries — so travelers
                experience the real Nepal, not just the postcard version.
              </p>
              <Link href="/trek">
                <Button className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg">
                  <Mountain className="mr-2 h-4 w-4" />
                  Explore All 15 Nepal Treks
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { num: "15", label: "Trek routes mapped" },
                { num: "8", label: "of 14 eight-thousanders" },
                { num: "#1", label: "AI planner for Nepal" },
                { num: "∞", label: "reasons to go" },
              ].map(({ num, label }) => (
                <div
                  key={label}
                  className="rounded-2xl bg-white border border-emerald-100 shadow-sm p-6 text-center hover:shadow-md transition-shadow"
                >
                  <p className="text-3xl font-bold text-emerald-600">{num}</p>
                  <p className="text-sm text-slate-600 mt-1">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Mission Statement ────────────────────────────── */}
      <section className="relative overflow-hidden py-20 px-4">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-950 via-slate-900 to-emerald-950" />
        {/* Ambient orbs */}
        <div className="absolute top-10 left-1/4 w-72 h-72 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="absolute bottom-10 right-1/3 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative z-10 mx-auto max-w-3xl text-center">
          <Lightbulb className="mx-auto mb-5 h-8 w-8 text-amber-400" />
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-5 leading-snug tracking-tight">
            Our mission is simple: make the gap between{" "}
            <span className="bg-gradient-to-r from-violet-300 to-pink-300 bg-clip-text text-transparent">
              &ldquo;I want to go there&rdquo;
            </span>{" "}
            and{" "}
            <span className="bg-gradient-to-r from-emerald-300 to-teal-300 bg-clip-text text-transparent">
              &ldquo;I&apos;m going there&rdquo;
            </span>{" "}
            exactly 60 seconds.
          </h2>
          <p className="text-white/75 max-w-xl mx-auto leading-relaxed text-lg">
            Every feature we build, every line of code we write, serves one
            goal: help people travel more with less friction. Because life is
            too short for 13-hour planning sessions.
          </p>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-24 px-4 text-center">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1920&q=80&fit=crop"
            alt="Santorini travel"
            fill
            className="object-cover"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-slate-900/60" />
        </div>
        <div className="relative z-10 mx-auto max-w-2xl">
          <Sparkles className="mx-auto mb-5 h-10 w-10 text-amber-300" />
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4 tracking-tight">
            Your next trip starts here.
          </h2>
          <p className="text-white/80 mb-8 text-lg">
            Got a photo? Upload it. Don&apos;t know where to go? Tell us what
            you want. Either way — full itinerary in 60 seconds.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/snap-trip">
              <Button
                size="lg"
                className="h-13 rounded-xl bg-white text-slate-900 px-8 font-semibold hover:bg-white/90 shadow-xl"
              >
                <Camera className="mr-2 h-5 w-5" />
                Snap a Photo
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button
                size="lg"
                className="h-13 rounded-xl bg-gradient-to-r from-blue-500 to-emerald-500 text-white px-8 font-semibold hover:opacity-90 shadow-xl border-0"
              >
                <Compass className="mr-2 h-5 w-5" />
                Plan by Preferences
              </Button>
            </Link>
          </div>
          <a
            href="mailto:hello@snaptripai.com"
            className="inline-flex items-center gap-1.5 text-white/60 hover:text-white/80 text-sm mt-6 transition-colors"
          >
            <Mail className="h-3.5 w-3.5" />
            Or just say hello
          </a>
        </div>
      </section>
    </div>
  );
}
