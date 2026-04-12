import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Camera,
  MapPin,
  Heart,
  Lightbulb,
  Mountain,
  Clock,
  Users,
  ArrowRight,
  Mail,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About SnapTrip — Our Story | Built by Travelers, for Travelers",
  description:
    "SnapTrip was built by Dipak Regmi and Suprabha Poudel — a Nepal-born couple and parents of two who got tired of spending hours planning trips they never had time to take. Meet the team behind the AI travel planner.",
  openGraph: {
    title: "About SnapTrip — Built by Travelers, for Travelers",
    description:
      "Meet Dipak & Suprabha — the Nepal-born couple who built SnapTrip to turn travel inspiration into real itineraries in seconds.",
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

const VALUES = [
  {
    icon: Clock,
    title: "Your time is precious",
    description:
      "Working parents shouldn't need 10 hours of research to take a 5-day trip. We built SnapTrip to give that time back.",
    color: "text-violet-600",
    bg: "bg-violet-50",
  },
  {
    icon: Lightbulb,
    title: "Inspiration should lead to action",
    description:
      "You screenshot a beautiful photo, then do nothing. SnapTrip closes that gap — snap a photo, get a real plan.",
    color: "text-amber-600",
    bg: "bg-amber-50",
  },
  {
    icon: Mountain,
    title: "Discover the overlooked",
    description:
      "Nepal alone has 15 world-class treks most travelers never hear about. We want to change what gets discovered.",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  {
    icon: Users,
    title: "Real plans for real lives",
    description:
      "Not bucket-list fantasies. Itineraries that account for your budget, days off, and the fact that you have kids.",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* ── Hero ─────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900 py-24 px-4">
        <div className="absolute inset-0 opacity-20">
          <Image
            src="https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1400&h=600&fit=crop"
            alt="Santorini travel inspiration"
            fill
            className="object-cover"
            sizes="100vw"
          />
        </div>
        <div className="relative z-10 mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm text-white/80 backdrop-blur-sm mb-6">
            <Heart className="h-3.5 w-3.5 text-pink-400" />
            Built by travelers, for travelers
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white leading-tight mb-5">
            We got tired of planning trips{" "}
            <span className="text-violet-300">we never had time to take.</span>
          </h1>
          <p className="text-lg text-white/75 max-w-2xl mx-auto leading-relaxed">
            SnapTrip started as a personal fix — a way for two working parents
            to stop losing travel inspiration to the chaos of daily life, and
            actually go places.
          </p>
        </div>
      </div>

      {/* ── Founders Story ───────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-4 py-20">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          {/* Photo */}
          <div className="relative">
            <div className="relative h-[420px] w-full overflow-hidden rounded-3xl bg-slate-100 shadow-xl">
              <Image
                src="/founders.jpg"
                alt="Dipak Regmi and Suprabha Poudel — founders of SnapTrip"
                fill
                className="object-cover object-top"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
              {/* Fallback gradient shown while image loads */}
              <div className="absolute inset-0 bg-gradient-to-br from-violet-100 to-pink-50 -z-10" />
            </div>
            {/* Nepal flag accent */}
            <div className="absolute -bottom-4 -right-4 flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 shadow-lg border">
              <span className="text-xl">🇳🇵</span>
              <div>
                <p className="text-xs font-bold text-slate-900 leading-none">Proudly Nepali</p>
                <p className="text-xs text-slate-500 mt-0.5">Kathmandu → World</p>
              </div>
            </div>
          </div>

          {/* Story */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="h-4 w-4 text-emerald-500" />
              <span className="text-sm font-medium text-emerald-700">Nepal → USA → The world</span>
            </div>
            <h2 className="text-3xl font-bold text-slate-900 mb-6 leading-tight">
              Hi, we're Dipak & Suprabha.
            </h2>

            <div className="space-y-4 text-slate-600 leading-relaxed">
              <p>
                We're a husband-and-wife team — Dipak, a software engineer and
                entrepreneur, and Suprabha, a CPA — parents of two kids, and
                deeply passionate travelers. We grew up in Nepal, one of the
                most stunning places on earth, and that shaped how we see
                the world.
              </p>
              <p>
                But here's the irony: the busier life got, the harder travel
                became to plan. Between work deadlines, school pickups, and
                the general chaos of parenting — we'd save a beautiful photo on
                Instagram, say <em>"we should go there,"</em> and then watch
                weeks pass without ever booking a thing.
              </p>
              <p>
                The research was the wall. Flights, hotels, visas, budgets,
                daily routes — it took <strong>hours</strong> to plan a
                week-long trip. Hours we didn't have.
              </p>
              <p>
                So Dipak built SnapTrip. The idea was simple:{" "}
                <strong>
                  snap a travel photo and get a complete itinerary in seconds.
                </strong>{" "}
                No more research paralysis. No more inspiration dying in a
                saved folder.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── The Problem We're Solving ────────────────────── */}
      <section className="bg-slate-50 py-20 px-4">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-block bg-amber-100 text-amber-700 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
            The real problem
          </span>
          <h2 className="text-3xl font-bold text-slate-900 mb-6">
            Travel planning is broken for busy people.
          </h2>
          <div className="space-y-5 text-left text-slate-600 leading-relaxed text-base">
            <p>
              If you're a working parent, a professional with limited PTO, or
              someone who wants to make a fast decision and just <em>go</em> —
              the current travel planning experience is not built for you.
            </p>
            <p>
              It's built for people with 10 spare hours to browse travel blogs,
              compare hotels manually, and piece together a route from six
              different tabs. That's not most people.
            </p>
            <p>
              We also saw this problem from a Nepal lens. Millions of travelers
              visit Nepal every year, but most only scratch the surface —
              Kathmandu, Pokhara, EBC — because nobody told them about
              Mardi Himal, Tsum Valley, or Rara Lake. Information asymmetry
              keeps incredible places invisible.
            </p>
            <p className="font-semibold text-slate-800 text-lg border-l-4 border-violet-500 pl-4">
              SnapTrip exists to fix both of these things: turn inspiration into
              itineraries instantly, and surface the places most travelers never
              find.
            </p>
          </div>
        </div>
      </section>

      {/* ── Nepal mission ────────────────────────────────── */}
      <section className="relative overflow-hidden py-20 px-4">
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
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full mb-4 uppercase tracking-wider">
                <Mountain className="h-3 w-3" /> Our Nepal mission
              </span>
              <h2 className="text-3xl font-bold text-slate-900 mb-5 leading-tight">
                Nepal deserves more than the headlines it gets.
              </h2>
              <p className="text-slate-600 leading-relaxed mb-4">
                Everest gets all the attention. But Nepal has 15 world-class
                treks, ancient kingdoms, turquoise lakes, and a culture unlike
                anywhere else on earth — most of which goes undiscovered because
                it's hard to find good information.
              </p>
              <p className="text-slate-600 leading-relaxed mb-6">
                As Nepalis, this is personal. SnapTrip's Nepal module is built
                to change that — surfacing lesser-known treks, accurate permit
                costs, altitude safety guides, and real itineraries so travelers
                can experience Nepal fully, not just the Instagram version.
              </p>
              <Link href="/trek">
                <Button className="bg-emerald-600 hover:bg-emerald-500 text-white">
                  <Mountain className="mr-2 h-4 w-4" />
                  Explore Nepal Treks
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { num: "15", label: "Nepal trek routes" },
                { num: "8", label: "of 14 eight-thousanders" },
                { num: "1", label: "AI planner for Nepal" },
                { num: "∞", label: "reasons to go" },
              ].map(({ num, label }) => (
                <div
                  key={label}
                  className="rounded-2xl bg-white border border-emerald-100 shadow-sm p-5 text-center"
                >
                  <p className="text-3xl font-bold text-emerald-600">{num}</p>
                  <p className="text-sm text-slate-500 mt-1">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Values ───────────────────────────────────────── */}
      <section className="bg-slate-50 py-20 px-4">
        <div className="mx-auto max-w-5xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-900">
              What we believe
            </h2>
            <p className="mt-3 text-slate-500 max-w-xl mx-auto">
              These aren't values we wrote for a pitch deck. They're the
              frustrations that made us build this.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            {VALUES.map(({ icon: Icon, title, description, color, bg }) => (
              <div
                key={title}
                className="rounded-2xl bg-white border border-slate-200 p-6 hover:shadow-md transition-shadow"
              >
                <div className={`inline-flex rounded-xl ${bg} p-2.5 mb-4`}>
                  <Icon className={`h-5 w-5 ${color}`} />
                </div>
                <h3 className="font-bold text-slate-900 mb-2">{title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-20 px-4 text-center">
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
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Ready to stop saving photos and start going places?
          </h2>
          <p className="text-white/75 mb-8 text-lg">
            Upload any travel photo — SnapTrip builds your full itinerary in
            seconds. Free, no signup needed.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/snap-trip">
              <Button
                size="lg"
                className="h-13 rounded-xl bg-white text-slate-900 px-8 font-semibold hover:bg-white/90 shadow-xl"
              >
                <Camera className="mr-2 h-5 w-5" />
                Try Snap Trip Free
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
