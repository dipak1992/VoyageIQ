"use client";

import { plural } from "@/experience/format";
import { drafts } from "@/lib/browser-privacy";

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
  getCountryByCodeOrName,
  searchCountries,
} from "@/lib/countries";
import type { Country } from "@/lib/countries";
import { Search, MapPin, Globe, Sparkles, ArrowRight, Compass, Gift, Copy, Check } from "lucide-react";
import Link from "next/link";
import OnboardingModal from "@/components/onboarding-modal";
import { DashboardSkeleton } from "@/components/ui/page-skeleton";

type PlanUsage = {
  plan: "free" | "pro" | "per_trip";
  tripsUsed: number;
  tripsLimit: number | null;
  tripCredits: number;
  isPremium: boolean;
};

export default function DashboardPage() {
  const {user}=useAuth();
  return <AccountDashboard key={user?.id ?? "guest"}/>;
}

function AccountDashboard() {
  const { user, loading } = useAuth();

  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedContinent, setSelectedContinent] = useState<string | null>(null);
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

  // Recent trips
  const [recentTrips, setRecentTrips] = useState<Array<{
    id: string; name: string; country: string; imageUrl: string | null;
    daysAllocated: number; estimate: string; overBudget?: boolean; season?: string; travelerType?: string;
    departureCity?: string; savedAt?: string; inputBudget?: number; shareId?: string | null;
  }>>([]);

  useEffect(() => {
    if (user) {
      const controller=new AbortController();
      fetch("/api/dashboard/bootstrap",{cache:"no-store",signal:controller.signal})
        .then((r) => r.json())
        .then((data) => {
          setPrefs(data.preferences ?? null);
          const count=data.user?.tripCount ?? data.tripsCount;
          if(count===0 && (data.planUsage?.tripCredits ?? 0)>=0) {
            try {setShowOnboarding(!localStorage.getItem("snaptrip_onboarded"));} catch { /* Storage is optional. */ }
          }
          if (data.planUsage?.plan) {
            setPlanUsage(data.planUsage);

          }
          setReferral(data.referral ?? null);
          if (Array.isArray(data.recentTrips)) {
            setRecentTrips(data.recentTrips.map((d: Record<string, unknown>) => ({
              id: d.id as string,
              name: d.name as string,
              country: d.country as string,
              imageUrl: d.imageUrl as string | null,
              daysAllocated: d.daysAllocated as number,
              estimate: d.estimate as string, overBudget: d.overBudget as boolean,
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
      const frame=requestAnimationFrame(()=>setHasHandoff(!!drafts.get("snapTripHandoff")));
      return ()=>{controller.abort();cancelAnimationFrame(frame);};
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
      router.replace("/auth/login?redirect=/dashboard");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return <DashboardSkeleton />;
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
  const filteredCountries = search.trim()
    ? searchCountries(search.trim())
    : selectedContinent
      ? continentGroups[selectedContinent] || []
      : [];

  const showAll = !search.trim() && !selectedContinent;
  const firstName = user.name.split(" ")[0];
  const hasPreferences = !!(prefs?.defaultBudget || prefs?.travelerType || prefs?.preferredPace || preferredInterest);
  const creditReview = (referral?.tripCredits ?? 0) < 0 || (planUsage?.tripCredits ?? 0) < 0;
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-paper [overflow-wrap:anywhere]">
      {/* Onboarding modal for new users */}
      {showOnboarding && (
        <OnboardingModal
          onComplete={() => {
            setShowOnboarding(false);
            localStorage.setItem("snaptrip_onboarded", "true");
          }}
        />
      )}

      <header className="st-wrap space-y-4 py-8">
        <h1 className="st-display">Where next, {firstName}?</h1>
        {planUsage && <p>{planUsage.isPremium?"Pro membership active":plural(Math.max(0,(planUsage.tripsLimit??0)-planUsage.tripsUsed),"free plan")+" remaining this month"} · {creditReview?"Balance under review":plural(planUsage.tripCredits??0,"trip credit")}</p>}
        <div className="flex flex-wrap items-center gap-4 font-semibold">
          <Link className="rounded-full bg-sea px-5 py-3 text-white" href="/plan/check">Check my trip</Link>
          <Link className="underline" href={smartActionHref}>{smartActionLabel}</Link>
          <Link className="underline" href="/trips">My Trips</Link>
          <Link className="underline" href="/pricing">Planning options</Link>
        </div>
        <nav className="flex flex-wrap gap-x-5 text-sea" aria-label="Travel tools">
          {[["/account#travel-preferences",hasPreferences?"Travel preferences":"Set preferences"],["/tools","Calculators"],["/notifications","Reminders"],["/shared","Shared trips"],["/explore","Explore"],["/chat","Ask Maya"],["/budget","Budgets"]].map(([href,title])=><Link className="inline-flex min-h-11 items-center underline" key={href} href={href}>{title}</Link>)}
        </nav>
      </header>
      <section className="st-wrap pb-6">
        <div className="rounded-surface border border-line bg-surface p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-ink-2">Snap mode</p>
              <h2 className="mt-1 text-2xl font-black text-ink tracking-[-0.02em]">Plan from a photo</h2>
              <p className="mt-1 text-[15px] leading-relaxed text-ink-2">
                Choose a photo to suggest a destination. Review the match before planning.
              </p>
            </div>
            <Link href="/snap-trip" className="inline-flex min-h-11 items-center font-semibold text-sea underline">Choose a photo</Link>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* PLAN YOUR WAY — Country selection                         */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <div id="plan-section" className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-sunk px-4 py-1.5 text-sm text-sea font-medium mb-3">
            <Compass className="h-3.5 w-3.5" />
            Plan Your Way
          </div>
          <h2 className="text-2xl font-bold text-ink">Pick a destination, customize every detail</h2>
          <p className="text-sm text-ink-2 mt-1">Choose a country to start planning with your preferences.</p>
        </div>

        {/* Search */}
        <div className="relative mb-6 max-w-2xl mx-auto">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <Input
            aria-label="Search countries"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedContinent(null);
            }}
            placeholder="Search countries... (e.g. Japan, France, Thailand)"
            className="h-14 rounded-2xl border-line bg-white pl-12 text-base shadow-sm placeholder:text-slate-400 focus:ring-2 focus:ring-sea"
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
            <h2 className="mb-4 text-lg font-bold text-ink">
              Search Results ({filteredCountries.length})
            </h2>
            {filteredCountries.length === 0 ? (
              <Card className="rounded-2xl">
                <CardContent className="p-8 text-center text-ink-2">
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
            <h2 className="mb-4 text-lg font-bold text-ink">{selectedContinent}</h2>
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
              <h2 className="text-xl font-bold text-ink">Popular Destinations</h2>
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
      {referral?.referralUrl && !creditReview && (
        <div className="mx-auto max-w-4xl px-4 pb-10">
          <Card className="overflow-hidden border-0 bg-gradient-to-br from-violet-50 to-pink-50">
            <CardContent className="p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500">
                  <Gift className="h-7 w-7 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-bold text-ink">
                    Invite friends — earn free trip credits
                  </h3>
                  <p className="text-sm text-ink-2 mt-0.5">
                    Both you and your friend get 1 free trip credit when they sign up.
                    {referral.referralCount > 0 && (
                      <span className="font-medium text-violet-600"> You&apos;ve referred {referral.referralCount} {referral.referralCount === 1 ? "person" : "people"}.</span>
                    )}
                    {referral.tripCredits > 0 && (
                      <span className="font-medium text-emerald-800"> You have {referral.tripCredits} trip {referral.tripCredits === 1 ? "credit" : "credits"}.</span>
                    )}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <code className="flex-1 min-w-0 truncate rounded-lg bg-white border border-line px-3 py-2 text-sm font-mono text-slate-700">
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
          sizes="(max-width: 640px) 50vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-sea to-ink" />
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
      className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-4 text-left transition-all hover:border-sea hover:shadow-md"
    >
      <span className="text-3xl">{country.emoji}</span>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-ink group-hover:text-sea transition-colors truncate">
          {country.name}
        </p>
        <div className="flex items-center gap-1 text-[13px] text-ink-2">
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
