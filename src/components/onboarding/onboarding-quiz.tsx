"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ArrowRight,
  Check,
  DollarSign,
  Globe,
  Heart,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

interface OnboardingResult {
  budgetRange: string;
  travelStyle: string;
  interests: string[];
}

interface OnboardingQuizProps {
  userName: string;
  onComplete: (result: OnboardingResult) => void;
}

const BUDGET_OPTIONS = [
  { id: "budget", label: "Budget", desc: "Under $1,500", icon: "💰", color: "border-emerald-300 bg-emerald-50 text-emerald-700" },
  { id: "moderate", label: "Moderate", desc: "$1,500 – $4,000", icon: "💳", color: "border-blue-300 bg-blue-50 text-blue-700" },
  { id: "luxury", label: "Luxury", desc: "$4,000+", icon: "✨", color: "border-amber-300 bg-amber-50 text-amber-700" },
];

const STYLE_OPTIONS = [
  { id: "solo", label: "Solo Explorer", icon: "🧭", desc: "Just me and the world" },
  { id: "couple", label: "Romantic Getaway", icon: "💕", desc: "Trip for two" },
  { id: "family", label: "Family Fun", icon: "👨‍👩‍👧‍👦", desc: "Kids-friendly adventures" },
  { id: "friends", label: "Friend Group", icon: "🎉", desc: "Squad goals" },
];

const INTEREST_OPTIONS = [
  { id: "culture", label: "Culture & History", icon: "🏛️" },
  { id: "food", label: "Food & Cuisine", icon: "🍜" },
  { id: "adventure", label: "Adventure", icon: "🏔️" },
  { id: "beach", label: "Beach & Relaxation", icon: "🏖️" },
  { id: "nightlife", label: "Nightlife", icon: "🎶" },
  { id: "nature", label: "Nature & Wildlife", icon: "🌿" },
  { id: "shopping", label: "Shopping", icon: "🛍️" },
  { id: "photography", label: "Photography", icon: "📸" },
  { id: "wellness", label: "Wellness & Spa", icon: "🧘" },
  { id: "architecture", label: "Architecture", icon: "🏗️" },
  { id: "sports", label: "Sports", icon: "⚽" },
  { id: "art", label: "Art & Museums", icon: "🎨" },
];

export function OnboardingQuiz({ userName, onComplete }: OnboardingQuizProps) {
  const [step, setStep] = useState(0);
  const [budget, setBudget] = useState("");
  const [style, setStyle] = useState("");
  const [interests, setInterests] = useState<string[]>([]);

  const toggleInterest = (id: string) => {
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleComplete = () => {
    const result: OnboardingResult = {
      budgetRange: budget,
      travelStyle: style,
      interests,
    };
    localStorage.setItem("snaptrip_onboarded", "true");
    localStorage.setItem("snaptrip_preferences", JSON.stringify(result));
    onComplete(result);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <Card className="w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-300">
        <CardContent className="p-6 sm:p-8">
          {/* Progress */}
          <div className="mb-6 flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  i <= step ? "bg-blue-600" : "bg-slate-200"
                }`}
              />
            ))}
          </div>

          {/* Step 0: Budget */}
          {step === 0 && (
            <div>
              <div className="mb-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100">
                  <DollarSign className="h-6 w-6 text-blue-600" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  Welcome, {userName.split(" ")[0]}! 👋
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Let&apos;s personalize your experience. What&apos;s your typical trip budget?
                </p>
              </div>

              <div className="space-y-2">
                {BUDGET_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setBudget(opt.id)}
                    className={`flex w-full items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
                      budget === opt.id
                        ? opt.color + " ring-2 ring-offset-1"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-2xl">{opt.icon}</span>
                    <div className="flex-1">
                      <p className="font-semibold">{opt.label}</p>
                      <p className="text-xs text-slate-500">{opt.desc}</p>
                    </div>
                    {budget === opt.id && <Check className="h-5 w-5" />}
                  </button>
                ))}
              </div>

              <Button
                onClick={() => setStep(1)}
                disabled={!budget}
                className="mt-6 w-full"
                size="lg"
              >
                Next
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Step 1: Travel Style */}
          {step === 1 && (
            <div>
              <div className="mb-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-pink-100">
                  <Users className="h-6 w-6 text-pink-600" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  How do you usually travel?
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  This helps us suggest the right destinations
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setStyle(opt.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-4 text-center transition-all ${
                      style === opt.id
                        ? "border-pink-300 bg-pink-50 text-pink-700 ring-2 ring-pink-200 ring-offset-1"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-2xl">{opt.icon}</span>
                    <p className="text-sm font-semibold">{opt.label}</p>
                    <p className="text-[11px] text-slate-500">{opt.desc}</p>
                  </button>
                ))}
              </div>

              <div className="mt-6 flex gap-2">
                <Button variant="outline" onClick={() => setStep(0)} className="flex-1">
                  Back
                </Button>
                <Button onClick={() => setStep(2)} disabled={!style} className="flex-1">
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Interests */}
          {step === 2 && (
            <div>
              <div className="mb-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-violet-100">
                  <Heart className="h-6 w-6 text-violet-600" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  What excites you most?
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Pick at least 2 interests (select as many as you like)
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {INTEREST_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => toggleInterest(opt.id)}
                    className={`flex flex-col items-center gap-1 rounded-xl border-2 p-3 text-center transition-all ${
                      interests.includes(opt.id)
                        ? "border-violet-300 bg-violet-50 text-violet-700 ring-1 ring-violet-200"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-xl">{opt.icon}</span>
                    <p className="text-[11px] font-medium leading-tight">{opt.label}</p>
                  </button>
                ))}
              </div>

              <div className="mt-6 flex gap-2">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                  Back
                </Button>
                <Button
                  onClick={handleComplete}
                  disabled={interests.length < 2}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700"
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  Start Exploring
                </Button>
              </div>
            </div>
          )}

          {/* Skip */}
          <button
            onClick={() => {
              localStorage.setItem("snaptrip_onboarded", "true");
              onComplete({ budgetRange: "", travelStyle: "", interests: [] });
            }}
            className="mt-4 w-full text-center text-xs text-slate-400 hover:text-slate-600 transition-colors"
          >
            Skip for now
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
