"use client";

import {useAvailability,PlanningOptions} from "@/components/availability";
import { useState, useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import {
  Sparkles,
  MapPin,
  DollarSign,
  Calendar,
  ArrowRight,
  Loader2,
  Users,
  Globe,
  Compass,
  RefreshCw,
  ShieldCheck,
  Plane,
  AlertTriangle,
} from "lucide-react";

// ─── Constants ─────────────────────────────────────────────
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function seasonFromMonth(month: string) {
  const index = MONTHS.findIndex((m) => m === month);
  if (index >= 2 && index <= 4) return "spring";
  if (index >= 5 && index <= 7) return "summer";
  if (index >= 8 && index <= 10) return "fall";
  return "winter";
}

const TRAVELER_TYPES = [
  { value: "solo", label: "Solo", icon: "🧳" },
  { value: "couple", label: "Couple", icon: "💑" },
  { value: "family", label: "Family", icon: "👨‍👩‍👧‍👦" },
  { value: "friends", label: "Friends", icon: "👯" },
];

const FUN_FACTS = [
  "There are more than 195 countries to explore on Earth.",
  "The longest flight in the world is over 18 hours.",
  "Iceland has no mosquitoes — at all.",
  "Japan has more than 6,800 islands.",
  "Venice is built on 118 small islands.",
  "Bhutan measures success by Gross National Happiness.",
  "Indonesia has 17,508 islands — the most of any country.",
  "There are more kangaroos in Australia than people.",
  "Greece has more archaeological museums than any other country.",
  "The Sahara Desert is roughly the same size as the United States.",
];

interface Suggestion {
  country: string;
  countryCode: string;
  city: string;
  emoji: string;
  whyPerfect: string;
  bestMonth: string;
  visaComplexity: "low" | "medium" | "high";
  airportTransferSimplicity: "simple" | "moderate" | "hard";
  hiddenCostRisk: "low" | "medium" | "high";
  stressLevel: "low" | "medium" | "high";
  weatherRisk: "low" | "medium" | "high";
  watchOutFor: string;
  betterIf: string;
  activities: string[];
  bestFor: string;
}

export default function InspirePage() {
  return useAvailability().photo ? <AvailablePage/> : <PlanningOptions feature="Travel inspiration"/>;
}
function AvailablePage() {


  // Form state
  const [quickRequest, setQuickRequest] = useState("");
  const [departureCity, setDepartureCity] = useState("");
  const [passportCountry, setPassportCountry] = useState("");
  const [budget, setBudget] = useState(0);
  const [days, setDays] = useState(7);
  const [selectedMonth, setSelectedMonth] = useState(
    MONTHS[new Date().getMonth()]
  );
  const [travelerType, setTravelerType] = useState("solo");

  // Results state
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [funFact, setFunFact] = useState(0);

  // Rotate fun facts during loading
  useEffect(() => {
    if (!isLoading) return;
    const timer = setInterval(
      () => setFunFact((f) => (f + 1) % FUN_FACTS.length),
      3500
    );
    return () => clearInterval(timer);
  }, [isLoading]);

  const parseQuickRequest = (value: string) => {
    const dayMatch = value.match(/(\d+)\s*(day|days|night|nights)/i);
    const budgetMatch = value.match(/(?:under|below|less than|for|budget)\s*\$?([\d,]+)/i) || value.match(/\$([\d,]+)/);
    const fromMatch = value.match(/\bfrom\s+([a-zA-Z\s]+?)(?:\s+in\s+|\s+for\s+|\s+under\s+|$)/i);
    if (dayMatch) setDays(Number(dayMatch[1]) + Number(dayMatch[2].toLowerCase().startsWith("night")));
    if (budgetMatch) setBudget(Number(budgetMatch[1].replace(/,/g, "")));
    if (fromMatch) setDepartureCity(fromMatch[1].trim());
  };

  const handleGenerate = async () => {
    if (!budget || budget < 0 || days < 1 || days > 60) return setError("Enter a positive budget and 1–60 days.");
    setIsLoading(true);
    setError(null);
    setSuggestions([]);
    setFunFact(0);

    try {
      const res = await fetch("/api/trip/inspire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budget,
          days,
          month: selectedMonth,
          travelerType,
          departureCity,
          passportCountry,
          quickRequest,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to generate suggestions");
      }

      const data = await res.json();
      setSuggestions(data.suggestions || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-slate-50">
      {/* ═══════════════════════════════════════════════════════ */}
      {/* HERO                                                   */}
      {/* ═══════════════════════════════════════════════════════ */}
      <div className="relative overflow-hidden bg-gradient-to-br from-amber-600 via-orange-600 to-pink-600">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,200,50,0.5),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(255,80,150,0.4),transparent_50%)]" />
        </div>
        <div className="relative mx-auto max-w-3xl px-4 py-14 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
            <Compass className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Find trip ideas
          </h1>
          <p className="mt-3 text-base sm:text-lg text-white/80 max-w-lg mx-auto">
            Ask something like “5 days under $900 from Dallas.” Review the suggestions and check costs for your party in the planner.
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════ */}
      {/* FORM                                                   */}
      {/* ═══════════════════════════════════════════════════════ */}
      <div className="mx-auto max-w-3xl px-4 -mt-8 relative z-10">
        <div className="rounded-2xl bg-white shadow-xl border border-slate-200 p-6 sm:p-8">
          <div className="mb-6 rounded-2xl border border-blue-100 bg-blue-50 p-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-2">
              <Compass className="h-4 w-4 text-blue-600" />
              Quick request
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                aria-label="Quick request" value={quickRequest}
                onChange={(e) => setQuickRequest(e.target.value)}
                onBlur={(e) => parseQuickRequest(e.target.value)}
                placeholder="5 days under $900 from Dallas"
                className="min-h-11 flex-1 rounded-xl border border-blue-100 bg-white px-4 text-sm font-medium text-slate-800 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
              />
              <Button type="button" variant="outline" className="bg-white" onClick={() => parseQuickRequest(quickRequest)}>
                Parse
              </Button>
            </div>
          </div>

          <div className="mb-6 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800">Departure city</label>
              <input
                aria-label="Departure city" value={departureCity}
                onChange={(e) => setDepartureCity(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800">Passport country</label>
              <input
                aria-label="Passport country" value={passportCountry}
                onChange={(e) => setPassportCountry(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <label className="mb-6 block text-sm font-semibold text-slate-800">
            <DollarSign className="mr-1 inline h-4 w-4" />Total budget (USD)
            <input type="number" min="0.01" step="0.01" className="mt-2 block w-full rounded-xl border border-slate-300 p-3"
              value={budget || ""} onChange={e => setBudget(Number(e.target.value))} />
          </label>

          {/* Days selector */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Calendar className="h-4 w-4 text-blue-600" />
                Trip Duration
              </label>
              <span className="text-lg font-bold text-blue-600">
                {days} {days === 1 ? "day" : "days"}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 13 }, (_, i) => i + 2).map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  className={`h-9 w-9 rounded-lg text-sm font-medium transition-all ${
                    days === d
                      ? "bg-blue-600 text-white shadow-md scale-105"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Month picker */}
          <div className="mb-6">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
              <Globe className="h-4 w-4 text-violet-600" />
              Travel Month
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {MONTHS.map((m, i) => (
                <button
                  key={m}
                  onClick={() => setSelectedMonth(m)}
                  className={`rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    selectedMonth === m
                      ? "bg-violet-600 text-white shadow-md scale-105"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {MONTH_SHORT[i]}
                </button>
              ))}
            </div>
          </div>

          {/* Traveler type */}
          <div className="mb-8">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
              <Users className="h-4 w-4 text-pink-600" />
              Traveler Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TRAVELER_TYPES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setTravelerType(t.value)}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
                    travelerType === t.value
                      ? "bg-pink-600 text-white shadow-md scale-105"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <span>{t.icon}</span>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Generate button */}
          <Button
            onClick={handleGenerate}
            disabled={isLoading}
            className="w-full h-13 text-base font-bold bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-lg hover:shadow-xl transition-all rounded-xl"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Looking for ideas...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-5 w-5" />
                Find trip ideas
              </>
            )}
          </Button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════ */}
      {/* LOADING STATE                                          */}
      {/* ═══════════════════════════════════════════════════════ */}
      {isLoading && (
        <div className="mx-auto max-w-3xl px-4 mt-8">
          <div className="rounded-2xl bg-white/80 backdrop-blur border border-slate-200 p-8 text-center">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center animate-pulse">
                <Compass className="h-5 w-5 text-white animate-spin" />
              </div>
              <p className="text-sm font-semibold text-slate-700">
                SnapTrip is checking what you can actually take...
              </p>
            </div>
            <p className="text-xs text-slate-500 animate-pulse">
              {FUN_FACTS[funFact]}
            </p>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* ERROR STATE                                            */}
      {/* ═══════════════════════════════════════════════════════ */}
      {error && (
        <div className="mx-auto max-w-3xl px-4 mt-8">
          <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-center">
            <p className="text-sm text-red-600 font-medium">{error}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 border-red-300 text-red-600 hover:bg-red-50"
              onClick={handleGenerate}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Try again
            </Button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* RESULTS — 3 Destination Cards                          */}
      {/* ═══════════════════════════════════════════════════════ */}
      {suggestions.length > 0 && (
        <div className="mx-auto max-w-4xl px-4 mt-10 pb-16">
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-slate-900">
              Trip ideas to explore
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Based on ${budget.toLocaleString()} budget, {days} days from {departureCity || "your city"} in {selectedMonth}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {suggestions.map((s, i) => (
              <Card
                key={`${s.countryCode}-${i}`}
                className="group overflow-hidden border-slate-200 hover:shadow-xl hover:-translate-y-1 transition-all bg-white"
              >
                {/* Color accent bar */}
                <div
                  className={`h-1.5 ${
                    i === 0
                      ? "bg-gradient-to-r from-amber-400 to-orange-500"
                      : i === 1
                        ? "bg-gradient-to-r from-violet-500 to-pink-500"
                        : "bg-gradient-to-r from-emerald-400 to-teal-500"
                  }`}
                />

                <CardContent className="p-5">
                  {/* Header */}
                  <div className="flex items-start gap-3 mb-3">
                    <span className="text-3xl">{s.emoji}</span>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">
                        {s.city}
                      </h3>
                      <p className="text-xs text-slate-500">{s.country}</p>
                    </div>
                  </div>

                  {/* Why perfect */}
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">
                    {s.whyPerfect}
                  </p>

                  <p className="text-sm mb-4">Price unknown. Confirm party and expenses in the planner.</p>

                  <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-bold">AI suggestions · verify independently</p>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
                      {[
                        { icon: Calendar, label: "Best", value: s.bestMonth },
                        { icon: ShieldCheck, label: "Visa", value: s.visaComplexity },
                        { icon: Plane, label: "Airport", value: s.airportTransferSimplicity },
                        { icon: AlertTriangle, label: "Hidden", value: s.hiddenCostRisk },
                      ].map(({ icon: Icon, label, value }) => (
                        <div key={label} className="rounded-lg bg-white px-2 py-1.5">
                          <p className="flex items-center gap-1 font-bold text-slate-500"><Icon className="h-3 w-3" />{label}</p>
                          <p className="mt-0.5 capitalize text-slate-900">{value}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Activities */}
                  <div className="space-y-1.5 mb-5">
                    {s.activities.map((act, j) => (
                      <div
                        key={j}
                        className="flex items-start gap-2 text-sm text-slate-600"
                      >
                        <MapPin className="h-3.5 w-3.5 text-slate-400 mt-0.5 shrink-0" />
                        <span>{act}</span>
                      </div>
                    ))}
                  </div>

                  {/* Best for badge */}
                  <div className="mb-4">
                    <span className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-600 rounded-full px-2.5 py-1 font-medium">
                      <Users className="h-3 w-3" />
                      Best for {s.bestFor}
                    </span>
                  </div>
                  <div className="mb-4 space-y-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                    <p><strong>Watch out:</strong> {s.watchOutFor}</p>
                    <p><strong>Better if:</strong> {s.betterIf}</p>
                  </div>

                  {/* CTA */}
                  <Link
                    href={`/plan/surprise?surprise=true&budget=${budget}&days=${days}&travelerType=${travelerType}&season=${seasonFromMonth(selectedMonth)}&departureCity=${encodeURIComponent(departureCity || "")}&destinationCountry=${encodeURIComponent(s.country)}&specificDestination=${encodeURIComponent(s.city)}&interests=${encodeURIComponent("culture,food,easy logistics")}`}
                  >
                    <Button className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-sm font-semibold rounded-xl">
                      Build This Trip
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Regenerate */}
          <div className="text-center mt-6">
            <Button
              variant="outline"
              onClick={handleGenerate}
              disabled={isLoading}
              className="border-slate-300 text-slate-600 hover:bg-slate-50 rounded-xl"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Show me more ideas
            </Button>
          </div>
        </div>
      )}

      {/* Bottom spacer when no results */}
      {suggestions.length === 0 && !isLoading && <div className="h-16" />}
    </div>
  );
}
