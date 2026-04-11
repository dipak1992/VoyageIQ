"use client";

import { useEffect, useState } from "react";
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
import { Camera, Loader2, Search, MapPin, Globe, Sparkles, ArrowRight, Compass, Upload, Gift, Copy, Check } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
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
    }
  }, [user]);

  const handleCopyReferral = () => {
    if (!referral?.referralUrl) return;
    navigator.clipboard.writeText(referral.referralUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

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

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-slate-50">
      {/* Handoff restore banner */}
      {hasHandoff && (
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

      {/* First-time welcome banner */}
      {tripsCount === 0 && !hasHandoff && (
        <div className="bg-gradient-to-r from-emerald-50 to-violet-50 border-b border-slate-200 px-4 py-4">
          <div className="mx-auto max-w-4xl flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex-1">
              <p className="font-semibold text-slate-900 text-sm">🎁 Welcome! Your first trip is on us.</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Upload any travel photo, paste a link, or use the wizard below — your first full AI trip plan is completely free.
              </p>
            </div>
            <Link href="/snap-trip" className="shrink-0">
              <Button size="sm" className="bg-gradient-to-r from-violet-600 to-pink-600 text-white text-xs font-semibold">
                <Camera className="mr-1.5 h-3.5 w-3.5" /> Start with a Photo
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-violet-950 to-slate-900">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(120,80,255,0.4),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(255,80,150,0.3),transparent_50%)]" />
        </div>
        <div className="relative mx-auto max-w-4xl px-4 py-12 text-center">
          <p className="mb-3 text-sm font-medium text-violet-300">
            {tripsCount === 0 ? `Welcome, ${user.name.split(" ")[0]}! 👋` : `Welcome back, ${user.name.split(" ")[0]}`}
          </p>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight">
            Where to next?
          </h1>
          <p className="mt-3 text-lg text-white/60 max-w-xl mx-auto">
            Upload a screenshot of a place you love — or plan from scratch
          </p>

          {/* Dual CTA */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            {/* SNAP MODE — Primary */}
            <Link href="/snap-trip">
              <Button
                size="lg"
                className="h-14 px-8 text-base rounded-2xl bg-gradient-to-r from-pink-500 via-violet-500 to-indigo-500 hover:from-pink-600 hover:via-violet-600 hover:to-indigo-600 shadow-xl shadow-violet-500/25 transition-all hover:shadow-2xl hover:shadow-violet-500/40 hover:scale-105"
              >
                <Camera className="mr-2.5 h-5 w-5" />
                Snap a Trip
                <Badge className="ml-2.5 bg-white/20 text-white border-0 text-[10px]">AI</Badge>
              </Button>
            </Link>

            {/* PLAN FROM SCRATCH — Secondary */}
            <Button
              size="lg"
              variant="outline"
              className="h-14 px-8 text-base rounded-2xl border-white/20 bg-white/5 text-white hover:bg-white/10 hover:border-white/30 backdrop-blur-sm"
              onClick={() => {
                // Scroll to country section
                document.getElementById("plan-section")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <Compass className="mr-2.5 h-5 w-5" />
              Plan from Scratch
            </Button>
          </div>

          {/* Quick shortcuts */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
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
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm text-white/80 hover:bg-white/20 hover:text-white transition-all backdrop-blur-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Surprise Me
            </button>
            <Link
              href="/explore"
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm text-white/80 hover:bg-white/20 hover:text-white transition-all backdrop-blur-sm"
            >
              <Globe className="h-3.5 w-3.5" />
              Explore Trips
            </Link>
            <Link
              href="/trips"
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm text-white/80 hover:bg-white/20 hover:text-white transition-all backdrop-blur-sm"
            >
              <MapPin className="h-3.5 w-3.5" />
              My Trips
            </Link>
          </div>
        </div>
      </div>

      {/* How Snap Mode Works — Visual Steps */}
      <div className="bg-white border-b">
        <div className="mx-auto max-w-4xl px-4 py-8">
          <div className="grid gap-6 sm:grid-cols-3 text-center">
            <div className="flex flex-col items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-100 mb-3">
                <Upload className="h-6 w-6 text-pink-600" />
              </div>
              <h3 className="font-semibold text-sm text-slate-900">1. Upload a photo</h3>
              <p className="text-xs text-slate-500 mt-1">Screenshot from Instagram, TikTok, anywhere</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 mb-3">
                <Sparkles className="h-6 w-6 text-violet-600" />
              </div>
              <h3 className="font-semibold text-sm text-slate-900">2. AI detects the place</h3>
              <p className="text-xs text-slate-500 mt-1">Location, vibe, and activities — instantly</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 mb-3">
                <MapPin className="h-6 w-6 text-indigo-600" />
              </div>
              <h3 className="font-semibold text-sm text-slate-900">3. Get your itinerary</h3>
              <p className="text-xs text-slate-500 mt-1">Full trip plan with budget and highlights</p>
            </div>
          </div>
        </div>
      </div>

      {/* Plan from Scratch Section */}
      <div id="plan-section" className="mx-auto max-w-6xl px-4 py-8">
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

        {/* Popular Destinations with Photos (default view) */}
        {showAll && (
          <div className="mb-10">
            <div className="mb-5 flex items-center justify-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <h2 className="text-xl font-bold text-slate-900">Popular Destinations</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {popularCountries.map((country) => (
                <PopularCountryCard key={country.code} country={country} onSelect={handleCountrySelect} />
              ))}
            </div>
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
                      <span className="font-medium text-violet-600"> You've referred {referral.referralCount} {referral.referralCount === 1 ? "person" : "people"}.</span>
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
