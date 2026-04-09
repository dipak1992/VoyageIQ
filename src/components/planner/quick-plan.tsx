"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  Sparkles,
} from "lucide-react";

const INTERESTS = [
  { id: "culture", label: "Culture", icon: "🏛️" },
  { id: "food", label: "Food", icon: "🍜" },
  { id: "adventure", label: "Adventure", icon: "🏔️" },
  { id: "beach", label: "Beach", icon: "🏖️" },
  { id: "nightlife", label: "Nightlife", icon: "🎶" },
  { id: "nature", label: "Nature", icon: "🌿" },
  { id: "shopping", label: "Shopping", icon: "🛍️" },
  { id: "photography", label: "Photography", icon: "📸" },
  { id: "wellness", label: "Wellness", icon: "🧘" },
  { id: "art", label: "Art", icon: "🎨" },
];

const TRAVELER_STYLES = [
  { value: "solo", label: "Solo", icon: "🧑" },
  { value: "couple", label: "Couple", icon: "💑" },
  { value: "family", label: "Family", icon: "👨‍👩‍👧" },
  { value: "friends", label: "Friends", icon: "👯" },
];

const BUDGET_TIERS = [
  { value: 1500, label: "Budget", desc: "Under $1,500", icon: "💰" },
  { value: 3000, label: "Moderate", desc: "$1,500–$5,000", icon: "💳" },
  { value: 6000, label: "Luxury", desc: "$5,000+", icon: "✨" },
];

interface Preferences {
  defaultBudget: number | null;
  travelerType: string | null;
  interests: string[];
  preferredPace: string | null;
}

export function QuickPlanCard() {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [budget, setBudget] = useState(3000);
  const [days, setDays] = useState(7);
  const [travelerType, setTravelerType] = useState("solo");
  const [interests, setInterests] = useState<string[]>([]);
  const [departureCity, setDepartureCity] = useState("");
  const [season, setSeason] = useState("summer");
  const [loading, setLoading] = useState(false);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  // Load preferences from DB
  useEffect(() => {
    fetch("/api/user/profile")
      .then((r) => r.json())
      .then((data) => {
        const p: Preferences | null = data.preferences;
        if (p) {
          if (p.defaultBudget) setBudget(p.defaultBudget);
          if (p.travelerType) setTravelerType(p.travelerType);
          if (p.interests?.length) setInterests(p.interests);
        }
        setPrefsLoaded(true);
      })
      .catch(() => setPrefsLoaded(true));
  }, []);

  const toggleInterest = (id: string) => {
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const canSubmit = interests.length > 0 && departureCity.trim().length > 0;

  const handlePlan = async () => {
    if (!canSubmit) return;
    setLoading(true);

    // Save preferences to DB (fire and forget)
    fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferences: {
          defaultBudget: budget,
          travelerType,
          interests,
        },
      }),
    }).catch(() => {});

    const params = new URLSearchParams({
      budget: budget.toString(),
      days: days.toString(),
      travelerType,
      interests: interests.join(","),
      departureCity: departureCity.trim(),
      season,
      surprise: "true",
    });

    router.push(`/plan/surprise?${params.toString()}`);
  };

  return (
    <Card className="border-2 border-blue-200 bg-gradient-to-br from-blue-50 via-white to-violet-50 shadow-lg">
      <CardContent className="p-5 sm:p-6">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex w-full items-center justify-between text-left"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-md">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Don&apos;t know where to go? Let AI decide
              </h2>
              <p className="text-sm text-slate-500">
                Set your preferences — we&apos;ll find the perfect destination
              </p>
            </div>
          </div>
          <div className="shrink-0 ml-2">
            {expanded ? (
              <ChevronUp className="h-5 w-5 text-slate-400" />
            ) : (
              <ChevronDown className="h-5 w-5 text-slate-400" />
            )}
          </div>
        </button>

        {expanded && (
          <div className="mt-5 space-y-5 border-t border-blue-100 pt-5">
            {/* Budget Tier — Visual Cards */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Budget</label>
              <div className="grid grid-cols-3 gap-2">
                {BUDGET_TIERS.map((tier) => {
                  const isSelected =
                    (tier.value === 1500 && budget <= 1500) ||
                    (tier.value === 3000 && budget > 1500 && budget <= 5000) ||
                    (tier.value === 6000 && budget > 5000);
                  return (
                    <button
                      key={tier.value}
                      onClick={() => setBudget(tier.value)}
                      className={`rounded-xl border-2 p-3 text-center transition-all ${
                        isSelected
                          ? "border-blue-500 bg-blue-50 shadow-sm"
                          : "border-slate-200 bg-white hover:border-blue-300"
                      }`}
                    >
                      <span className="text-xl">{tier.icon}</span>
                      <p className={`text-sm font-semibold mt-1 ${isSelected ? "text-blue-700" : "text-slate-700"}`}>
                        {tier.label}
                      </p>
                      <p className="text-[10px] text-slate-400">{tier.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Travel Style — Visual Cards */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Travel Style</label>
              <div className="grid grid-cols-4 gap-2">
                {TRAVELER_STYLES.map((s) => (
                  <button
                    key={s.value}
                    onClick={() => setTravelerType(s.value)}
                    className={`rounded-xl border-2 p-2.5 text-center transition-all ${
                      travelerType === s.value
                        ? "border-blue-500 bg-blue-50 shadow-sm"
                        : "border-slate-200 bg-white hover:border-blue-300"
                    }`}
                  >
                    <span className="text-lg">{s.icon}</span>
                    <p className={`text-xs font-medium mt-0.5 ${travelerType === s.value ? "text-blue-700" : "text-slate-600"}`}>
                      {s.label}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Days + Departure + Season */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Days</label>
                <select
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {[3, 5, 7, 10, 14].map((d) => (
                    <option key={d} value={d}>{d} days</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">
                  <MapPin className="inline h-3 w-3 mr-0.5" />
                  From
                </label>
                <input
                  type="text"
                  value={departureCity}
                  onChange={(e) => setDepartureCity(e.target.value)}
                  placeholder="e.g. New York"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Season</label>
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="spring">Spring</option>
                  <option value="summer">Summer</option>
                  <option value="fall">Fall</option>
                  <option value="winter">Winter</option>
                </select>
              </div>
            </div>

            {/* Interests — Colorful Pills */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">
                What interests you? <span className="text-slate-400">(pick 1+)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {INTERESTS.map((i) => (
                  <button
                    key={i.id}
                    onClick={() => toggleInterest(i.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                      interests.includes(i.id)
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-white border border-slate-200 text-slate-600 hover:border-blue-300"
                    }`}
                  >
                    {i.icon} {i.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Submit */}
            <Button
              onClick={handlePlan}
              disabled={!canSubmit || loading}
              size="lg"
              className="w-full bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-base"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Finding your destination...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-5 w-5" />
                  Surprise Me — Find My Perfect Trip
                </>
              )}
            </Button>

            {!departureCity.trim() && (
              <p className="text-center text-xs text-slate-400">
                Enter your departure city to get started
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
