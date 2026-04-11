import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Camera, Compass, MapPin, Sparkles } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[90vh] flex-col items-center justify-center px-4 text-center bg-gradient-to-b from-slate-50 to-white">
      {/* Floating compass */}
      <div className="relative mb-8">
        <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-violet-100 shadow-lg">
          <Compass className="h-14 w-14 text-violet-400 animate-[spin_12s_linear_infinite]" />
        </div>
        <span className="absolute -bottom-2 -right-2 text-5xl drop-shadow">🗺️</span>
        <span className="absolute -top-2 -left-2 text-3xl drop-shadow">✈️</span>
      </div>

      {/* 404 big text */}
      <p className="text-[6rem] font-black leading-none text-slate-100 select-none -mt-2 mb-2">
        404
      </p>

      <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 -mt-4">
        Lost on your travels?
      </h1>
      <p className="mt-3 max-w-md text-slate-500 text-lg leading-relaxed">
        This page doesn&apos;t exist — but your next real adventure does.
        Let&apos;s plan it right now.
      </p>

      {/* Quick action cards */}
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg w-full">
        <Link href="/snap-trip" className="group flex flex-col items-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 p-4 hover:bg-violet-100 hover:border-violet-300 transition-all hover:-translate-y-0.5 hover:shadow-md">
          <Camera className="h-6 w-6 text-violet-600" />
          <div className="text-sm font-semibold text-violet-900">Snap a photo</div>
          <div className="text-xs text-violet-600/70">Drop a travel pic</div>
        </Link>
        <Link href="#plan-wizard" className="group flex flex-col items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 hover:bg-amber-100 hover:border-amber-300 transition-all hover:-translate-y-0.5 hover:shadow-md">
          <Sparkles className="h-6 w-6 text-amber-600" />
          <div className="text-sm font-semibold text-amber-900">Plan a trip</div>
          <div className="text-xs text-amber-600/70">Tell us your vibe</div>
        </Link>
        <Link href="/nepal" className="group flex flex-col items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 hover:bg-emerald-100 hover:border-emerald-300 transition-all hover:-translate-y-0.5 hover:shadow-md">
          <MapPin className="h-6 w-6 text-emerald-600" />
          <div className="text-sm font-semibold text-emerald-900">Himalayan Treks</div>
          <div className="text-xs text-emerald-600/70">8 of 14 peaks</div>
        </Link>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <Link href="/">
          <Button size="lg" className="bg-blue-600 hover:bg-blue-700 font-semibold px-8">
            Back to Home
          </Button>
        </Link>
        <Link href="/explore">
          <Button variant="outline" size="lg" className="font-semibold px-8">
            Explore Destinations
          </Button>
        </Link>
      </div>

      <p className="mt-10 text-xs text-slate-400">
        Error 404 — Page not found
      </p>
    </div>
  );
}
