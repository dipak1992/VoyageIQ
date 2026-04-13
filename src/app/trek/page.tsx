import Link from "next/link";
import Image from "next/image";
import { NEPAL_TREKS, type Trek } from "@/lib/nepal/treks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Mountain, Clock, DollarSign, Sparkles, Flame } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nepal Trekking Routes — Complete Guide to 15 Himalayan Treks | SnapTrip",
  description:
    "Compare all 15 major Nepal trekking routes — Everest Base Camp, Annapurna Circuit, Manaslu, Dolpo and more. Filter by difficulty, duration and cost. Plan your perfect Himalayan trek free.",
  openGraph: {
    title: "Nepal Trekking Routes — 15 Himalayan Treks Compared | SnapTrip",
    description:
      "Compare all 15 major Nepal trekking routes by difficulty, duration, cost and altitude. Plan your trek free.",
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

const TREK_IMAGES: Record<string, string> = {
  ebc: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop",
  "annapurna-circuit":
    "https://images.unsplash.com/photo-1519197924294-4ba991a11128?w=600&h=400&fit=crop",
  langtang:
    "https://images.unsplash.com/photo-1528360983277-13d401cdc186?w=600&h=400&fit=crop",
  "upper-mustang":
    "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=600&h=400&fit=crop",
  "pokhara-chitwan":
    "https://images.unsplash.com/photo-1503614472-8c93d56e92ce?w=600&h=400&fit=crop",
  manaslu:
    "https://images.unsplash.com/photo-1519677100203-a0e668c92439?w=600&h=400&fit=crop",
  abc: "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?w=600&h=400&fit=crop",
  "mardi-himal":
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=600&h=400&fit=crop",
  gokyo:
    "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400&fit=crop",
  "three-passes":
    "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=600&h=400&fit=crop",
  kanchenjunga:
    "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=600&h=400&fit=crop",
  "tsum-valley":
    "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600&h=400&fit=crop",
  rara: "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=600&h=400&fit=crop",
  "poon-hill":
    "https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=600&h=400&fit=crop",
  "upper-dolpo":
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&h=400&fit=crop",
};

const DIFFICULTY_META: Record<
  Trek["difficulty"],
  { label: string; color: string; bg: string }
> = {
  moderate: {
    label: "Moderate",
    color: "text-amber-700",
    bg: "bg-amber-100 border-amber-200",
  },
  strenuous: {
    label: "Strenuous",
    color: "text-orange-700",
    bg: "bg-orange-100 border-orange-200",
  },
  extreme: {
    label: "Extreme",
    color: "text-red-700",
    bg: "bg-red-100 border-red-200",
  },
};

export default function TrekIndexPage() {
  const byDifficulty = {
    moderate: NEPAL_TREKS.filter((t) => t.difficulty === "moderate"),
    strenuous: NEPAL_TREKS.filter((t) => t.difficulty === "strenuous"),
    extreme: NEPAL_TREKS.filter((t) => t.difficulty === "extreme"),
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <div className="relative bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 py-20 px-4 text-center overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <Image
            src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1400&h=600&fit=crop"
            alt="Nepal Himalayas"
            fill
            className="object-cover"
            sizes="100vw"
          />
        </div>
        <div className="relative z-10 mx-auto max-w-3xl">
          <Badge className="mb-4 bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
            🏔️ 15 Himalayan Treks
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 leading-tight">
            Nepal Trekking Routes
          </h1>
          <p className="text-lg text-slate-300 mb-8 max-w-2xl mx-auto">
            Complete guides to every major Nepal trek — from beginner-friendly
            Poon Hill to the extreme Upper Dolpo. Compare duration, altitude,
            cost and difficulty to find your perfect route.
          </p>
          <Link href="/plan/Nepal">
            <Button
              size="lg"
              className="bg-emerald-500 hover:bg-emerald-400 text-white font-semibold"
            >
              <Sparkles className="mr-2 h-4 w-4" />
              Plan My Nepal Trek Free
            </Button>
          </Link>
            <div className="mt-4 flex items-center justify-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur px-3 py-1 text-xs text-white font-medium">
                🏔️ 15 routes · Free to explore
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/30 backdrop-blur px-3 py-1 text-xs text-white font-medium">
                🔥 2,340+ treks planned this year
              </span>
            </div>
        </div>
      </div>

      {/* Trek grid by difficulty */}
      <div className="mx-auto max-w-6xl px-4 py-14 space-y-14">
        {(["moderate", "strenuous", "extreme"] as const).map((diff) => {
          const meta = DIFFICULTY_META[diff];
          const treks = byDifficulty[diff];
          if (!treks.length) return null;
          return (
            <section key={diff}>
              <div className="flex items-center gap-3 mb-6">
                <Flame className={`h-5 w-5 ${meta.color}`} />
                <h2 className="text-2xl font-bold text-slate-900 capitalize">
                  {diff} Treks
                </h2>
                <Badge className={`border ${meta.bg} ${meta.color}`}>
                  {treks.length} routes
                </Badge>
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {treks.map((trek) => (
                  <Link key={trek.id} href={`/trek/${trek.id}`}>
                    <div className="group rounded-2xl border bg-white overflow-hidden hover:shadow-lg transition-all hover:-translate-y-0.5">
                      <div className="relative h-48 bg-slate-100">
                        <Image
                          src={TREK_IMAGES[trek.id] ?? TREK_IMAGES.ebc}
                          alt={`${trek.name} Nepal`}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                        <div className="absolute bottom-3 left-3">
                          <Badge
                            className={`border ${meta.bg} ${meta.color} text-xs font-semibold`}
                          >
                            {diff}
                          </Badge>
                        </div>
                      </div>

                      <div className="p-5">
                        <h3 className="font-bold text-slate-900 text-lg group-hover:text-emerald-700 transition-colors mb-1">
                          {trek.name}
                        </h3>
                        <p className="text-slate-500 text-xs mb-4">
                          {trek.region} · {trek.maxAltitudeM.toLocaleString()}m
                          max altitude
                        </p>

                        <div className="grid grid-cols-3 gap-3 text-center border-t pt-4">
                          <div>
                            <div className="flex items-center justify-center gap-0.5 text-slate-400 text-xs mb-0.5">
                              <Clock className="h-3 w-3" />
                            </div>
                            <p className="font-semibold text-slate-800 text-sm">
                              {trek.durationDays.min}–{trek.durationDays.max}d
                            </p>
                            <p className="text-slate-400 text-xs">days</p>
                          </div>
                          <div>
                            <div className="flex items-center justify-center text-slate-400 text-xs mb-0.5">
                              <Mountain className="h-3 w-3" />
                            </div>
                            <p className="font-semibold text-slate-800 text-sm">
                              {trek.maxAltitudeM.toLocaleString()}
                            </p>
                            <p className="text-slate-400 text-xs">meters</p>
                          </div>
                          <div>
                            <div className="flex items-center justify-center text-slate-400 text-xs mb-0.5">
                              <DollarSign className="h-3 w-3" />
                            </div>
                            <p className="font-semibold text-slate-800 text-sm">
                              ${trek.costUSD.min}+
                            </p>
                            <p className="text-slate-400 text-xs">USD</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Bottom CTA */}
      <div className="bg-gradient-to-r from-slate-900 to-emerald-900 py-16 px-4 text-center">
        <span className="inline-block bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full mb-4">
          AI-Powered Nepal Planning
        </span>
        <h2 className="text-3xl font-bold text-white mb-3">
          Not sure which trek to choose?
        </h2>
        <p className="text-slate-300 mb-8 max-w-md mx-auto">
          Tell SnapTrip your days, budget and fitness — we&apos;ll match you to
          the perfect Nepal trek with a complete day-by-day itinerary.
        </p>
        <Link href="/plan/Nepal">
          <Button
            size="lg"
            className="bg-emerald-500 hover:bg-emerald-400 text-white font-semibold"
          >
            <Sparkles className="mr-2 h-4 w-4" />
            Find My Perfect Trek
          </Button>
        </Link>
      </div>
    </div>
  );
}
