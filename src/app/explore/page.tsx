"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Calendar,
  DollarSign,
  Filter,
  Globe,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────

interface PublicTrip {
  id: string;
  shareId: string;
  createdAt: string;
  creatorName: string;
  input: {
    budget: number;
    currency: string;
    days: number;
    travelerType: string;
    interests: string[];
    season: string;
    departureCity: string;
  } | null;
  destinations: {
    name: string;
    country: string;
    continent: string;
    imageUrl: string | null;
    daysAllocated: number;
    estimatedTotal: number;
  }[];
}

// ─── Constants ───────────────────────────────────────

const CONTINENTS = ["Africa", "Asia", "Europe", "North America", "Oceania", "South America"];
const BUDGETS = [
  { label: "Budget", value: "low", desc: "Under $1,000" },
  { label: "Mid-range", value: "mid", desc: "$1,000–$3,000" },
  { label: "Luxury", value: "high", desc: "$3,000+" },
];
const STYLES = [
  { label: "Solo", value: "solo" },
  { label: "Couple", value: "couple" },
  { label: "Family", value: "family" },
  { label: "Friends", value: "friends" },
];

// ─── Fallback images per continent ───────────────────

const CONTINENT_IMAGES: Record<string, string> = {
  Africa: "https://images.unsplash.com/photo-1523805009345-7448845a9e53?w=600&h=400&fit=crop",
  Asia: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400&fit=crop",
  Europe: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=600&h=400&fit=crop",
  "North America": "https://images.unsplash.com/photo-1485738422979-f5c462d49f04?w=600&h=400&fit=crop",
  Oceania: "https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?w=600&h=400&fit=crop",
  "South America": "https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=600&h=400&fit=crop",
};

// ─── Trip Card ───────────────────────────────────────

function TripCard({ trip }: { trip: PublicTrip }) {
  const dest = trip.destinations[0];
  if (!dest) return null;

  const destNames = trip.destinations.map((d) => d.name).join(" → ");
  const imageUrl = dest.imageUrl || CONTINENT_IMAGES[dest.continent] || CONTINENT_IMAGES.Asia;
  const totalCost = trip.destinations.reduce((sum, d) => sum + d.estimatedTotal, 0);

  return (
    <Link href={`/trip/${trip.shareId}`}>
      <Card className="group overflow-hidden transition-all hover:shadow-lg hover:-translate-y-1 h-full">
        {/* Image */}
        <div className="relative h-44 overflow-hidden bg-slate-100">
          <Image
            src={imageUrl}
            alt={dest.name}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-3 right-3">
            <h3 className="text-white font-bold text-lg leading-tight drop-shadow-md">
              {destNames}
            </h3>
            <p className="text-white/80 text-xs mt-0.5 flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {dest.country}
            </p>
          </div>
          {trip.input && (
            <Badge className="absolute top-3 right-3 bg-white/90 text-slate-700 text-xs backdrop-blur-sm capitalize">
              {trip.input.season}
            </Badge>
          )}
        </div>

        {/* Details */}
        <CardContent className="p-4 space-y-3">
          {trip.input && (
            <div className="flex items-center gap-3 text-sm text-slate-500">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {trip.input.days} days
              </span>
              <span className="flex items-center gap-1">
                <DollarSign className="h-3.5 w-3.5" />
                ${totalCost.toLocaleString()}
              </span>
              <span className="flex items-center gap-1 capitalize">
                <Users className="h-3.5 w-3.5" />
                {trip.input.travelerType}
              </span>
            </div>
          )}

          {/* Interests */}
          {trip.input && trip.input.interests.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {trip.input.interests.slice(0, 4).map((interest) => (
                <Badge key={interest} variant="secondary" className="text-xs capitalize">
                  {interest}
                </Badge>
              ))}
              {trip.input.interests.length > 4 && (
                <Badge variant="secondary" className="text-xs">
                  +{trip.input.interests.length - 4}
                </Badge>
              )}
            </div>
          )}

          {/* Creator */}
          <p className="text-xs text-slate-400">
            by {trip.creatorName} · {new Date(trip.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}

// ─── Main Page ───────────────────────────────────────

export default function ExplorePage() {
  const [trips, setTrips] = useState<PublicTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "cheapest" | "longest">("newest");

  // Filters
  const [continent, setContinent] = useState("");
  const [budget, setBudget] = useState("");
  const [style, setStyle] = useState("");

  const fetchTrips = useCallback(
    async (cursor?: string) => {
      const params = new URLSearchParams();
      if (continent) params.set("continent", continent);
      if (budget) params.set("budget", budget);
      if (style) params.set("style", style);
      if (cursor) params.set("cursor", cursor);

      const res = await fetch(`/api/trips/public?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      return data;
    },
    [continent, budget, style]
  );

  // Initial fetch + refetch on filter change
  useEffect(() => {
    fetchTrips().then((data) => {
      if (data) {
        setTrips(data.trips);
        setNextCursor(data.nextCursor);
      }
      setLoading(false);
    });
  }, [fetchTrips]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    const data = await fetchTrips(nextCursor);
    if (data) {
      setTrips((prev) => [...prev, ...data.trips]);
      setNextCursor(data.nextCursor);
    }
    setLoadingMore(false);
  };

  const clearFilters = () => {
    setContinent("");
    setBudget("");
    setStyle("");
    setSearch("");
  };

  const hasFilters = continent || budget || style;
  const visibleTrips = trips
    .filter((trip) => {
      if (!search.trim()) return true;
      const haystack = `${trip.destinations.map((d) => `${d.name} ${d.country} ${d.continent}`).join(" ")} ${trip.creatorName} ${trip.input?.interests?.join(" ") ?? ""}`.toLowerCase();
      return haystack.includes(search.toLowerCase());
    })
    .sort((a, b) => {
      const costA = a.destinations.reduce((sum, d) => sum + d.estimatedTotal, 0);
      const costB = b.destinations.reduce((sum, d) => sum + d.estimatedTotal, 0);
      if (sort === "cheapest") return costA - costB;
      if (sort === "longest") return (b.input?.days ?? 0) - (a.input?.days ?? 0);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Hero */}
      <div className="bg-gradient-to-br from-blue-600 via-violet-600 to-pink-600 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center">
          <div className="flex items-center justify-center gap-2 mb-3">
            <Globe className="h-8 w-8" />
            <h1 className="text-3xl md:text-4xl font-bold">Explore Trips</h1>
          </div>
          <p className="text-white/80 max-w-lg mx-auto">
            Browse realistic trip ideas with cost, timing, and fit in mind.
            Find inspiration, then turn it into a private plan you can actually take.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search destination, country, style, creator..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="newest">Newest trips</option>
              <option value="cheapest">Cheapest first</option>
              <option value="longest">Longest trips</option>
            </select>
          </div>
        </div>

        {/* Filter bar */}
        <div className="mb-8">
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              variant={showFilters ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter className="mr-1.5 h-4 w-4" />
              Filters
              {hasFilters && (
                <span className="ml-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs text-primary font-bold">
                  {[continent, budget, style].filter(Boolean).length}
                </span>
              )}
            </Button>

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-slate-500">
                <X className="mr-1 h-3.5 w-3.5" />
                Clear all
              </Button>
            )}

            {/* Active filter badges */}
            {continent && (
              <Badge variant="secondary" className="gap-1">
                {continent}
                <button onClick={() => setContinent("")}><X className="h-3 w-3" /></button>
              </Badge>
            )}
            {budget && (
              <Badge variant="secondary" className="gap-1 capitalize">
                {BUDGETS.find((b) => b.value === budget)?.label}
                <button onClick={() => setBudget("")}><X className="h-3 w-3" /></button>
              </Badge>
            )}
            {style && (
              <Badge variant="secondary" className="gap-1 capitalize">
                {style}
                <button onClick={() => setStyle("")}><X className="h-3 w-3" /></button>
              </Badge>
            )}
          </div>

          {/* Filter panel */}
          {showFilters && (
            <div className="mt-4 rounded-xl border bg-white p-5 shadow-sm space-y-5">
              {/* Continent */}
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-2">Continent</p>
                <div className="flex flex-wrap gap-2">
                  {CONTINENTS.map((c) => (
                    <Button
                      key={c}
                      variant={continent === c ? "default" : "outline"}
                      size="sm"
                      onClick={() => setContinent(continent === c ? "" : c)}
                      className="text-xs"
                    >
                      {c}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Budget */}
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-2">Budget</p>
                <div className="flex flex-wrap gap-2">
                  {BUDGETS.map((b) => (
                    <Button
                      key={b.value}
                      variant={budget === b.value ? "default" : "outline"}
                      size="sm"
                      onClick={() => setBudget(budget === b.value ? "" : b.value)}
                      className="text-xs"
                    >
                      {b.label}
                      <span className="ml-1 text-muted-foreground">{b.desc}</span>
                    </Button>
                  ))}
                </div>
              </div>

              {/* Travel Style */}
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-2">Travel Style</p>
                <div className="flex flex-wrap gap-2">
                  {STYLES.map((s) => (
                    <Button
                      key={s.value}
                      variant={style === s.value ? "default" : "outline"}
                      size="sm"
                      onClick={() => setStyle(style === s.value ? "" : s.value)}
                      className="text-xs"
                    >
                      {s.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Results */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : visibleTrips.length === 0 ? (
          <div className="text-center py-20">
            <Globe className="mx-auto mb-4 h-12 w-12 text-slate-300" />
            <h2 className="text-xl font-bold text-slate-700">No trips found</h2>
            <p className="mt-2 text-slate-500 max-w-sm mx-auto">
              {hasFilters || search
                ? "Try adjusting your filters or search to see more trips."
                : "Be the first to publish a trip! Generate a trip and click \"Publish to Explore\"."}
            </p>
            {(hasFilters || search) && (
              <Button variant="outline" className="mt-4" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
            <Link href="/dashboard" className="block mt-4">
              <Button>
                <Sparkles className="mr-2 h-4 w-4" />
                Create a Trip
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visibleTrips.map((trip) => (
                <TripCard key={trip.id} trip={trip} />
              ))}
            </div>

            {/* Load more */}
            {nextCursor && (
              <div className="mt-10 text-center">
                <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Load More Trips
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
