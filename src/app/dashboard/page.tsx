"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { useUserPlan } from "@/hooks/use-user-plan";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import Image from "next/image";
import {
  getPopularCountries,
  getCountriesByContinent,
  getCountryByCodeOrName,
  searchCountries,
} from "@/lib/countries";
import type { Country } from "@/lib/countries";
import {
  Camera, Loader2, Search, MapPin, Globe, Sparkles, ArrowRight, Compass,
  Upload, Gift, Copy, Check, Mountain, ChevronRight,
  Zap, Shield, Clock, Crown, SlidersHorizontal, BellRing, BookmarkCheck,
  PlaneTakeoff,
} from "lucide-react";
import Link from "next/link";
import { resizeImage, readAsDataUrl } from "@/lib/snap/image-utils";
import OnboardingModal from "@/components/onboarding-modal";
import { SocialProofBar, SocialProofTicker } from "@/components/social-proof-bar";

// ─── Detection steps & fun facts ────────────────────────────
const DETECT_STEPS = [
  { icon: "📍", text: "Detecting location from your photo..." },
  { icon: "🏛️", text: "Identifying landmarks & architecture..." },
  { icon: "🗺️", text: "Building your personalized itinerary..." },
  { icon: "🍜", text: "Adding local restaurants & hotels..." },
  { icon: "✨", text: "Finishing with local tips & hidden gems..." },
];

const FUN_FACTS = [
  "🇧🇹 Bhutan measures success by Gross National Happiness, not GDP.",
  "🗼 The Eiffel Tower grows ~6 inches taller in summer due to heat expansion.",
  "🏔️ Nepal has 8 of the world's 14 peaks above 8,000m.",
  "🇯🇵 Japan has more than 6,800 islands but most people live on just 4.",
  "🌊 Indonesia has 17,508 islands — the most of any country.",
  "🇮🇸 Iceland has no mosquitoes. At all.",
  "🏜️ The Sahara Desert is roughly the same size as the entire United States.",
  "🇮🇹 Venice is built on 118 small islands connected by 400+ bridges.",
  "🦘 There are more kangaroos in Australia than people.",
  "🇬🇷 Greece has more archaeological museums than any other country.",
];

type PlanUsage = {
  plan: "free" | "pro" | "per_trip";
  tripsUsed: number;
  tripsLimit: number | null;
  tripCredits: number;
  isPremium: boolean;
};

function formatTravelerType(value: string | null | undefined) {
  if (!value) return "your style";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const { isPremium } = useUserPlan();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [selectedContinent, setSelectedContinent] = useState<string | null>(null);
  const [tripsCount, setTripsCount] = useState<number | null>(null);
  const [hasHandoff, setHasHandoff] = useState(false);
  const [prefs, setPrefs] = useState<{
    defaultBudget: number | null;
    travelerType: string | null;
    interests: string[];
  } | null>(null);
  const [referral, setReferral] = useState<{ referralUrl: string; tripCredits: number; referralCount: number } | null>(null);
  const [planUsage, setPlanUsage] = useState<PlanUsage | null>(null);
  const [copied, setCopied] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Snap detection state
  const [snapPreview, setSnapPreview] = useState<string | null>(null);
  const [snapAnalyzing, setSnapAnalyzing] = useState(false);
  const [snapResult, setSnapResult] = useState<{ city: string; country: string; description: string } | null>(null);
  const [snapError, setSnapError] = useState<string | null>(null);
  const [detectStep, setDetectStep] = useState(0);
  const [funFact, setFunFact] = useState(0);

  // Recent trips
  const [recentTrips, setRecentTrips] = useState<Array<{
    id: string; name: string; country: string; imageUrl: string | null;
    daysAllocated: number; estimatedTotal: number;
  }>>([]);

  // Check for unfinished snap-trip handoff on mount
  useEffect(() => {
    const h = sessionStorage.getItem("snapTripHandoff");
    if (h) setHasHandoff(true);
  }, []);

  useEffect(() => {
    if (user) {
      fetch("/api/user/profile")
        .then((r) => r.json())
        .then((data) => {
          if (data.preferences) setPrefs(data.preferences);
          if (typeof data.user?.tripCount === "number") setTripsCount(data.user.tripCount);
          else if (typeof data.tripsCount === "number") setTripsCount(data.tripsCount);
        })
        .catch(() => {});
      fetch("/api/user/plan")
        .then((r) => r.json())
        .then((data) => {
          if (data.plan) setPlanUsage(data);
        })
        .catch(() => {});
      fetch("/api/referral")
        .then((r) => r.json())
        .then((data) => { if (data.referralUrl) setReferral(data); })
        .catch(() => {});
      // Fetch recent saved trips
      fetch("/api/trip/list")
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setRecentTrips(data.slice(0, 3).map((d: Record<string, unknown>) => ({
              id: d.id as string,
              name: d.name as string,
              country: d.country as string,
              imageUrl: d.imageUrl as string | null,
              daysAllocated: d.daysAllocated as number,
              estimatedTotal: d.estimatedTotal as number,
            })));
          }
        })
        .catch(() => {});
    }
  }, [user]);

  // Show onboarding for new users
  useEffect(() => {
    if (
      tripsCount === 0 &&
      typeof window !== "undefined" &&
      !localStorage.getItem("snaptrip_onboarded")
    ) {
      setShowOnboarding(true);
    }
  }, [tripsCount]);

  // Rotate detection steps & fun facts during analysis
  useEffect(() => {
    if (!snapAnalyzing) { setDetectStep(0); setFunFact(0); return; }
    const stepTimer = setInterval(() => setDetectStep((s) => (s + 1) % DETECT_STEPS.length), 2500);
    const factTimer = setInterval(() => setFunFact((f) => (f + 1) % FUN_FACTS.length), 4000);
    return () => { clearInterval(stepTimer); clearInterval(factTimer); };
  }, [snapAnalyzing]);

  const handleCopyReferral = () => {
    if (!referral?.referralUrl) return;
    navigator.clipboard.writeText(referral.referralUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Snap file handler (inline on dashboard) with client-side compression
  const handleSnapFile = useCallback(async (f: File) => {
    if (!f.type.startsWith("image/")) return;
    if (f.size > 10 * 1024 * 1024) return;
    setSnapPreview(URL.createObjectURL(f));
    setSnapResult(null);
    setSnapError(null);
    setSnapAnalyzing(true);

    try {
      const compressed = await resizeImage(f);
      const previewDataUrl = await readAsDataUrl(f);

      const formData = new FormData();
      formData.append("image", compressed);
      const res = await fetch("/api/trip/from-image", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Failed");
      const data = await res.json();

      setSnapResult({
        city: data.analysis.location.city,
        country: data.analysis.location.country,
        description: data.analysis.description,
      });
      try {
        sessionStorage.setItem("snapTripHandoff", JSON.stringify({
          analysis: data.analysis,
          prefill: data.prefill,
          previewDataUrl,
          departureCity: "",
          gpsConfirmed: !!data.gpsConfirmed,
          timestamp: Date.now(),
        }));
      } catch {
        sessionStorage.setItem("snapTripHandoff", JSON.stringify({
          analysis: data.analysis,
          prefill: data.prefill,
          departureCity: "",
          gpsConfirmed: !!data.gpsConfirmed,
          timestamp: Date.now(),
        }));
      }
    } catch (err) {
      setSnapError(err instanceof Error ? err.message : "Could not analyze image");
    } finally {
      setSnapAnalyzing(false);
    }
  }, []);

  const handleSnapDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleSnapFile(f);
  }, [handleSnapFile]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth/login");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const handleCountrySelect = (country: Country) => {
    router.push(`/plan/${country.code.toLowerCase()}`);
  };

  const popularCountries = getPopularCountries();
  const continentGroups = getCountriesByContinent();
  const continents = Object.keys(continentGroups).sort();
  const preferredInterest = prefs?.interests?.[0];
  const suggestedCountry =
    preferredInterest?.toLowerCase().includes("adventure")
      ? getCountryByCodeOrName("Nepal")
      : preferredInterest?.toLowerCase().includes("food")
        ? getCountryByCodeOrName("Japan")
        : popularCountries[0];
  const smartActionHref = hasHandoff
    ? "/snap-trip"
    : recentTrips[0]
      ? `/trips/${recentTrips[0].id}`
      : suggestedCountry
        ? `/plan/${suggestedCountry.code.toLowerCase()}`
        : "/snap-trip";
  const smartActionLabel = hasHandoff
    ? "Continue Snap Trip"
    : recentTrips[0]
      ? "Resume Latest Trip"
      : suggestedCountry
        ? `Plan ${suggestedCountry.name}`
        : "Plan a Trip";
  const tripUsagePercent = planUsage?.tripsLimit
    ? Math.min(100, Math.round((planUsage.tripsUsed / planUsage.tripsLimit) * 100))
    : planUsage?.isPremium
      ? 100
      : 0;

  const filteredCountries = search.trim()
    ? searchCountries(search.trim())
    : selectedContinent
      ? continentGroups[selectedContinent] || []
      : [];

  const showAll = !search.trim() && !selectedContinent;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-slate-50">
      {/* Onboarding modal for new users */}
      {showOnboarding && (
        <OnboardingModal
          onComplete={() => {
            setShowOnboarding(false);
            localStorage.setItem("snaptrip_onboarded", "true");
          }}
        />
      )}

      {/* Handoff restore banner */}
      {hasHandoff && !snapPreview && (
        <div className="bg-violet-600 text-white px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm">
            <Sparkles className="h-4 w-4 text-violet-200 flex-shrink-0" />
            <span>Your trip plan is waiting — finish generating it in Snap Mode</span>
          </div>
          <Link href="/snap-trip" className="shrink-0">
            <Button size="sm" className="bg-white text-blue-700 hover:bg-white/90 font-semibold text-[13px]">
              Continue <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* HERO — "Where to next?" with inline photo upload          */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(120,80,255,0.4),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(255,80,150,0.3),transparent_50%)]" />
        </div>
        <div className="relative mx-auto max-w-4xl px-4 py-10 text-center">
          <p className="mb-2 text-sm font-medium text-violet-300">
            {tripsCount === 0 ? `Welcome, ${user.name.split(" ")[0]}!` : `Welcome back, ${user.name.split(" ")[0]}`}
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Where to next?
          </h1>
          <p className="mt-2 text-base text-white/70 max-w-lg mx-auto">
            Upload a photo, plan by your preferences, or explore Himalayan treks
          </p>
          {/* Live social proof */}
          <div className="mt-4">
            <SocialProofBar variant="dark" />
          </div>

          {/* ─── Inline Snap Upload ─── */}
          <div className="mt-8 max-w-lg mx-auto">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleSnapFile(f); }}
            />

            {!snapPreview ? (
              <div
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleSnapDrop}
                className="group cursor-pointer rounded-2xl border-2 border-dashed border-white/30 bg-white/5 backdrop-blur-md p-8 transition-all hover:bg-white/10 hover:border-white/50 hover:scale-[1.02]"
              >
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-violet-500 shadow-lg group-hover:scale-110 transition-transform">
                  <Camera className="h-7 w-7 text-white" />
                </div>
                <p className="text-lg font-bold text-white">
                  Drop your travel photo here
                </p>
                <p className="mt-1 text-sm text-white/60">
                  or click to upload · JPG, PNG, WebP · Max 10MB
                </p>
                <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-white/70">
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  Works with TikTok, Instagram, Pinterest screenshots
                </div>
              </div>
            ) : (
              <Card className="overflow-hidden bg-white/10 backdrop-blur-md border-white/20 shadow-2xl">
                <div className="relative">
                  <img src={snapPreview} alt="Uploaded" className={`w-full h-52 object-cover transition-all duration-500 ${snapAnalyzing ? "scale-105 brightness-75" : ""}`} />
                  {snapAnalyzing && (
                    <div className="absolute inset-0 overflow-hidden">
                      <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent animate-[scanline_2.5s_ease-in-out_infinite] shadow-[0_0_15px_rgba(251,191,36,0.6)]" />
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <div className="flex items-center gap-2.5 bg-black/60 backdrop-blur-sm rounded-2xl px-5 py-3">
                          <span className="text-2xl animate-pulse">{DETECT_STEPS[detectStep].icon}</span>
                          <span className="font-medium text-white text-sm">{DETECT_STEPS[detectStep].text}</span>
                        </div>
                        <div className="flex gap-1.5 mt-3">
                          {DETECT_STEPS.map((_, i) => (
                            <div key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i <= detectStep ? "w-6 bg-amber-400" : "w-1.5 bg-white/30"}`} />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <CardContent className="p-4">
                  {snapAnalyzing && (
                    <p className="text-xs text-white/50 text-center animate-pulse">
                      {FUN_FACTS[funFact]}
                    </p>
                  )}
                  {snapResult && (
                    <div className="text-left space-y-3">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-5 w-5 text-amber-300" />
                        <span className="font-semibold text-white text-lg">
                          {snapResult.city}, {snapResult.country}
                        </span>
                      </div>
                      <p className="text-sm text-white/70 line-clamp-2">{snapResult.description}</p>
                      <Link href="/snap-trip">
                        <Button size="lg" className="w-full bg-blue-600 hover:bg-blue-700 h-11 text-[15px]">
                          <Sparkles className="mr-2 h-4 w-4" />
                          Generate Full Trip Plan
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  )}
                  {snapError && (
                    <div className="space-y-2">
                      <p className="text-sm text-red-300">{snapError}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-white/30 text-white"
                        onClick={() => { setSnapPreview(null); setSnapError(null); }}
                      >
                        Try another photo
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* SMART NEXT STEP + PLAN USAGE                              */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div className="mx-auto max-w-5xl px-4 -mt-8 relative z-20">
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="rounded-2xl border border-white/70 bg-white p-5 shadow-xl shadow-slate-200/70">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-[13px] font-semibold text-blue-700">
                  <PlaneTakeoff className="h-3.5 w-3.5" />
                  Recommended next step
                </div>
                <h2 className="text-2xl font-extrabold text-slate-950">
                  {hasHandoff
                    ? "Your photo trip is ready to finish"
                    : recentTrips[0]
                      ? `Keep shaping ${recentTrips[0].name}`
                      : `Start with a ${formatTravelerType(prefs?.travelerType)} trip${suggestedCountry ? ` to ${suggestedCountry.name}` : ""}`}
                </h2>
                <p className="mt-1 text-[15px] leading-relaxed text-slate-600">
                  {prefs?.defaultBudget
                    ? `Using your saved $${prefs.defaultBudget.toLocaleString()} budget${preferredInterest ? ` and ${preferredInterest.toLowerCase()} interest` : ""}.`
                    : "Set your preferences once and SnapTrip will prefill future planners for faster trip creation."}
                </p>
              </div>
              <Link href={smartActionHref} className="shrink-0">
                <Button size="lg" className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto">
                  {smartActionLabel}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/60">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Plan usage</p>
                <p className="text-[13px] text-slate-500">
                  {planUsage?.isPremium
                    ? "Pro unlocks unlimited planning"
                    : `${planUsage?.tripsUsed ?? 0}/${planUsage?.tripsLimit ?? 3} trips used this month`}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                <Crown className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${planUsage?.isPremium ? "bg-emerald-500" : "bg-blue-600"}`}
                style={{ width: `${tripUsagePercent}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-[13px]">
              <span className="font-medium text-slate-600">
                {planUsage?.tripCredits ? `${planUsage.tripCredits} credit${planUsage.tripCredits === 1 ? "" : "s"} available` : "Credits: 0"}
              </span>
              {!planUsage?.isPremium && (
                <Link href="/pricing" className="font-semibold text-blue-600 hover:text-blue-700">
                  Unlock Pro
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* THREE PRODUCT CARDS — overlapping hero                    */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div className="mx-auto max-w-4xl px-4 mt-5 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Plan Your Way */}
          <button
            onClick={() => document.getElementById("plan-section")?.scrollIntoView({ behavior: "smooth" })}
            className="text-left"
          >
            <div className="group relative overflow-hidden rounded-2xl bg-white p-5 shadow-md border border-slate-100 hover:shadow-xl hover:border-blue-200 hover:-translate-y-1 transition-all h-full">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-500 to-emerald-500" />
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-emerald-500 shadow-md">
                  <Compass className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Plan Your Way</h3>
                  <p className="text-[13px] text-blue-600 font-medium">Preferences → Trip</p>
                </div>
              </div>
              <p className="text-[15px] text-slate-600 leading-relaxed">
                Set your budget, dates, interests & travel style — AI picks the perfect destination and builds your plan.
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-blue-600 group-hover:gap-2.5 transition-all">
                Start planning <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </button>

          {/* Himalayan Treks */}
          <Link href="/trek">
            <div className="group relative overflow-hidden rounded-2xl bg-white p-5 shadow-md border border-slate-100 hover:shadow-xl hover:border-emerald-200 hover:-translate-y-1 transition-all h-full">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-md">
                  <Mountain className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Himalayan Treks</h3>
                  <p className="text-[13px] text-emerald-600 font-medium">15 routes · Free</p>
                </div>
              </div>
              <p className="text-[15px] text-slate-600 leading-relaxed">
                Everest, Annapurna, Manaslu & 12 more — with permit costs, altitude data, and detailed itineraries.
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-emerald-600 group-hover:gap-2.5 transition-all">
                Explore treks <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </Link>

          {/* Inspire Me */}
          <Link href="/inspire" className="block sm:col-span-2">
            <div className="group rounded-2xl bg-blue-600 p-5 text-white hover:bg-blue-700 hover:shadow-xl hover:-translate-y-1 transition-all">
              <Compass className="h-7 w-7 mb-2 text-white/90" />
              <h3 className="font-bold text-base">Not sure where to go?</h3>
              <p className="text-[15px] text-white/85 mt-1">Set your budget & dates — AI suggests 3 perfect destinations</p>
              <div className="mt-3 flex items-center gap-1 text-[13px] font-medium text-white/90 group-hover:gap-2 transition-all">
                Try Inspire Me <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </Link>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* RECENT TRIPS                                              */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {recentTrips.length > 0 ? (
        <div className="mx-auto max-w-4xl px-4 mt-8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-slate-700">Recent Trips</h3>
            <Link href="/trips" className="text-[13px] text-blue-600 hover:text-blue-700 font-medium flex items-center gap-0.5">
              View all <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recentTrips.map((trip) => (
              <Link key={trip.id} href={`/trips/${trip.id}`}>
                <div className="group flex items-center gap-3 rounded-xl bg-white border border-slate-100 p-3 hover:shadow-md hover:border-violet-200 transition-all">
                  <div className="relative h-12 w-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                    {trip.imageUrl ? (
                      <Image src={trip.imageUrl} alt={trip.name} fill className="object-cover" sizes="48px" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-violet-100 to-pink-100">
                        <MapPin className="h-5 w-5 text-violet-400" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[15px] font-semibold text-slate-900 truncate">{trip.name}</p>
                    <p className="text-[13px] text-slate-500">{trip.country} · {trip.daysAllocated}d · ~${trip.estimatedTotal.toLocaleString()}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-violet-500 transition-colors shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : tripsCount === 0 && (
        /* ── Empty state — animated upload zone for first-time users ── */
        <div className="mx-auto max-w-4xl px-4 mt-8">
          <div
            className="group relative overflow-hidden rounded-2xl border-2 border-dashed border-violet-300 bg-gradient-to-br from-violet-50/80 via-white to-pink-50/80 p-10 text-center cursor-pointer hover:border-violet-400 hover:shadow-lg transition-all duration-300"
            onClick={() => router.push("/snap-trip")}
          >
            {/* Animated background pulse */}
            <div className="absolute inset-0 bg-gradient-to-r from-violet-100/0 via-violet-100/40 to-violet-100/0 animate-[shimmer_3s_infinite] pointer-events-none" />

            {/* Upload icon with bounce */}
            <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 shadow-lg shadow-violet-200 group-hover:scale-105 transition-transform duration-300">
              <Camera className="h-9 w-9 text-white" />
              <div className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 shadow">
                <Sparkles className="h-3.5 w-3.5 text-white" />
              </div>
            </div>

            <h3 className="relative text-xl font-bold text-slate-900">
              Drop a photo to plan your first trip
            </h3>
            <p className="relative mt-2 text-[15px] text-slate-500 max-w-md mx-auto">
              Upload any travel photo — Instagram save, TikTok screenshot, or a shot from your camera roll.
              AI detects the destination and builds a full itinerary in seconds.
            </p>

            {/* Visual steps */}
            <div className="relative mt-6 flex items-center justify-center gap-3 text-[13px] text-slate-500">
              <span className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 shadow-sm">
                <Camera className="h-3.5 w-3.5 text-violet-500" /> Upload photo
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-pink-500" /> AI detects place
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 shadow-sm">
                <Compass className="h-3.5 w-3.5 text-emerald-500" /> Full trip plan
              </span>
            </div>

            <Button
              size="lg"
              className="relative mt-6 bg-blue-600 hover:bg-blue-700 shadow-md"
            >
              <Upload className="mr-2 h-4 w-4" />
              Try Snap Mode
            </Button>
            <p className="relative mt-3 text-[13px] text-slate-400">Free — no credit card required</p>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-4xl px-4 mt-8">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: BellRing,
              title: "This week's idea",
              text: suggestedCountry ? `${suggestedCountry.name} is a strong match for your saved style.` : "Try a weekend escape matched to your budget.",
              href: suggestedCountry ? `/plan/${suggestedCountry.code.toLowerCase()}` : "/inspire",
            },
            {
              icon: BookmarkCheck,
              title: "Save rate booster",
              text: "Save your best plan to unlock reminders, sharing, and return shortcuts.",
              href: recentTrips[0] ? `/trips/${recentTrips[0].id}` : "/trips",
            },
            {
              icon: Sparkles,
              title: "Premium move",
              text: "Regenerate, compare, export, and customize unlimited trips with Pro.",
              href: "/pricing",
            },
          ].map(({ icon: Icon, title, text, href }) => (
            <Link key={title} href={href}>
              <div className="h-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-blue-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-950">{title}</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-slate-500">{text}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* WHY SNAPTRIP — Value props for retention & conversion     */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div className="mx-auto max-w-4xl px-4 mt-10">
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 sm:p-8">
            <div className="text-center mb-8">
              <h2 className="text-xl font-bold text-slate-900">Why travelers stay with SnapTrip</h2>
              <p className="text-sm text-slate-500 mt-1">Every trip you plan gets smarter, faster, and more personalized</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
              {[
                {
                  icon: Zap,
                  color: "text-amber-600",
                  bg: "bg-amber-50",
                  stat: "60s",
                  label: "Avg. plan time",
                  desc: "Full itinerary in under a minute",
                },
                {
                  icon: Globe,
                  color: "text-blue-600",
                  bg: "bg-blue-50",
                  stat: "77+",
                  label: "Countries covered",
                  desc: "AI plans trips worldwide",
                },
                {
                  icon: Shield,
                  color: "text-emerald-600",
                  bg: "bg-emerald-50",
                  stat: "2x",
                  label: "AI detection",
                  desc: "Enhanced photo recognition",
                },
                {
                  icon: Clock,
                  color: "text-violet-600",
                  bg: "bg-violet-50",
                  stat: "13h",
                  label: "Saved per trip",
                  desc: "vs. manual planning",
                },
              ].map(({ icon: Icon, color, bg, stat, label, desc }) => (
                <div key={label} className="text-center">
                  <div className={`mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl ${bg}`}>
                    <Icon className={`h-5 w-5 ${color}`} />
                  </div>
                  <p className="text-2xl font-bold text-slate-900">{stat}</p>
                  <p className="text-[13px] font-semibold text-slate-700 mt-0.5">{label}</p>
                  <p className="text-[13px] text-slate-500 mt-0.5">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* HOW SNAPTRIP WORKS — 3-step visual                        */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div className="mx-auto max-w-4xl px-4 mt-10">
        <div className="text-center mb-8">
          <h2 className="text-xl font-bold text-slate-900">How SnapTrip Works</h2>
          <p className="text-sm text-slate-500 mt-1">Three ways to your perfect trip — all under 60 seconds</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[
            {
              step: "01",
              icon: Camera,
              gradient: "from-pink-500 to-violet-500",
              title: "Snap a Photo",
              desc: "Upload any travel photo, screenshot, or social media post — AI detects the location instantly.",
              accent: "text-pink-600",
              bg: "bg-pink-50",
            },
            {
              step: "02",
              icon: SlidersHorizontal,
              gradient: "from-blue-500 to-emerald-500",
              title: "Set Preferences",
              desc: "Pick your country, budget, dates, and travel style — or let AI surprise you with the best match.",
              accent: "text-blue-600",
              bg: "bg-blue-50",
            },
            {
              step: "03",
              icon: Sparkles,
              gradient: "from-amber-500 to-orange-500",
              title: "Get Your Plan",
              desc: "Receive a day-by-day itinerary with costs, maps, local tips, and hidden gems — ready to go.",
              accent: "text-amber-600",
              bg: "bg-amber-50",
            },
          ].map(({ step, icon: Icon, gradient, title, desc, accent, bg }) => (
            <div key={step} className="relative group">
              <div className="rounded-2xl bg-white border border-slate-100 p-6 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all h-full">
                <div className="flex items-center gap-3 mb-4">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} shadow-md`}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <span className={`text-[13px] font-bold ${accent} ${bg} px-2 py-0.5 rounded-full`}>Step {step}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">{title}</h3>
                <p className="text-[15px] text-slate-600 leading-relaxed">{desc}</p>
              </div>
              {/* Connector arrow (hidden on mobile / last item) */}
              {step !== "03" && (
                <div className="hidden sm:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10">
                  <div className="h-6 w-6 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center">
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* FIRST-TRIP NUDGE — shown only to new free users           */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {/* Social proof ticker */}
      <div className="mx-auto max-w-4xl px-4 mt-4">
        <div className="rounded-xl bg-white border border-slate-100 shadow-sm py-2.5 px-4">
          <SocialProofTicker variant="light" />
        </div>
      </div>

      {!isPremium && tripsCount === 0 && (
        <div className="mx-auto max-w-4xl px-4 mt-6">
          <div className="relative overflow-hidden rounded-2xl bg-blue-600 p-6 text-center text-white shadow-lg">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(255,255,255,0.15),transparent_60%)]" />
            <div className="relative">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur px-3 py-1 text-[13px] font-bold mb-3">
                <Zap className="h-3.5 w-3.5" />
                Limited time offer
              </div>
              <h3 className="text-xl font-extrabold">Your first AI trip — just $2.99</h3>
              <p className="text-[15px] text-white/85 mt-1.5 max-w-md mx-auto">
                That&apos;s 40% off. Get a complete day-by-day itinerary with budget, hotels, and restaurants. Or try your first trip free!
              </p>
              <div className="mt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link href="/pricing?offer=first_trip">
                  <Button size="lg" className="bg-white text-blue-700 hover:bg-white/90 font-bold shadow-md">
                    <Sparkles className="mr-2 h-4 w-4" />
                    Get First Trip — $2.99
                  </Button>
                </Link>
                <Link href="/snap-trip">
                  <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10">
                    Or try free first
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* FREE vs PRO COMPARISON — conversion strip                 */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {!isPremium && tripsCount !== null && tripsCount > 0 && (
        <div className="mx-auto max-w-4xl px-4 mt-10">
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 sm:p-8">
              <div className="text-center mb-6">
                <h2 className="text-xl font-bold text-slate-900">Free vs Pro</h2>
                <p className="text-[15px] text-slate-500 mt-1">See what you unlock with a Pro subscription</p>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:gap-6">
                {/* Free column */}
                <div className="rounded-xl border border-slate-200 p-4 sm:p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100">
                      <Globe className="h-4 w-4 text-slate-600" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Free</p>
                      <p className="text-[13px] text-slate-500">Current plan</p>
                    </div>
                  </div>
                  <ul className="space-y-2.5">
                    {[
                      "1 trip per month",
                      "Basic AI detection",
                      "77+ countries",
                      "Day-by-day itinerary",
                      "Cost estimates",
                    ].map((f) => (
                      <li key={f} className="flex items-start gap-2 text-[15px] text-slate-600">
                        <Check className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Pro column */}
                <div className="rounded-xl border-2 border-violet-300 bg-gradient-to-b from-violet-50/80 to-white p-4 sm:p-5 relative">
                  <div className="absolute -top-3 right-4">
                    <Badge className="bg-blue-600 text-white text-[11px] font-bold px-2.5">
                      RECOMMENDED
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 mb-4">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-pink-500">
                      <Crown className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Pro</p>
                      <p className="text-[13px] text-blue-600 font-medium">From $7/mo</p>
                    </div>
                  </div>
                  <ul className="space-y-2.5">
                    {[
                      "Unlimited trips",
                      "Enhanced AI detection",
                      "Customize & edit plans",
                      "Priority generation",
                      "Exclusive destinations",
                    ].map((f) => (
                      <li key={f} className="flex items-start gap-2 text-[15px] text-slate-700 font-medium">
                        <Check className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="/pricing" className="block mt-5">
                    <Button className="w-full bg-blue-600 hover:bg-blue-700 text-[15px] font-bold">
                      Upgrade to Pro <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* PLAN YOUR WAY — Country selection                         */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div id="plan-section" className="mx-auto max-w-5xl px-4 py-10 mt-2">
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-1.5 text-sm text-blue-700 font-medium mb-3">
            <Compass className="h-3.5 w-3.5" />
            Plan Your Way
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Pick a destination, customize every detail</h2>
          <p className="text-sm text-slate-500 mt-1">Choose a country and tell us your preferences — AI handles the rest</p>
        </div>

        {/* Search */}
        <div className="relative mb-6 max-w-2xl mx-auto">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedContinent(null);
            }}
            placeholder="Search countries... (e.g. Japan, France, Thailand)"
            className="h-14 rounded-2xl border-slate-200 bg-white pl-12 text-base shadow-sm placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Continent Filters */}
        <div className="mb-8 flex flex-wrap justify-center gap-2">
          <Button
            variant={selectedContinent === null && !search ? "default" : "outline"}
            size="sm"
            className="rounded-full"
            onClick={() => { setSelectedContinent(null); setSearch(""); }}
          >
            <Globe className="mr-1.5 h-3.5 w-3.5" />
            Popular
          </Button>
          {continents.map((continent) => (
            <Button
              key={continent}
              variant={selectedContinent === continent ? "default" : "outline"}
              size="sm"
              className="rounded-full"
              onClick={() => { setSelectedContinent(continent); setSearch(""); }}
            >
              {continent}
            </Button>
          ))}
        </div>

        {/* Search Results */}
        {search.trim() && (
          <div className="mb-8">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Search Results ({filteredCountries.length})
            </h2>
            {filteredCountries.length === 0 ? (
              <Card className="rounded-2xl">
                <CardContent className="p-8 text-center text-slate-500">
                  No countries found for &quot;{search}&quot;
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {filteredCountries.map((country) => (
                  <CountryCard key={country.code} country={country} onSelect={handleCountrySelect} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Continent Results */}
        {selectedContinent && !search.trim() && (
          <div className="mb-8">
            <h2 className="mb-4 text-lg font-bold text-slate-900">{selectedContinent}</h2>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredCountries.map((country) => (
                <CountryCard key={country.code} country={country} onSelect={handleCountrySelect} />
              ))}
            </div>
          </div>
        )}

        {/* Popular Destinations — 4 + explore card */}
        {showAll && (
          <div className="mb-6">
            <div className="mb-5 flex items-center justify-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <h2 className="text-xl font-bold text-slate-900">Popular Destinations</h2>
            </div>
            <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {popularCountries.slice(0, 4).map((country) => (
                <PopularCountryCard key={country.code} country={country} onSelect={handleCountrySelect} />
              ))}
              {/* "+77 more" explore card */}
              <button
                onClick={() => {
                  setSelectedContinent(null);
                  setSearch("");
                  document.getElementById("plan-section")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="group relative overflow-hidden rounded-2xl aspect-[4/3] text-left shadow-sm hover:shadow-xl transition-all duration-300 col-span-2 sm:col-span-1 bg-gradient-to-br from-violet-600 via-purple-600 to-pink-600"
              >
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.15),transparent_70%)]" />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm border border-white/30 group-hover:scale-110 transition-transform">
                    <Globe className="h-7 w-7 text-white" />
                  </div>
                  <p className="text-2xl font-extrabold text-white">+77</p>
                  <p className="text-sm font-medium text-white/80">more countries</p>
                  <div className="flex items-center gap-1 text-xs font-medium text-white/70 group-hover:text-white transition-colors">
                    Explore all <ArrowRight className="h-3 w-3" />
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* REFERRAL CARD                                             */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {referral && (
        <div className="mx-auto max-w-4xl px-4 pb-10">
          <Card className="overflow-hidden border-0 bg-gradient-to-br from-violet-50 to-pink-50">
            <CardContent className="p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500">
                  <Gift className="h-7 w-7 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-bold text-slate-900">
                    Invite friends — earn free trip credits
                  </h3>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Both you and your friend get 1 free trip credit when they sign up.
                    {referral.referralCount > 0 && (
                      <span className="font-medium text-violet-600"> You&apos;ve referred {referral.referralCount} {referral.referralCount === 1 ? "person" : "people"}.</span>
                    )}
                    {referral.tripCredits > 0 && (
                      <span className="font-medium text-emerald-600"> You have {referral.tripCredits} trip {referral.tripCredits === 1 ? "credit" : "credits"}.</span>
                    )}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <code className="flex-1 min-w-0 truncate rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm font-mono text-slate-700">
                      {referral.referralUrl}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleCopyReferral}
                      className="shrink-0"
                    >
                      {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                      {copied ? "Copied!" : "Copy"}
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// ─── Popular Country Card (with photo) ──────────────────────

function PopularCountryCard({
  country,
  onSelect,
}: {
  country: Country;
  onSelect: (country: Country) => void;
}) {
  return (
    <button
      onClick={() => onSelect(country)}
      className="group relative overflow-hidden rounded-2xl aspect-[4/3] text-left shadow-sm hover:shadow-xl transition-all duration-300"
    >
      {country.imageUrl ? (
        <Image
          src={country.imageUrl}
          alt={country.name}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-110"
          sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xl font-bold text-white drop-shadow-lg">
              {country.emoji} {country.name}
            </p>
            <div className="mt-1 flex items-center gap-1 text-white/80">
              <MapPin className="h-3.5 w-3.5" />
              <span className="text-sm">{country.continent}</span>
            </div>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
            <ArrowRight className="h-4 w-4 text-white" />
          </div>
        </div>
      </div>
    </button>
  );
}

// ─── Country Card (text-based for non-popular) ──────────────

function CountryCard({
  country,
  onSelect,
}: {
  country: Country;
  onSelect: (country: Country) => void;
}) {
  return (
    <button
      onClick={() => onSelect(country)}
      className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-blue-300 hover:shadow-md"
    >
      <span className="text-3xl">{country.emoji}</span>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors truncate">
          {country.name}
        </p>
        <div className="flex items-center gap-1 text-[13px] text-slate-500">
          <MapPin className="h-3 w-3" />
          {country.continent}
        </div>
      </div>
      {country.popular && (
        <Badge variant="secondary" className="shrink-0 text-[11px] bg-amber-100 text-amber-700">
          Popular
        </Badge>
      )}
    </button>
  );
}
