import { publicUrl } from "@/lib/public-url";
import Link from "next/link";
import Image from "next/image";
import { NEPAL_TREKS, type Trek } from "@/lib/nepal/treks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Mountain, Clock, DollarSign, Sparkles, Flame } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nepal Trekking Routes — Complete Guide to 15 Himalayan Treks",
  description:
    "Compare all 15 major Nepal trekking routes — Everest Base Camp, Annapurna Circuit, Manaslu, Dolpo and more. Review listed difficulty, duration and cost.",
  alternates: { canonical: publicUrl(`/trek`) },
  openGraph: {
    url: publicUrl(`/trek`),
    title: "Nepal Trekking Routes — 15 Himalayan Treks Compared | SnapTrip",
    description:
      "Compare all 15 major Nepal trekking routes by difficulty, duration, cost and altitude. Plan your trek free.",
    type: "website",
    images: [
      {
        url: "/art/summit.svg",
        width: 1200,
        height: 630,
      },
    ],
  },
};

const TREK_IMAGES: Record<string, string> = {
  ebc: "/art/summit.svg",
  "annapurna-circuit":
    "/art/summit.svg",
  langtang:
    "/art/summit.svg",
  "upper-mustang":
    "/art/summit.svg",
  "pokhara-chitwan":
    "/art/river.svg",
  manaslu:
    "/art/summit.svg",
  abc: "/art/river.svg",
  "mardi-himal":
    "/art/summit.svg",
  gokyo:
    "/art/summit.svg",
  "three-passes":
    "/art/summit.svg",
  kanchenjunga:
    "/art/summit.svg",
  "tsum-valley":
    "/art/summit.svg",
  rara: "/art/summit.svg",
  "poon-hill":
    "/art/summit.svg",
  "upper-dolpo":
    "/art/summit.svg",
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
            src="/art/summit.svg"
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
            cost and difficulty before checking personal suitability.
          </p>
          <Link href="/nepal#quiz">
            <Button
              size="lg"
              className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold"
            >
              <Sparkles className="mr-2 h-4 w-4" />
              Compare Nepal routes
            </Button>
          </Link>
            <div className="mt-4 flex items-center justify-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur px-3 py-1 text-xs text-white font-medium">
                🏔️ 15 routes · Free to explore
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
                            <div className="flex items-center justify-center gap-0.5 text-slate-600 text-xs mb-0.5">
                              <Clock className="h-3 w-3" />
                            </div>
                            <p className="font-semibold text-slate-800 text-sm">
                              {trek.durationDays.min}–{trek.durationDays.max}d
                            </p>
                            <p className="text-slate-600 text-xs">days</p>
                          </div>
                          <div>
                            <div className="flex items-center justify-center text-slate-600 text-xs mb-0.5">
                              <Mountain className="h-3 w-3" />
                            </div>
                            <p className="font-semibold text-slate-800 text-sm">
                              {trek.maxAltitudeM.toLocaleString()}
                            </p>
                            <p className="text-slate-600 text-xs">meters</p>
                          </div>
                          <div>
                            <div className="flex items-center justify-center text-slate-600 text-xs mb-0.5">
                              <DollarSign className="h-3 w-3" />
                            </div>
                            <p className="font-semibold text-slate-800 text-sm">
                              ${trek.costUSD.min}+
                            </p>
                            <p className="text-slate-600 text-xs">USD</p>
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
        <span className="inline-block bg-emerald-800 text-white text-xs font-bold px-3 py-1 rounded-full mb-4">
          Nepal route directory
        </span>
        <h2 className="text-3xl font-bold text-white mb-3">
          Not sure which trek to choose?
        </h2>
        <p className="text-slate-300 mb-8 max-w-md mx-auto">
          Review routes by duration and season. Personal fitness and altitude tolerance are unverified.
        </p>
        <Link href="/nepal#quiz">
          <Button
            size="lg"
            className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold"
          >
            <Sparkles className="mr-2 h-4 w-4" />
            Compare routes
          </Button>
        </Link>
      </div>
    </div>
  );
}
