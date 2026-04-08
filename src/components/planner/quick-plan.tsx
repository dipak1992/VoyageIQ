"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  DollarSign,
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

  // Load saved preferences from onboarding
  useEffect(() => {
    try {
      const saved = localStorage.getItem("snaptrip_preferences");
      if (saved) {
        const prefs = JSON.parse(saved);
        if (prefs.budgetRange === "budget") setBudget(1500);
        if (prefs.budgetRange === "moderate") setBudget(3000);
        if (prefs.budgetRange === "luxury") setBudget(6000);
        if (prefs.travelStyle) setTravelerType(prefs.travelStyle);
        if (prefs.interests?.length) setInterests(prefs.interests);
      }
    } catch {}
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

    // Navigate to a special "surprise me" plan page with query params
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
                Tell us your preferences — we&apos;ll find the perfect destination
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
          <div className="mt-5 space-y-4 border-t border-blue-100 pt-5">
            {/* Row 1: Budget, Days, Style */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Budget (USD)</label>
                <select
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={1000}>$1,000</option>
                  <option value={1500}>$1,500</option>
                  <option value={2000}>$2,000</option>
                  <option value={3000}>$3,000</option>
                  <option value={5000}>$5,000</option>
                  <option value={7500}>$7,500</option>
                  <option value={10000}>$10,000+</option>
                </select>
              </div>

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
                <label className="text-xs font-medium text-slate-600">Traveler</label>
                <select
                  value={travelerType}
                  onChange={(e) => setTravelerType(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="solo">Solo</option>
                  <option value="couple">Couple</option>
                  <option value="family">Family</option>
                  <option value="friends">Friends</option>
                </select>
              </div>
            </div>

            {/* Row 2: Departure + Season */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">
                  <MapPin className="inline h-3 w-3 mr-0.5" />
                  Departure City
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

            {/* Interests */}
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
