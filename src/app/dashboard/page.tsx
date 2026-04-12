"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import Image from "next/image";
import {
  getPopularCountries,
  getCountriesByContinent,
  searchCountries,
} from "@/lib/countries";
import type { Country } from "@/lib/countries";
import {
  Camera, Loader2, Search, MapPin, Globe, Sparkles, ArrowRight, Compass,
  Upload, Gift, Copy, Check, Mountain, ChevronDown, ChevronRight,
} from "lucide-react";
import Link from "next/link";

// ─── Detection steps & fun facts ────────────────────────────
const DETECT_STEPS = [
  { icon: "🔍", text: "Reading the image..." },
  { icon: "🏛️", text: "Identifying architecture & landmarks..." },
  { icon: "🌍", text: "Matching to destinations..." },
  { icon: "🗺️", text: "Cross-referencing location data..." },
  { icon: "✨", text: "Preparing your trip details..." },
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

const INITIAL_POPULAR_COUNT = 8;

export default function DashboardPage() {
  const { user, loading } = useAuth();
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
  const [copied, setCopied] = useState(false);
  const [showAllPopular, setShowAllPopular] = useState(false);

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
          if (typeof data.tripsCount === "number") setTripsCount(data.tripsCount);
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

  // Snap file handler (inline on dashboard)
  const handleSnapFile = useCallback((f: File) => {
    if (!f.type.startsWith("image/")) return;
    if (f.size > 10 * 1024 * 1024) return;
    setSnapPreview(URL.createObjectURL(f));
    setSnapResult(null);
    setSnapError(null);
    setSnapAnalyzing(true);

    const previewPromise = new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve("");
      reader.readAsDataURL(f);
    });

    const formData = new FormData();
    formData.append("image", f);
    Promise.all([
      fetch("/api/trip/from-image", { method: "POST", body: formData }).then(async (res) => {
        if (!res.ok) throw new Error((await res.json()).error || "Failed");
        return res.json();
      }),
      previewPromise,
    ])
      .then(([data, previewDataUrl]) => {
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
      })
      .catch((err) => {
        setSnapError(err instanceof Error ? err.message : "Could not analyze image");
      })
      .finally(() => setSnapAnalyzing(false));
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

  const filteredCountries = search.trim()
    ? searchCountries(search.trim())
    : selectedContinent
      ? continentGroups[selectedContinent] || []
      : [];

  const showAll = !search.trim() && !selectedContinent;
  const visiblePopular = showAllPopular ? popularCountries : popularCountries.slice(0, INITIAL_POPULAR_COUNT);

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-slate-50">
      {/* Handoff restore banner */}
      {hasHandoff && !snapPreview && (
        <div className="bg-violet-600 text-white px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm">
            <Sparkles className="h-4 w-4 text-violet-200 flex-shrink-0" />
            <span>Your trip plan is waiting — finish generating it in Snap Mode</span>
          </div>
          <Link href="/snap-trip" className="shrink-0">
            <Button size="sm" className="bg-white text-violet-700 hover:bg-white/90 font-semibold text-xs">
              Continue <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      )}

      {/* Hero Section with Inline Snap Upload */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(120,80,255,0.4),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(255,80,150,0.3),transparent_50%)]" />
        </div>
        <div className="relative mx-auto max-w-4xl px-4 py-10 text-center">
          <p className="mb-2 text-sm font-medium text-violet-300">
            {tripsCount === 0 ? `Welcome, ${user.name.split(" ")[0]}! 👋` : `Welcome back, ${user.name.split(" ")[0]}`}
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Where to next?
          </h1>
          <p className="mt-2 text-base text-white/60 max-w-lg mx-auto">
            Drop a travel photo and AI builds your trip — or plan from scratch
          </p>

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
                <p className="mt-1 text-sm text-white/50">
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
                        <Button size="lg" className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 h-11 text-sm">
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

      {/* ─── 4 Quick Action Cards ─── */}
      <div className="mx-auto max-w-4xl px-4 -mt-6 relative z-10">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => document.getElementById("plan-section")?.scrollIntoView({ behavior: "smooth" })}
            className="group flex flex-col items-center gap-2 rounded-2xl bg-white p-4 shadow-md border border-slate-100 hover:shadow-lg hover:border-blue-200 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 group-hover:bg-blue-200 transition-colors">
              <Compass className="h-5 w-5 text-blue-600" />
            </div>
            <span className="text-xs font-semibold text-slate-700">Plan from Scratch</span>
          </button>

          <button
            onClick={() => {
              const params = new URLSearchParams({
                budget: prefs?.defaultBudget?.toString() || "3000",
                days: "7",
                travelerType: prefs?.travelerType || "solo",
                interests: prefs?.interests?.length ? prefs.interests.join(",") : "culture,food,adventure",
                departureCity: "New York",
                season: "summer",
                surprise: "true",
              });
              router.push(`/plan/surprise?${params.toString()}`);
            }}
            className="group flex flex-col items-center gap-2 rounded-2xl bg-white p-4 shadow-md border border-slate-100 hover:shadow-lg hover:border-amber-200 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 group-hover:bg-amber-200 transition-colors">
              <Sparkles className="h-5 w-5 text-amber-600" />
            </div>
            <span className="text-xs font-semibold text-slate-700">Surprise Me</span>
          </button>

          <Link
            href="/nepal"
            className="group flex flex-col items-center gap-2 rounded-2xl bg-white p-4 shadow-md border border-slate-100 hover:shadow-lg hover:border-emerald-200 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 group-hover:bg-emerald-200 transition-colors">
              <Mountain className="h-5 w-5 text-emerald-600" />
            </div>
            <span className="text-xs font-semibold text-slate-700">Himalayan Treks</span>
          </Link>

          <Link
            href="/trips"
            className="group flex flex-col items-center gap-2 rounded-2xl bg-white p-4 shadow-md border border-slate-100 hover:shadow-lg hover:border-violet-200 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 group-hover:bg-violet-200 transition-colors">
              <MapPin className="h-5 w-5 text-violet-600" />
            </div>
            <span className="text-xs font-semibold text-slate-700">My Trips</span>
          </Link>
        </div>
      </div>

      {/* ─── Recent Trips Strip ─── */}
      {recentTrips.length > 0 && (
        <div className="mx-auto max-w-4xl px-4 mt-8">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-700">Recent Trips</h3>
            <Link href="/trips" className="text-xs text-violet-600 hover:text-violet-700 font-medium flex items-center gap-0.5">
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
                      <div className="flex h-full w-full items-center justify-center">
                        <MapPin className="h-5 w-5 text-slate-300" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-800 truncate group-hover:text-violet-600 transition-colors">{trip.name}</p>
                    <p className="text-xs text-slate-400">{trip.country} · {trip.daysAllocated}d · ~${trip.estimatedTotal.toLocaleString()}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-violet-500 transition-colors shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* ─── Himalayan Treks Featured Card ─── */}
      <div className="mx-auto max-w-4xl px-4 mt-8">
        <Link href="/nepal">
          <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-900 to-slate-900 p-6 sm:p-8 hover:shadow-xl transition-all">
            <div className="absolute inset-0 opacity-30">
              <Image
                src="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&q=60&fit=crop"
                alt="Himalayas"
                fill
                className="object-cover"
                sizes="(max-width: 896px) 100vw, 896px"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-900/80 to-slate-900/60" />
            <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400/30">
                <Mountain className="h-7 w-7 text-emerald-300" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-lg font-bold text-white">Himalayan Treks</h3>
                  <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-400/30 text-[10px]">15 treks</Badge>
                </div>
                <p className="text-sm text-white/60">
                  Everest, Annapurna, Manaslu & 12 more — matched to your days, budget & fitness. Book a local guide directly.
                </p>
              </div>
              <div className="sm:shrink-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 group-hover:bg-emerald-500/30 transition-colors">
                  <ArrowRight className="h-5 w-5 text-white" />
                </div>
              </div>
            </div>
          </div>
        </Link>
      </div>

      {/* ─── Plan from Scratch Section ─── */}
      <div id="plan-section" className="mx-auto max-w-6xl px-4 py-8 mt-4">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-bold text-slate-900">Plan from Scratch</h2>
          <p className="text-sm text-slate-500 mt-1">Pick a country and customize every detail</p>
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

        {/* Continent Filters — now above popular */}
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

        {/* Popular Destinations — limited to 8 with Show All */}
        {showAll && (
          <div className="mb-10">
            <div className="mb-5 flex items-center justify-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <h2 className="text-xl font-bold text-slate-900">Popular Destinations</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {visiblePopular.map((country) => (
                <PopularCountryCard key={country.code} country={country} onSelect={handleCountrySelect} />
              ))}
            </div>
            {!showAllPopular && popularCountries.length > INITIAL_POPULAR_COUNT && (
              <div className="mt-6 text-center">
                <Button
                  variant="outline"
                  onClick={() => setShowAllPopular(true)}
                  className="rounded-full gap-2"
                >
                  <ChevronDown className="h-4 w-4" />
                  Show All {popularCountries.length} Destinations
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Referral Card */}
      {referral && (
        <div className="mx-auto max-w-6xl px-4 py-8">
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
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <MapPin className="h-3 w-3" />
          {country.continent}
        </div>
      </div>
      {country.popular && (
        <Badge variant="secondary" className="shrink-0 text-[10px] bg-amber-100 text-amber-700">
          Popular
        </Badge>
      )}
    </button>
  );
}
