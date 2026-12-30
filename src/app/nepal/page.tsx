"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {PlacePhoto} from "@/experience/ui/place-photo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Mountain, Calendar, Shield, MapPin, Filter, Send, CheckCircle2, Loader2, X } from "lucide-react";
import { NEPAL_TREKS, type Trek } from "@/lib/nepal/treks";

const STATS = [
  { icon: Mountain, value: "8", label: "of 14 highest peaks on Earth" },
  { icon: MapPin, value: "8,849m", label: "Everest — world's highest summit" },
  { icon: Calendar, value: "15 treks", label: "with duration and difficulty listed" },
  { icon: Shield, value: "Check first", label: "altitude, permits & season" },
];

const MONTHS = [
  { m: "Jan", q: 1 }, { m: "Feb", q: 2 }, { m: "Mar", q: 4 }, { m: "Apr", q: 5 },
  { m: "May", q: 4 }, { m: "Jun", q: 2 }, { m: "Jul", q: 1 }, { m: "Aug", q: 1 },
  { m: "Sep", q: 3 }, { m: "Oct", q: 5 }, { m: "Nov", q: 4 }, { m: "Dec", q: 2 },
];

const DIFFICULTY_COLORS: Record<string, string> = {
  moderate: "bg-green-100 text-green-800",
  strenuous: "bg-amber-100 text-amber-800",
  extreme: "bg-red-100 text-red-700",
};

function TrekDirectory() {
  const [filter, setFilter] = useState<string>("all");

  const difficulties = ["all", "moderate", "strenuous", "extreme"];
  const filtered = filter === "all"
    ? NEPAL_TREKS
    : NEPAL_TREKS.filter((t) => t.difficulty === filter);

  return (
    <div>
      {/* Filter pills */}
      <div className="flex flex-wrap gap-2 mb-8">
        {difficulties.map((d) => (
          <button
            key={d}
            onClick={() => setFilter(d)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all border ${
              filter === d
                ? "bg-sea text-white border-emerald-600"
                : "bg-white text-slate-600 border-slate-200 hover:border-emerald-300"
            }`}
          >
            <Filter className="h-3 w-3 inline mr-1.5" />
            {d === "all" ? `All (${NEPAL_TREKS.length})` : `${d.charAt(0).toUpperCase() + d.slice(1)} (${NEPAL_TREKS.filter(t => t.difficulty === d).length})`}
          </button>
        ))}
      </div>

      {/* Trek grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((trek) => (
          <TrekCard key={trek.id} trek={trek} />
        ))}
      </div>
    </div>
  );
}

function TrekCard({ trek }: { trek: Trek }) {
  const guide =
    trek.permitRequired.some((p) => p.toLowerCase().includes("restricted")) || trek.difficulty === "extreme"
      ? "Guide required"
      : trek.maxAltitudeM >= 4200
        ? "Guide recommended"
        : "Guide optional";
  const altitudeRisk = trek.maxAltitudeM >= 5000 ? "High altitude risk" : trek.maxAltitudeM >= 3800 ? "Moderate altitude risk" : "Low altitude risk";
  const permitRule = trek.permitRequired.some((p) => p.toLowerCase().includes("restricted"))
    ? "Restricted-area rules: licensed guide or agency support required."
    : "Standard permit route: verify current NTB/park rules before booking.";
  return (
    <div className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-emerald-300 hover:shadow-lg transition-all">
      <div className="p-5">
        <div className="flex items-center justify-between mb-3">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${DIFFICULTY_COLORS[trek.difficulty]}`}>
            {trek.difficulty}
          </span>
          <span className="text-xs text-slate-600">{trek.durationDays.min}-{trek.durationDays.max} days</span>
        </div>
        <h3 className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors mb-1.5">
          {trek.name}
        </h3>
        <p className="text-xs text-slate-600 mb-3 line-clamp-2">{trek.description}</p>
        <div className="flex items-center justify-between text-xs text-slate-600 mb-4">
          <span>{trek.maxAltitudeM.toLocaleString()}m max</span>
          <span>${trek.costUSD.min}-${trek.costUSD.max}</span>
        </div>
        <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wide text-emerald-700">Route considerations</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
            <span>{guide}</span>
            <span>{trek.permitRequired.length} permit{trek.permitRequired.length === 1 ? "" : "s"}</span>
            <span>{trek.fitnessRequired} fitness</span>
            <span>${Math.round(trek.costUSD.min / trek.durationDays.max)}-${Math.round(trek.costUSD.max / trek.durationDays.min)}/day</span>
          </div>
          <div className="mt-3 space-y-1.5 text-[11px] leading-relaxed text-emerald-900">
            <p><strong>Altitude:</strong> {altitudeRisk}. {trek.maxAltitudeM >= 5000 ? "Add acclimatization and watch AMS symptoms." : "Keep a steady ascent and hydrate."}</p>
            <p><strong>Permit/rules:</strong> {permitRule}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 mb-4">
          {trek.bestSeasons.map((s) => (
            <span key={s} className="text-xs bg-slate-50 text-slate-600 px-1.5 py-0.5 rounded">
              {s}
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <Link href={`/trek/${trek.id}`} className="flex-1">
            <Button
              size="sm"
              className="w-full bg-sea hover:bg-emerald-700 text-white text-xs h-8"
            >
              View Trek
            </Button>
          </Link>
          <BookGuideButton trek={trek} />
        </div>
      </div>
    </div>
  );
}

// ─── Book a Guide CTA + Inquiry Modal ─────────────────────────
function BookGuideButton({ trek }: { trek: Trek }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="text-xs h-8 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
        onClick={() => setOpen(true)}
      >
        Book Guide
      </Button>
      {open && <InquiryModal trek={trek} onClose={() => setOpen(false)} />}
    </>
  );
}

function InquiryModal({ trek, onClose }: { trek: Trek; onClose: () => void }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    travelers: 1,
    preferredDates: "",
    budgetUSD: trek.costUSD.min,
    message: "",
  });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");

    try {
      const res = await fetch("/api/trek/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trekId: trek.id,
          ...form,
          source: "website",
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to submit");
      }

      setStatus("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong");
      setStatus("error");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-emerald-800 text-xs font-bold uppercase tracking-widest">Book a Local Guide</p>
              <h3 className="text-lg font-bold text-slate-900">{trek.name}</h3>
            </div>
            <button onClick={onClose} className="text-slate-600 hover:text-slate-600 transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>

          {status === "success" ? (
            <div className="text-center py-8">
              <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-4" />
              <h4 className="text-lg font-bold text-slate-900 mb-2">Inquiry Sent!</h4>
              <p className="text-sm text-slate-600 mb-6">Your request has been recorded. Availability and response times are unconfirmed.</p>
              <Button onClick={onClose} className="bg-sea hover:bg-emerald-700 text-white">
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="rounded-xl bg-slate-50 p-3 text-sm">This sends an inquiry to SnapTrip. No guide or dates are reserved. Confirm credentials, fees and cancellation terms directly.</p>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  placeholder="you@email.com"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Travelers</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={form.travelers}
                    onChange={(e) => setForm({ ...form, travelers: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Budget (USD)</label>
                  <input
                    type="number"
                    min={100}
                    value={form.budgetUSD}
                    onChange={(e) => setForm({ ...form, budgetUSD: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Dates</label>
                <input
                  type="text"
                  value={form.preferredDates}
                  onChange={(e) => setForm({ ...form, preferredDates: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  placeholder="e.g. October 2026, flexible"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Message (optional)</label>
                <textarea
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
                  placeholder="Any special requirements, questions, or preferences..."
                />
              </div>

              {status === "error" && (
                <p className="text-red-600 text-xs bg-red-50 p-2 rounded-lg">{errorMsg}</p>
              )}

              <Button
                type="submit"
                disabled={status === "loading"}
                className="w-full bg-sea hover:bg-emerald-700 text-white font-semibold gap-2"
              >
                {status === "loading" ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Sending...</>
                ) : (
                  <><Send className="h-4 w-4" /> Send Inquiry</>
                )}
              </Button>

              <p className="text-xs text-slate-600 text-center">
                Your inquiry includes the contact details above.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────
export default function NepalPage() {
  return (
    <div className="min-h-screen bg-white">

      {/* Hero */}
      <div className="relative flex min-h-[28rem] items-end bg-ink">
        <PlacePhoto photo="kathmandu" name="Kathmandu" eager sizes="100vw" className="absolute! inset-0" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/70 to-black/60" />
        <div className="relative z-10 mx-auto max-w-4xl px-4 pb-12 w-full">
          <Badge className="mb-4 bg-sea text-white border-0">Nepal route directory</Badge>
          <h1 className="text-4xl md:text-6xl font-extrabold text-white leading-tight drop-shadow-lg">
            Nepal treks and<br />route considerations
          </h1>
          <p className="mt-4 text-white text-lg max-w-xl">
            Review duration, difficulty and altitude. Check conditions and suitability with a qualified guide before booking.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#quiz">
              <Button size="lg" className="bg-sea hover:bg-sea-deep text-white font-semibold gap-2">
                Compare routes <ArrowRight className="h-4 w-4" />
              </Button>
            </a>
            <Link href="/trek">
              <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 bg-transparent">
                Compare All Treks
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="py-3 px-4 text-center text-sm font-medium bg-amber-800 text-white">
        Listed seasons are general guidance. Confirm current weather, trail access and permits locally.
      </div>

      {/* Stats */}
      <section className="py-14 bg-slate-50">
        <div className="mx-auto max-w-4xl px-4 grid grid-cols-2 md:grid-cols-4 gap-6">
          {STATS.map((s) => (
            <div key={s.label} className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                <s.icon className="h-5 w-5 text-emerald-800" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-600 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Limits and seasons */}
      <section id="quiz" className="py-16">
        <div className="mx-auto max-w-5xl px-4 grid md:grid-cols-2 gap-8 items-start">

          {/* The previous quiz could not reliably check the party or travel dates. */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-900 p-8">
            <p className="text-emerald-400 text-xs font-bold uppercase tracking-widest mb-1">Before choosing a route</p>
            <h2 className="text-xl font-bold text-white mb-6">Check the route requirements</h2>
            <p className="text-sm leading-relaxed text-white">
              The directory lists route examples. It cannot confirm child suitability, personal fitness, altitude tolerance or access needs. Verify the elevation profile, travel dates, required permits, insurance and costs locally.
            </p>
            <a href="#treks" className="mt-4 inline-block font-semibold text-white underline">View the route directory</a>
          </div>

          {/* Best time */}
          <div>
            <p className="text-emerald-800 text-xs font-bold uppercase tracking-widest mb-1">Best Time to Visit</p>
            <h2 className="text-xl font-bold text-slate-900 mb-6">Season confidence by month</h2>
            <div className="grid grid-cols-6 gap-2">
              {MONTHS.map(({ m, q }) => (
                <div key={m} className="text-center">
                  <div className={`h-16 rounded-lg mb-1 flex items-end justify-center pb-1 ${
                    q === 5 ? "bg-sea" :
                    q === 4 ? "bg-emerald-300" :
                    q === 3 ? "bg-amber-300" :
                    q === 2 ? "bg-slate-200" : "bg-slate-100"
                  }`} style={{ height: `${q * 14 + 20}px` }} />
                  <p className="text-xs text-slate-600">{m}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-sea inline-block" />Best</span>
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-emerald-300 inline-block" />Good</span>
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-300 inline-block" />Fair</span>
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-slate-200 inline-block" />Off-season</span>
            </div>
            <div className="mt-8 space-y-3">
              {[
                { season: "🌸 Spring (Mar-May)", tip: "Best for EBC & Annapurna. Rhododendrons in bloom." },
                { season: "🍂 Fall (Sep-Nov)", tip: "Clearest skies of the year. Most popular season." },
                { season: "❄️ Winter (Dec-Feb)", tip: "Cold at altitude. Kathmandu & Pokhara still great." },
                { season: "🌧️ Monsoon (Jun-Aug)", tip: "Lush green. Upper Mustang stays dry — hidden gem." },
              ].map((s) => (
                <div key={s.season} className="flex gap-3 text-sm">
                  <span className="font-semibold text-slate-800 w-44 shrink-0">{s.season}</span>
                  <span className="text-slate-600">{s.tip}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Trek Directory */}
      <section id="treks" className="py-16 bg-slate-50">
        <div className="mx-auto max-w-5xl px-4">
          <div className="text-center mb-10">
            <p className="text-emerald-800 text-xs font-bold uppercase tracking-widest mb-1">All Treks</p>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Himalayan Trek Reality Checks</h2>
            <p className="text-slate-600 max-w-xl mx-auto">15 curated treks from beginner-friendly Poon Hill to the extreme Three Passes circuit. Compare difficulty, altitude, cost, and season before you choose.</p>
          </div>
          <TrekDirectory />
        </div>
      </section>

      {/* Why Nepal */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="text-2xl font-bold text-slate-900 mb-8 text-center">Why Nepal is unlike anywhere else</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { emoji: "🏔️", title: "The Himalayas", body: "8 of the world's 14 peaks above 8000m including Everest (8849m), Kangchenjunga, Lhotse, and Makalu. Nowhere else on Earth comes close." },
              { emoji: "🕌", title: "Living Culture", body: "Kathmandu valley holds 7 UNESCO World Heritage sites. Buddhist monasteries, Hindu temples, and Newari architecture have been unchanged for centuries." },
              { emoji: "🦏", title: "Wildlife & Jungle", body: "Chitwan National Park is home to one-horned rhinos, Bengal tigers, and 600+ bird species. A completely different Nepal most tourists miss." },
              { emoji: "🏡", title: "Teahouse Culture", body: "Nepal invented the trekking teahouse — warm meals, local families, and community lodging at every trail stop. The most authentic travel experience in Asia." },
              { emoji: "💰", title: "Incredible Value", body: "Dal bhat refills for $4. Teahouse beds for $8. Costs vary. Verify current quotes before booking." },
              { emoji: "🛡️", title: "Safety & Support", body: "Confirm trail access, rescue arrangements and evacuation insurance for your route." },
            ].map((c) => (
              <div key={c.title} className="bg-white rounded-2xl p-6 border border-slate-100">
                <p className="text-3xl mb-3">{c.emoji}</p>
                <h3 className="font-bold text-slate-900 mb-2">{c.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Book a Guide CTA Banner */}
      <section className="py-16 bg-gradient-to-r from-emerald-50 to-sky-50">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <p className="text-emerald-800 text-xs font-bold uppercase tracking-widest mb-2">Local Expertise</p>
          <h2 className="text-2xl font-bold text-slate-900 mb-4">Want a local guide for your trek?</h2>
          <p className="text-slate-600 mb-8 max-w-lg mx-auto">
            Ask about a route and check these details with your guide before booking.
          </p>
          <div className="grid sm:grid-cols-3 gap-4 max-w-2xl mx-auto mb-8">
            {[
              { icon: "🏔️", title: "Experience", desc: "Ask about credentials and experience on your chosen route." },
              { icon: "💬", title: "Availability", desc: "Confirm dates and daily distances directly." },
              { icon: "💰", title: "Costs", desc: "Request a written quote and review cancellation terms." },
            ].map((t) => (
              <div key={t.title} className="bg-white rounded-xl p-4 border border-slate-100">
                <p className="text-2xl mb-2">{t.icon}</p>
                <h4 className="font-semibold text-slate-900 text-sm mb-1">{t.title}</h4>
                <p className="text-xs text-slate-600">{t.desc}</p>
              </div>
            ))}
          </div>
          <a href="#treks">
            <Button size="lg" className="bg-sea hover:bg-emerald-700 text-white font-semibold gap-2">
              Browse treks and ask about guides <ArrowRight className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-900 text-center">
        <div className="mx-auto max-w-2xl px-4">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to choose the right Nepal route?</h2>
          <p className="text-slate-300 mb-8">Use these guides for research. They do not confirm personal suitability.</p>
          <Link href="/trek">
            <Button size="lg" className="bg-sea hover:bg-sea-deep text-white font-semibold gap-2 text-base px-8">
              Compare routes <ArrowRight className="h-5 w-5" />
            </Button>
          </Link>
          <p className="mt-4 text-slate-300 text-xs">No signup required for the directory</p>
        </div>
      </section>

    </div>
  );
}
