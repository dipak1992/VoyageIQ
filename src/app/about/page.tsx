import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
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

/* ── How It Works Steps ──────────────────────────────────────── */

const STEPS = [
  {
    num: "01",
    title: "Snap a photo",
    description:
      "Upload any travel photo — a screenshot from Instagram, a picture from your camera roll, or something a friend texted you.",
  },
  {
    num: "02",
    title: "AI identifies the location",
    description:
      "Our AI pinpoints exactly where it is — even obscure spots, thanks to enhanced landmark detection that goes beyond basic image recognition.",
  },
  {
    num: "03",
    title: "Get your full itinerary",
    description:
      "Flights, hotels, daily plans, budget estimates, visa info — everything you need to actually book the trip, generated in seconds.",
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
          <p className="text-lg md:text-xl text-white/65 max-w-2xl mx-auto leading-relaxed mb-10">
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
          <p className="text-xs text-white/40 mt-4">
            Upload any photo. Get a full itinerary in 60 seconds.
          </p>
        </div>
      </div>

      {/* ── What is SnapTrip — one-liner ─────────────────── */}
      <section className="py-16 px-4 border-b border-slate-100">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-2xl md:text-3xl font-semibold text-slate-900 leading-snug">
            SnapTrip is an AI travel planner that turns{" "}
            <span className="bg-gradient-to-r from-violet-600 to-pink-600 bg-clip-text text-transparent">
              any photo into a complete trip itinerary
            </span>{" "}
            — flights, hotels, daily plans, and budget — in under 60 seconds.
          </p>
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

            <div className="space-y-4 text-slate-600 leading-relaxed">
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
                So we asked a simple question: what if you could skip the
                research entirely? What if a photo was all you needed?
              </p>
              <p>
                That question became SnapTrip — an AI that identifies any
                location from a photo and builds a complete, bookable
                itinerary in seconds. No browsing. No tabs. No stress.
              </p>
            </div>
          </div>
        </div>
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
          <div className="space-y-5 text-slate-600 leading-relaxed text-base">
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
                  <p className="text-xs text-slate-500 mt-1">
                    avg. planning time per trip
                  </p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-red-500">73%</p>
                  <p className="text-xs text-slate-500 mt-1">
                    abandon trips due to planning fatigue
                  </p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-red-500">6+</p>
                  <p className="text-xs text-slate-500 mt-1">
                    browser tabs per trip plan
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── The Solution — How It Works ──────────────────── */}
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
          <div className="absolute inset-0 bg-white/[0.92] backdrop-blur-sm" />
        </div>
        {/* Accent glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-violet-300/10 blur-3xl" />

        <div className="relative z-10 mx-auto max-w-4xl">
          <div className="text-center mb-14">
            <span className="inline-block bg-violet-50 text-violet-600 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
              The solution
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4 tracking-tight">
              One photo. One minute. One complete trip plan.
            </h2>
            <p className="text-slate-500 max-w-xl mx-auto">
              No accounts, no research rabbit holes, no decision fatigue. Just
              results.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {STEPS.map(({ num, title, description }) => (
              <div key={num} className="relative">
                <div className="text-5xl font-black text-violet-100 mb-3">
                  {num}
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">
                  {title}
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  {description}
                </p>
              </div>
            ))}
          </div>

          {/* CTA after how-it-works */}
          <div className="text-center mt-14">
            <Link href="/snap-trip">
              <Button
                size="lg"
                className="h-13 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 text-white px-8 font-semibold hover:opacity-90 shadow-lg"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                Try It Now — It&apos;s Free
              </Button>
            </Link>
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
            <p className="mt-3 text-slate-500 max-w-xl mx-auto">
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
                  <p className="text-sm text-slate-500 leading-relaxed">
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
              <p className="text-slate-600 leading-relaxed mb-4">
                Everyone knows Everest. Almost nobody knows Tsum Valley, Rara
                Lake, or Upper Dolpo — places that would make your jaw drop.
                Information asymmetry keeps incredible destinations invisible.
              </p>
              <p className="text-slate-600 leading-relaxed mb-6">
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
                  <p className="text-sm text-slate-500 mt-1">{label}</p>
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
          <p className="text-white/60 max-w-xl mx-auto leading-relaxed">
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
          <Camera className="mx-auto mb-5 h-10 w-10 text-amber-300" />
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4 tracking-tight">
            Your next trip is one photo away.
          </h2>
          <p className="text-white/70 mb-8 text-lg">
            Upload any travel photo. Get flights, hotels, and a day-by-day
            itinerary in under 60 seconds. No signup. No credit card. Just go.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/snap-trip">
              <Button
                size="lg"
                className="h-13 rounded-xl bg-white text-slate-900 px-8 font-semibold hover:bg-white/90 shadow-xl"
              >
                <Camera className="mr-2 h-5 w-5" />
                Try Snap Trip — It&apos;s Free
              </Button>
            </Link>
            <a href="mailto:hello@snaptripai.com">
              <Button
                size="lg"
                variant="outline"
                className="h-13 rounded-xl border-white/30 bg-white/10 px-8 font-semibold text-white backdrop-blur hover:bg-white/20"
              >
                <Mail className="mr-2 h-4 w-4" />
                Say Hello
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
