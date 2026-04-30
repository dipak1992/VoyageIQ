"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Camera,
  SlidersHorizontal,
  Mountain,
  Sparkles,
  ArrowRight,
  X,
  Check,
} from "lucide-react";

interface OnboardingModalProps {
  onComplete: () => void;
}

const TRAVELER_TYPES = [
  { id: "solo", label: "Solo", emoji: "🧳" },
  { id: "couple", label: "Couple", emoji: "💑" },
  { id: "family", label: "Family", emoji: "👨‍👩‍👧‍👦" },
  { id: "friends", label: "Friends", emoji: "👯" },
];

const INTERESTS = [
  "Culture",
  "Food",
  "Adventure",
  "Nature",
  "Nightlife",
  "Shopping",
  "History",
  "Beach",
];

const BUDGETS = [
  { id: "low", label: "$500–$1000" },
  { id: "mid", label: "$1000–$3000" },
  { id: "high", label: "$3000–$5000" },
  { id: "premium", label: "$5000+" },
];

const SPARKLES = [
  { id: 0, x: 12, y: 22, delay: 0.1, size: 16 },
  { id: 1, x: 28, y: 12, delay: 0.7, size: 22 },
  { id: 2, x: 44, y: 18, delay: 1.4, size: 14 },
  { id: 3, x: 68, y: 10, delay: 0.4, size: 24 },
  { id: 4, x: 82, y: 28, delay: 1.8, size: 18 },
  { id: 5, x: 18, y: 52, delay: 1.1, size: 20 },
  { id: 6, x: 34, y: 72, delay: 0.2, size: 14 },
  { id: 7, x: 54, y: 62, delay: 1.6, size: 26 },
  { id: 8, x: 76, y: 74, delay: 0.9, size: 16 },
  { id: 9, x: 88, y: 54, delay: 1.3, size: 20 },
  { id: 10, x: 8, y: 78, delay: 0.6, size: 18 },
  { id: 11, x: 62, y: 36, delay: 2, size: 15 },
];

export default function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(0); // -1 = left, 1 = right
  const [isAnimating, setIsAnimating] = useState(false);

  // Step 2 preferences
  const [travelerType, setTravelerType] = useState<string | null>(null);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [budget, setBudget] = useState<string | null>(null);

  const goToStep = useCallback(
    (next: number) => {
      if (isAnimating) return;
      setDirection(next > step ? 1 : -1);
      setIsAnimating(true);
      setTimeout(() => {
        setStep(next);
        setIsAnimating(false);
      }, 300);
    },
    [step, isAnimating]
  );

  const handleDismiss = () => {
    localStorage.setItem("snaptrip_onboarded", "true");
    onComplete();
  };

  const handleComplete = async () => {
    try {
      await fetch("/api/user/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          travelerType,
          interests: selectedInterests,
          budget,
        }),
      });
    } catch {
      // Silently fail — preferences are optional
    }
    localStorage.setItem("snaptrip_onboarded", "true");
    onComplete();
    const budgetMap: Record<string, number> = {
      low: 1000,
      mid: 3000,
      high: 5000,
      premium: 7500,
    };
    const params = new URLSearchParams({
      budget: String(budget ? budgetMap[budget] ?? 3000 : 3000),
      travelerType: travelerType || "solo",
      interests: selectedInterests.map((interest) => interest.toLowerCase()).join(",") || "culture",
      source: "preferences",
    });
    router.push(`/inspire?${params.toString()}`);
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((i) => i !== interest)
        : [...prev, interest]
    );
  };

  const slideStyle = {
    transform: isAnimating
      ? `translateX(${direction * -100}%)`
      : "translateX(0)",
    opacity: isAnimating ? 0 : 1,
    transition: "transform 300ms ease-in-out, opacity 300ms ease-in-out",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleDismiss}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-lg mx-4">
        <Card className="overflow-hidden border-0 bg-white shadow-2xl rounded-2xl">
          {/* Close button */}
          <button
            onClick={handleDismiss}
            className="absolute top-4 right-4 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>

          <CardContent className="p-0">
            <div className="overflow-hidden">
              <div style={slideStyle}>
                {/* ──── Step 1: Welcome ──── */}
                {step === 0 && (
                  <div className="p-8 text-center">
                    <div className="mb-6">
                      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 shadow-lg">
                        <Sparkles className="h-8 w-8 text-white" />
                      </div>
                      <h2 className="text-2xl font-extrabold text-slate-900">
                        Welcome to SnapTrip! 🌍
                      </h2>
                      <p className="mt-2 text-sm text-slate-500">
                        Plan trips in seconds with AI
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-3 mb-8">
                      {[
                        {
                          icon: Camera,
                          gradient: "from-pink-500 to-violet-500",
                          title: "Snap Trip",
                          desc: "Photo to itinerary",
                        },
                        {
                          icon: SlidersHorizontal,
                          gradient: "from-blue-500 to-emerald-500",
                          title: "Plan Your Way",
                          desc: "Custom preferences",
                        },
                        {
                          icon: Mountain,
                          gradient: "from-emerald-500 to-teal-500",
                          title: "Himalayan Treks",
                          desc: "15 curated routes",
                        },
                      ].map(({ icon: Icon, gradient, title, desc }) => (
                        <div
                          key={title}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-center"
                        >
                          <div
                            className={`mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} shadow-md`}
                          >
                            <Icon className="h-5 w-5 text-white" />
                          </div>
                          <p className="text-xs font-bold text-slate-900">
                            {title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {desc}
                          </p>
                        </div>
                      ))}
                    </div>

                    <Button
                      onClick={() => goToStep(1)}
                      className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 h-11 text-sm font-bold"
                    >
                      Next
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                )}

                {/* ──── Step 2: Preferences ──── */}
                {step === 1 && (
                  <div className="p-8">
                    <div className="text-center mb-6">
                      <h2 className="text-xl font-extrabold text-slate-900">
                        Set Your Travel Preferences
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Help AI personalize your trips
                      </p>
                    </div>

                    {/* Traveler type */}
                    <div className="mb-5">
                      <p className="text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                        Traveler type
                      </p>
                      <div className="grid grid-cols-4 gap-2">
                        {TRAVELER_TYPES.map(({ id, label, emoji }) => (
                          <button
                            key={id}
                            onClick={() => setTravelerType(id)}
                            className={`flex flex-col items-center gap-1 rounded-xl border-2 p-3 transition-all ${
                              travelerType === id
                                ? "border-violet-500 bg-violet-50"
                                : "border-slate-100 bg-white hover:border-slate-200"
                            }`}
                          >
                            <span className="text-xl">{emoji}</span>
                            <span className="text-xs font-medium text-slate-700">
                              {label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Interests */}
                    <div className="mb-5">
                      <p className="text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                        Interests
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {INTERESTS.map((interest) => (
                          <button
                            key={interest}
                            onClick={() => toggleInterest(interest)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-all ${
                              selectedInterests.includes(interest)
                                ? "border-violet-500 bg-violet-500 text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                            }`}
                          >
                            {selectedInterests.includes(interest) && (
                              <Check className="inline mr-1 h-3 w-3" />
                            )}
                            {interest}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Budget */}
                    <div className="mb-6">
                      <p className="text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">
                        Budget range
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {BUDGETS.map(({ id, label }) => (
                          <button
                            key={id}
                            onClick={() => setBudget(id)}
                            className={`rounded-xl border-2 px-3 py-2.5 text-xs font-semibold transition-all ${
                              budget === id
                                ? "border-violet-500 bg-violet-50 text-violet-700"
                                : "border-slate-100 bg-white text-slate-600 hover:border-slate-200"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <Button
                      onClick={() => goToStep(2)}
                      className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 h-11 text-sm font-bold"
                    >
                      Next
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                )}

                {/* ──── Step 3: All Set ──── */}
                {step === 2 && (
                  <div className="p-8 text-center relative overflow-hidden">
                    {/* Animated sparkles */}
                    {SPARKLES.map(({ id, x, y, delay, size }) => (
                      <Sparkles
                        key={id}
                        className="absolute text-amber-400 pointer-events-none"
                        style={{
                          left: `${x}%`,
                          top: `${y}%`,
                          width: size,
                          height: size,
                          opacity: 0,
                          animation: `sparkle-float 3s ease-in-out ${delay}s infinite`,
                        }}
                      />
                    ))}

                    <div className="relative z-10">
                      <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg animate-bounce">
                        <Sparkles className="h-10 w-10 text-white" />
                      </div>
                      <h2 className="text-2xl font-extrabold text-slate-900">
                        You&apos;re All Set!
                      </h2>
                      <p className="mt-2 text-sm text-slate-500">
                        Your preferences are saved. Let&apos;s plan something
                        amazing.
                      </p>

                      <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 border border-emerald-200">
                        <Sparkles className="h-4 w-4 text-emerald-500" />
                        Your first trip is free!
                      </div>

                      <div className="mt-8">
                        <Button
                          onClick={handleComplete}
                          className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 h-11 text-sm font-bold"
                        >
                          Start Planning
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step indicators */}
            <div className="flex items-center justify-center gap-2 pb-6">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === step
                      ? "w-6 bg-violet-500"
                      : i < step
                        ? "w-2 bg-violet-300"
                        : "w-2 bg-slate-200"
                  }`}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Sparkle keyframes */}
        <style jsx global>{`
          @keyframes sparkle-float {
            0%,
            100% {
              opacity: 0;
              transform: translateY(0) scale(0.5);
            }
            50% {
              opacity: 0.8;
              transform: translateY(-12px) scale(1);
            }
          }
        `}</style>
      </div>
    </div>
  );
}
