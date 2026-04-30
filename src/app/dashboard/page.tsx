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
  Upload, Gift, Copy, Check,
  Zap, Shield, Clock, Crown, SlidersHorizontal, BellRing,
  PlaneTakeoff, CalendarDays, Route, Archive, ClipboardCheck,
  TrendingDown, Umbrella, Users, BarChart3, Lock, Bell,
  Brain, Inbox, WalletCards, Settings2, Share2,
} from "lucide-react";
import Link from "next/link";
import { resizeImage, readAsDataUrl } from "@/lib/snap/image-utils";
import OnboardingModal from "@/components/onboarding-modal";
import { SocialProofTicker } from "@/components/social-proof-bar";

// ─── Detection steps & fun facts ────────────────────────────
const DETECT_STEPS = [
  { icon: "📍", text: "Detecting location from your photo..." },
  { icon: "🏛️", text: "Identifying landmarks & architecture..." },
  { icon: "💸", text: "Checking realistic cost and hidden fees..." },
  { icon: "🌦️", text: "Testing season, weather, and crowd risk..." },
  { icon: "✨", text: "Preparing your trip confidence check..." },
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
    preferredPace?: string | null;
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
    daysAllocated: number; estimatedTotal: number; season?: string; travelerType?: string;
    departureCity?: string; savedAt?: string; inputBudget?: number; shareId?: string | null;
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
              season: (d.input as { season?: string } | null)?.season,
              travelerType: (d.input as { travelerType?: string } | null)?.travelerType,
              departureCity: (d.input as { departureCity?: string } | null)?.departureCity,
              inputBudget: (d.input as { budget?: number } | null)?.budget,
              savedAt: d.savedAt as string | undefined,
              shareId: d.shareId as string | null | undefined,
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
  const firstName = user.name.split(" ")[0];
  const bestTripName = recentTrips[0]?.name ?? suggestedCountry?.name ?? "a trip that fits your style";
  const defaultBudget = prefs?.defaultBudget ?? 3000;
  const departureCity = recentTrips[0]?.departureCity || "your city";
  const sharedTripsCount = recentTrips.filter((trip) => !!trip.shareId).length;
  const overBudgetTrip = recentTrips.find((trip) => trip.inputBudget && trip.estimatedTotal > trip.inputBudget * 1.1);
  const recentCountryHref = recentTrips[0]?.country
    ? `/plan/${encodeURIComponent(recentTrips[0].country.toLowerCase())}`
    : suggestedCountry
      ? `/plan/${suggestedCountry.code.toLowerCase()}`
      : "/inspire";
  const isNepalRelevant =
    prefs?.interests?.some((interest) => /adventure|trek|hike|nature/i.test(interest)) ||
    recentTrips.some((trip) => /nepal/i.test(`${trip.name} ${trip.country}`));
  const aiMemory = [
    { label: "Budget memory", value: `$${defaultBudget.toLocaleString()}` },
    { label: "Traveler type", value: formatTravelerType(prefs?.travelerType) },
    { label: "Preferred pace", value: prefs?.preferredPace ? formatTravelerType(prefs.preferredPace) : "Add pace" },
    { label: "Departure city", value: departureCity === "your city" ? "Add home city" : departureCity },
  ];
  const smartIdeas = [
    {
      icon: TrendingDown,
      title: recentTrips[0] ? `Recreate ${recentTrips[0].name} cheaper` : `Weekend trips from ${departureCity}`,
      text: recentTrips[0]
        ? `Try a leaner version near $${Math.max(700, Math.round(recentTrips[0].estimatedTotal * 0.82)).toLocaleString()} with the same travel style.`
        : `Find short escapes around $${Math.min(defaultBudget, 900).toLocaleString()} based on your saved preferences.`,
      href: recentTrips[0] ? "/pricing?checkout=pro_monthly&feature=make_cheaper" : "/inspire",
      cta: recentTrips[0] ? "Make this trip cheaper" : "Find weekend ideas",
      locked: !!recentTrips[0] && !planUsage?.isPremium,
    },
    {
      icon: Umbrella,
      title: suggestedCountry?.name === "Nepal" ? "Nepal trekking season is approaching" : `${suggestedCountry?.name ?? "Japan"} is a strong seasonal match`,
      text: `Based on your ${formatTravelerType(prefs?.travelerType).toLowerCase()} style${preferredInterest ? ` and ${preferredInterest.toLowerCase()} interest` : ""}.`,
      href: suggestedCountry ? `/plan/${suggestedCountry.code.toLowerCase()}` : "/inspire",
      cta: "Plan this idea",
      locked: false,
    },
    {
      icon: BarChart3,
      title: recentTrips.length > 1 ? "Compare these trips side by side" : "Your budget now fits more places",
      text: recentTrips.length > 1
        ? "Compare cost, fit, pace, and travel ease before you commit."
        : `Explore destinations that fit around $${defaultBudget.toLocaleString()} with your saved travel memory.`,
      href: recentTrips.length > 1 ? "/pricing?checkout=pro_monthly&feature=compare" : "#plan-section",
      cta: recentTrips.length > 1 ? "Compare side by side" : "Explore matches",
      locked: recentTrips.length > 1 && !planUsage?.isPremium,
    },
  ];
  const activityAlerts = [
    {
      icon: Bell,
      title: recentTrips[0] ? "Smart alerts are ready to configure" : "No active alerts yet",
      text: "Enable trip reminders, season alerts, and saved-trip updates.",
      href: "/notifications",
    },
    {
      icon: ClipboardCheck,
      title: recentTrips[0] ? `${recentTrips[0].name} checklist is waiting` : "Trip readiness starts after your first save",
      text: recentTrips[0] ? "Flights, stay, visa, packing, and booking reminders are ready to track." : "Generate one trip to unlock budget insights and readiness steps.",
      href: recentTrips[0] ? `/trips/${recentTrips[0].id}` : "/snap-trip",
    },
    {
      icon: Users,
      title: "Shared planning",
      text: recentTrips[0] ? "Invite a travel partner to review your itinerary." : "No shared trips yet.",
      href: "/shared",
    },
  ];
  const inboxItems = [
    {
      icon: ClipboardCheck,
      title: recentTrips[0] ? `${recentTrips[0].name} readiness checklist` : "Generate one trip to unlock readiness",
      text: recentTrips[0] ? "Flights, stays, visa, packing, and booking steps are waiting." : "Your first saved itinerary creates a planning checklist.",
      href: recentTrips[0] ? `/trips/${recentTrips[0].id}` : "/snap-trip",
      tone: "blue",
    },
    {
      icon: WalletCards,
      title: overBudgetTrip ? `${overBudgetTrip.name} is over budget` : "Budget insights need one saved trip",
      text: overBudgetTrip
        ? `Estimated total is about $${overBudgetTrip.estimatedTotal.toLocaleString()} against your $${overBudgetTrip.inputBudget?.toLocaleString()} target.`
        : "Save a trip to see cost/day, cheapest options, and Pro budget comparisons.",
      href: "/budget",
      tone: "amber",
    },
    {
      icon: Share2,
      title: sharedTripsCount ? `${sharedTripsCount} shared trip ${sharedTripsCount === 1 ? "space" : "spaces"}` : "Invite a travel partner",
      text: sharedTripsCount ? "Review collaborator-ready itineraries in one persistent place." : "Shared trips get their own area once you create or receive one.",
      href: "/shared",
      tone: "emerald",
    },
  ];
  const powerFeatures = [
    {
      icon: Clock,
      title: "Continue where you left off",
      text: hasHandoff ? "Finish the photo-to-trip handoff waiting in Snap Mode." : recentTrips[0] ? `Resume ${recentTrips[0].name} from your latest save.` : "Start with a guided first trip.",
      href: smartActionHref,
      label: "Resume",
      status: "Active",
    },
    {
      icon: TrendingDown,
      title: "Recreate this trip cheaper",
      text: recentTrips[0] ? `Try a version near $${Math.max(700, Math.round(recentTrips[0].estimatedTotal * 0.82)).toLocaleString()}.` : "Save a trip to unlock cheaper recreations.",
      href: recentTrips[0] ? `/pricing?checkout=pro_monthly&feature=make_cheaper&trip=${recentTrips[0].id}` : "/budget",
      label: "Make cheaper",
      status: planUsage?.isPremium ? "Ready" : "Pro",
    },
    {
      icon: Compass,
      title: "Similar trips",
      text: recentTrips[0] ? `Find trips with the same pace and vibe as ${recentTrips[0].name}.` : "Generate a trip to unlock lookalike ideas.",
      href: recentCountryHref,
      label: "Find similar",
      status: "Smart",
    },
    {
      icon: Globe,
      title: "Weekend trips from my city",
      text: `Short escapes from ${departureCity} around $${Math.min(defaultBudget, 900).toLocaleString()}.`,
      href: `/inspire?from=${encodeURIComponent(departureCity)}&type=weekend`,
      label: "Weekend ideas",
      status: "Weekly",
    },
    {
      icon: Brain,
      title: "AI remembers my style",
      text: `${formatTravelerType(prefs?.travelerType)} mode, ${prefs?.preferredPace || "balanced"} pace, and saved interests feed recommendations.`,
      href: "/account#travel-preferences",
      label: "Edit memory",
      status: prefs ? "On" : "Setup",
    },
    {
      icon: Archive,
      title: "Bucket list planner",
      text: "Turn dream destinations into a planning queue with fit, timing, and next actions.",
      href: "/bucket-list",
      label: "Open board",
      status: "New",
    },
    {
      icon: Umbrella,
      title: "Upcoming season alerts",
      text: isNepalRelevant ? "Nepal trekking season and weather windows are ready to track." : "Track seasonal windows for destinations you care about.",
      href: "/notifications?type=season",
      label: "View alerts",
      status: "Alert",
    },
    {
      icon: Users,
      title: "Couples/family/solo mode memory",
      text: "Planner fields prefill around your preferred traveler mode.",
      href: "/account#travel-preferences",
      label: "Set mode",
      status: "Memory",
    },
    {
      icon: MapPin,
      title: "Nepal trekking mode",
      text: "Shortcut to altitude-aware treks, permits, seasons, and local guide matching.",
      href: "/nepal",
      label: "Open Nepal",
      status: isNepalRelevant ? "Recommended" : "Specialist",
    },
    {
      icon: ClipboardCheck,
      title: "Trip readiness checklist",
      text: recentTrips[0] ? "Flights, stay, visa, packing, and bookings are tracked on your latest trip." : "Save a trip to create a readiness checklist.",
      href: recentTrips[0] ? `/trips/${recentTrips[0].id}` : "/snap-trip",
      label: "Check status",
      status: "Utility",
    },
    {
      icon: Share2,
      title: "Shared planning workspace",
      text: "Keep collaborator-ready trip links and shared planning spaces together.",
      href: "/shared",
      label: "Open shared",
      status: sharedTripsCount ? `${sharedTripsCount} shared` : "Ready",
    },
    {
      icon: WalletCards,
      title: "Smart budget comparison",
      text: overBudgetTrip ? `${overBudgetTrip.name} is the first trip to compare and optimize.` : "Compare total cost, daily pace, and target budget fit.",
      href: "/budget",
      label: "Compare budget",
      status: overBudgetTrip ? "Action" : "Insight",
    },
  ];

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

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
          <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[13px] font-semibold text-blue-700">
                <PlaneTakeoff className="h-3.5 w-3.5" />
                Trip command center
              </div>
              <h1 className="max-w-3xl text-3xl font-black leading-tight tracking-[-0.025em] text-slate-950 sm:text-4xl lg:text-5xl">
                Welcome back, {firstName}. Move {bestTripName} from idea to confident plan.
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
                Continue the last plan, make it cheaper or easier, check readiness, or find a fresh idea that fits your budget and style.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link href={smartActionHref}>
                  <Button size="lg" className="h-12 w-full bg-blue-600 px-6 text-base font-bold hover:bg-blue-700 sm:w-auto">
                    {smartActionLabel}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <button
                  onClick={() => document.getElementById("plan-section")?.scrollIntoView({ behavior: "smooth" })}
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-slate-200 bg-white px-6 text-base font-semibold text-slate-700 transition hover:border-blue-200 hover:text-blue-700"
                >
                  Plan by country
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">Current plan</p>
                  <p className="mt-1 text-[14px] text-slate-500">
                    {planUsage?.isPremium ? "Pro confidence tools active" : `${planUsage?.tripsUsed ?? 0}/${planUsage?.tripsLimit ?? 1} realistic trip used this month`}
                  </p>
                </div>
                <Badge className={planUsage?.isPremium ? "bg-emerald-600" : "bg-slate-900"}>
                  {planUsage?.isPremium ? "Pro" : "Free"}
                </Badge>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${planUsage?.isPremium ? "bg-emerald-500" : "bg-blue-600"}`}
                  style={{ width: `${tripUsagePercent}%` }}
                />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white p-3">
                  <p className="text-xl font-bold tabular-nums text-slate-950">{planUsage?.tripCredits ?? 0}</p>
                  <p className="text-[13px] font-semibold text-slate-500 uppercase tracking-wide">Credits</p>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <p className="text-xl font-bold tabular-nums text-slate-950">{tripsCount ?? 0}</p>
                  <p className="text-[13px] font-semibold text-slate-500 uppercase tracking-wide">Plans</p>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <p className="text-xl font-bold tabular-nums text-slate-950">{recentTrips.length}</p>
                  <p className="text-[13px] font-semibold text-slate-500 uppercase tracking-wide">Active</p>
                </div>
              </div>
              {!planUsage?.isPremium && (
                <Link href="/pricing?checkout=pro_monthly&feature=dashboard_memory" className="mt-4 block">
                  <Button variant="outline" className="w-full bg-white">
                    <Lock className="mr-2 h-4 w-4" />
                    Unlock trip confidence tools
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-blue-700">Continue</p>
                <h2 className="mt-1 text-2xl font-black text-slate-950 tracking-[-0.02em]">
                  {hasHandoff ? "Finish your Snap Trip" : recentTrips[0] ? `Reality-check ${recentTrips[0].name}` : "Start your first realistic plan"}
                </h2>
              </div>
              <Clock className="h-5 w-5 text-slate-400" />
            </div>
            {recentTrips[0] ? (
              <Link href={`/trips/${recentTrips[0].id}`}>
                <div className="group flex gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-3 transition hover:border-blue-200 hover:bg-white hover:shadow-md">
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-200">
                    {recentTrips[0].imageUrl ? (
                      <Image src={recentTrips[0].imageUrl} alt={recentTrips[0].name} fill className="object-cover transition duration-300 group-hover:scale-105" sizes="96px" />
                    ) : (
                      <div className="flex h-full items-center justify-center"><MapPin className="h-7 w-7 text-slate-400" /></div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold text-slate-950">{recentTrips[0].name}</h3>
                    <p className="mt-1 text-[15px] text-slate-600">
                      {recentTrips[0].country} · {recentTrips[0].daysAllocated} days · ~${recentTrips[0].estimatedTotal.toLocaleString()}
                    </p>
                    <p className="mt-2 text-[14px] text-slate-500">
                      Next step: review confidence, checklist, notes, sharing, and smarter budget moves.
                    </p>
                  </div>
                  <ArrowRight className="mt-2 h-5 w-5 text-slate-300 transition group-hover:text-blue-600" />
                </div>
              </Link>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { icon: Camera, title: "Snap from photo", href: "/snap-trip" },
                  { icon: Globe, title: "Plan by country", href: "#plan-section" },
                  { icon: Compass, title: "Surprise me", href: "/inspire" },
                ].map(({ icon: Icon, title, href }) => (
                  <Link key={title} href={href}>
                    <div className="rounded-xl border border-slate-200 p-4 text-center transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-sm">
                      <Icon className="mx-auto mb-2 h-5 w-5 text-blue-600" />
                      <p className="font-bold text-slate-900">{title}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-emerald-700">Improve</p>
                <h2 className="mt-1 text-2xl font-black text-slate-950 tracking-[-0.02em]">Cheaper, easier, or better timed</h2>
              </div>
              <BellRing className="h-5 w-5 text-slate-400" />
            </div>
            <div className="space-y-3">
              {smartIdeas.map(({ icon: Icon, title, text, href, cta, locked }) => (
                <Link key={title} href={href}>
                  <div className="group flex items-start gap-3 rounded-xl border border-slate-100 p-3 transition hover:border-blue-200 hover:bg-blue-50/40">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-blue-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-950">{title}</h3>
                        {locked && <Lock className="h-3.5 w-3.5 text-violet-500" />}
                      </div>
                      <p className="mt-1 text-[14px] leading-relaxed text-slate-500">{text}</p>
                      <p className="mt-2 text-[13px] font-bold text-blue-700">{cta}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 pb-6 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-violet-700">AI memory</p>
              <h2 className="mt-1 text-2xl font-black text-slate-950 tracking-[-0.02em]">What SnapTrip remembers</h2>
            </div>
            <Brain className="h-5 w-5 text-violet-600" />
          </div>
          <p className="text-[15px] leading-relaxed text-slate-600">
            Recommendations are based on your saved preferences, recent trips, budget range, and travel style.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {aiMemory.map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[13px] font-bold uppercase tracking-wide text-slate-500">{item.label}</p>
                <p className="mt-1 truncate text-base font-extrabold text-slate-950">{item.value}</p>
              </div>
            ))}
          </div>
          <Link href="/account#travel-preferences" className="mt-4 inline-flex items-center text-sm font-bold text-blue-700 hover:text-blue-800">
            <Settings2 className="mr-2 h-4 w-4" />
            Edit travel memory
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-blue-700">Dashboard inbox</p>
              <h2 className="mt-1 text-2xl font-black text-slate-950 tracking-[-0.02em]">Alerts worth checking</h2>
            </div>
            <Link href="/notifications" className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-sm font-bold text-slate-700 transition hover:border-blue-200 hover:text-blue-700">
              <Inbox className="mr-2 h-4 w-4" />
              View all
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {inboxItems.map(({ icon: Icon, title, text, href, tone }) => (
              <Link key={title} href={href}>
                <div className="h-full rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white hover:shadow-sm">
                  <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${
                    tone === "amber" ? "bg-amber-100 text-amber-700" : tone === "emerald" ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"
                  }`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="font-extrabold text-slate-950">{title}</p>
                  <p className="mt-2 text-[14px] leading-relaxed text-slate-500">{text}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Power features</p>
              <h2 className="mt-1 text-2xl font-black text-slate-950 tracking-[-0.02em]">Your travel planning brain</h2>
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
                Fast paths for the repeat actions that make SnapTrip feel smarter every time you return.
              </p>
            </div>
            <Link href="/notifications" className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:border-blue-200 hover:text-blue-700">
              Configure alerts
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {powerFeatures.map(({ icon: Icon, title, text, href, label, status }) => (
              <Link key={title} href={href}>
                <article className="group flex h-full flex-col rounded-xl border border-slate-200 bg-slate-50 p-4 transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-white hover:shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 ring-1 ring-slate-200 transition group-hover:ring-blue-200">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-500 ring-1 ring-slate-200">
                      {status}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-extrabold text-slate-950">{title}</h3>
                  <p className="mt-2 flex-1 text-[14px] leading-relaxed text-slate-600">{text}</p>
                  <p className="mt-3 inline-flex items-center text-sm font-bold text-blue-700">
                    {label}
                    <ArrowRight className="ml-1.5 h-4 w-4 transition group-hover:translate-x-0.5" />
                  </p>
                </article>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 pb-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Trips in motion</p>
              <h2 className="mt-1 text-2xl font-black text-slate-950 tracking-[-0.02em]">What should happen next?</h2>
            </div>
            <Link href="/trips" className="text-sm font-bold text-blue-700 hover:text-blue-800">
              Manage trips
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Continue", count: recentTrips.length, icon: Route, desc: recentTrips[0] ? `Open ${recentTrips[0].name} and review confidence.` : "Start with a photo, link, or destination idea.", href: recentTrips[0] ? `/trips/${recentTrips[0].id}` : "/snap-trip" },
              { label: "Improve", count: overBudgetTrip ? 1 : recentTrips.length, icon: TrendingDown, desc: overBudgetTrip ? "One saved trip needs a cheaper version." : "Make a saved plan cheaper, easier, or better timed.", href: recentTrips[0] ? `/trips/${recentTrips[0].id}#compare` : "/inspire" },
              { label: "Check readiness", count: recentTrips.length, icon: ClipboardCheck, desc: "Flights, stay, visa, packing, bookings, and sharing.", href: recentTrips[0] ? `/trips/${recentTrips[0].id}` : "/snap-trip" },
            ].map(({ label, count, icon: Icon, desc, href }) => (
              <Link key={label} href={href}>
              <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <Icon className="mb-3 h-5 w-5 text-slate-500" />
                <p className="text-2xl font-extrabold text-slate-950">{count as number}</p>
                <p className="mt-1 font-bold text-slate-800">{label}</p>
                <p className="mt-1 text-[13px] text-slate-500">{desc}</p>
              </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-violet-200 bg-violet-50 p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-violet-700">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-950">Unlock the confidence layer</h2>
              <p className="mt-1 text-[15px] leading-relaxed text-slate-600">
                Compare options, make a trip cheaper or easier, export the plan, and turn readiness into a checklist.
              </p>
              <Link href="/pricing?checkout=pro_monthly&feature=premium_dashboard">
                <Button className="mt-4 bg-violet-700 hover:bg-violet-800">
                  Compare and improve trip
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 pb-8 lg:grid-cols-[360px_1fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-extrabold text-slate-950">Readiness and alerts</h2>
          <div className="mt-4 space-y-3">
            {activityAlerts.map(({ icon: Icon, title, text, href }) => (
              <Link key={title} href={href}>
                <div className="flex gap-3 rounded-xl border border-slate-100 p-3 transition hover:border-blue-200 hover:bg-slate-50">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                  <div>
                    <p className="font-bold text-slate-900">{title}</p>
                    <p className="mt-1 text-[14px] leading-relaxed text-slate-500">{text}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Snap mode</p>
              <h2 className="mt-1 text-2xl font-black text-slate-950 tracking-[-0.02em]">Photo-to-confidence check</h2>
              <p className="mt-1 text-[15px] leading-relaxed text-slate-600">
                Use Snap Mode when the idea starts from Instagram, TikTok, Pinterest, or your camera roll. SnapTrip checks whether the trip works before you overplan.
              </p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleSnapFile(f); }}
            />
          </div>

          {!snapPreview ? (
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleSnapDrop}
              className="mt-5 cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-7 text-center transition hover:border-blue-300 hover:bg-blue-50/40"
            >
              <Upload className="mx-auto mb-3 h-8 w-8 text-blue-700" />
              <p className="text-lg font-extrabold text-slate-950">Drop a travel photo here</p>
              <p className="mt-1 text-[15px] text-slate-500">AI detects the place and prepares a realistic trip handoff.</p>
            </div>
          ) : (
            <Card className="mt-5 overflow-hidden border-slate-200">
              <div className="relative h-56">
                <Image
                  src={snapPreview}
                  alt="Uploaded"
                  fill
                  unoptimized
                  className={`object-cover transition-all duration-300 ${snapAnalyzing ? "scale-105 brightness-75" : ""}`}
                  sizes="(min-width: 1024px) 760px, 100vw"
                />
                {snapAnalyzing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/45">
                    <Loader2 className="mb-3 h-7 w-7 animate-spin text-white" />
                    <p className="rounded-full bg-black/50 px-4 py-2 text-sm font-semibold text-white">
                      {DETECT_STEPS[detectStep].text}
                    </p>
                  </div>
                )}
              </div>
              <CardContent className="p-4">
                {snapAnalyzing && <p className="text-center text-[13px] text-slate-500">{FUN_FACTS[funFact]}</p>}
                {snapResult && (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-bold text-slate-950">{snapResult.city}, {snapResult.country}</p>
                      <p className="mt-1 line-clamp-2 text-[14px] text-slate-500">{snapResult.description}</p>
                    </div>
                    <Link href="/snap-trip">
                      <Button className="w-full sm:w-auto">Generate full plan</Button>
                    </Link>
                  </div>
                )}
                {snapError && (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-red-600">{snapError}</p>
                    <Button variant="outline" onClick={() => { setSnapPreview(null); setSnapError(null); }}>
                      Try another photo
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </section>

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
                  label: "Reality check",
                  desc: "Cost, ease, season, and fit first",
                },
                {
                  icon: Globe,
                  color: "text-blue-600",
                  bg: "bg-blue-50",
                  stat: "1",
                  label: "Next best action",
                  desc: "Continue, improve, checklist, or share",
                },
                {
                  icon: Shield,
                  color: "text-emerald-600",
                  bg: "bg-emerald-50",
                  stat: "$",
                  label: "Budget realism",
                  desc: "Flights, stay, fees, transfers, buffer",
                },
                {
                  icon: Clock,
                  color: "text-violet-600",
                  bg: "bg-violet-50",
                  stat: "Nepal",
                  label: "Expert wedge",
                  desc: "Altitude, permits, seasons, readiness",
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
          <p className="text-sm text-slate-500 mt-1">From travel inspiration to a plan you can actually take</p>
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
              title: "Get Confidence",
              desc: "See cost, ease, season risk, hidden-cost warnings, and the next action before the itinerary.",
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
              <h3 className="text-xl font-extrabold">Your first premium trip check — just $2.99</h3>
              <p className="text-[15px] text-white/85 mt-1.5 max-w-md mx-auto">
                Turn a saved photo or destination idea into a realistic plan with cost, confidence, rewrites, and next steps. Or try your first trip free.
              </p>
              <div className="mt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link href="/pricing?checkout=first_trip&offer=first_trip">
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
                      "Snap Mode detection",
                      "Basic confidence score",
                      "Budget estimate",
                      "Branded save/share",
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
                      "Compare destinations",
                      "Make trips cheaper",
                      "Make trips easier",
                      "Export-ready plans",
                      "Advanced readiness checklist",
                    ].map((f) => (
                      <li key={f} className="flex items-start gap-2 text-[15px] text-slate-700 font-medium">
                        <Check className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="/pricing?checkout=pro_monthly&feature=dashboard_compare" className="block mt-5">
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
