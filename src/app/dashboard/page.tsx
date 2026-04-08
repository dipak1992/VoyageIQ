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
import { Camera, Loader2, Search, MapPin, Globe, Sparkles, ArrowRight } from "lucide-react";
import Link from "next/link";
import { OnboardingQuiz } from "@/components/onboarding/onboarding-quiz";
import { QuickPlanCard } from "@/components/planner/quick-plan";

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedContinent, setSelectedContinent] = useState<string | null>(
    null
  );
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Check if user needs onboarding
  useEffect(() => {
    if (user && typeof window !== "undefined") {
      const onboarded = localStorage.getItem("snaptrip_onboarded");
      if (!onboarded) {
        setShowOnboarding(true);
      }
    }
  }, [user]);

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
      {/* Onboarding Quiz */}
      {showOnboarding && (
        <OnboardingQuiz
          userName={user.name}
          onComplete={() => setShowOnboarding(false)}
        />
      )}

      {/* Welcome Banner */}
      <div className="bg-white border-b">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Where to next, {user.name.split(" ")[0]}?
          </h1>
          <p className="mt-2 text-lg text-slate-500">
            Choose a country and we&apos;ll plan your perfect trip with AI
          </p>
        </div>
      </div>

      {/* Snap Trip Hero */}
      <div className="bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <Link href="/snap-trip" className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="flex h-12 w-12 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm ring-1 ring-white/30">
                <Camera className="h-6 w-6 sm:h-8 sm:w-8 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-white sm:text-xl md:text-2xl">
                    Screenshot your dream trip. AI builds it.
                  </h2>
                  <span className="hidden rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-amber-900 sm:inline-block">
                    NEW
                  </span>
                </div>
                <p className="mt-1 text-sm text-white/80 sm:text-base">
                  Upload any travel photo — we&apos;ll detect the place and create your full itinerary in seconds
                </p>
              </div>
            </div>
            <div className="hidden shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-purple-700 shadow-lg transition-transform group-hover:scale-105 sm:flex">
              Try Snap Trip
              <ArrowRight className="h-4 w-4" />
            </div>
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-6">
        {/* AI Suggest — Preferences First */}
        <div className="mb-6">
          <QuickPlanCard />
        </div>

        {/* Or browse by country */}
        <div className="mb-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Or pick a country</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {/* Search */}
        <div className="relative mb-6">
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
        <div className="mb-8 flex flex-wrap gap-2">
          <Button
            variant={
              selectedContinent === null && !search ? "default" : "outline"
            }
            size="sm"
            className="rounded-full"
            onClick={() => {
              setSelectedContinent(null);
              setSearch("");
            }}
          >
            <Globe className="mr-1.5 h-3.5 w-3.5" />
            Popular
          </Button>
          {continents.map((continent) => (
            <Button
              key={continent}
              variant={
                selectedContinent === continent ? "default" : "outline"
              }
              size="sm"
              className="rounded-full"
              onClick={() => {
                setSelectedContinent(continent);
                setSearch("");
              }}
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
                  <CountryCard
                    key={country.code}
                    country={country}
                    onSelect={handleCountrySelect}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Continent Results */}
        {selectedContinent && !search.trim() && (
          <div className="mb-8">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              {selectedContinent}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredCountries.map((country) => (
                <CountryCard
                  key={country.code}
                  country={country}
                  onSelect={handleCountrySelect}
                />
              ))}
            </div>
          </div>
        )}

        {/* Popular Destinations with Photos (default view) */}
        {showAll && (
          <>
            <div className="mb-10">
              <div className="mb-5 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-amber-500" />
                <h2 className="text-xl font-bold text-slate-900">
                  Popular Destinations
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {popularCountries.map((country) => (
                  <PopularCountryCard
                    key={country.code}
                    country={country}
                    onSelect={handleCountrySelect}
                  />
                ))}
              </div>
            </div>

            {/* All by continent */}
            {continents.map((continent) => (
              <div key={continent} className="mb-8">
                <h2 className="mb-4 text-lg font-bold text-slate-900">
                  {continent}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {continentGroups[continent].map((country) => (
                    <CountryCard
                      key={country.code}
                      country={country}
                      onSelect={handleCountrySelect}
                    />
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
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
        <Badge
          variant="secondary"
          className="shrink-0 text-[10px] bg-amber-100 text-amber-700"
        >
          Popular
        </Badge>
      )}
    </button>
  );
}
