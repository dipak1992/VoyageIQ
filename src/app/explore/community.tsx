"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Explore, type DestinationCardView } from "@/experience/explore/explore";
import { PlacePhoto } from "@/experience/ui/place-photo";
import { photoFor } from "@/experience/assets/photos";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Calendar,
  Filter,
  Globe,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  X,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────

interface PublicTrip {
  id: string;
  shareId: string;
  createdAt: string;
  input: {
    days: number;
    season: string;
  } | null;
  destinations: {
    name: string;
    country: string;
    continent: string;
    imageUrl: string | null;
    daysAllocated: number;
  }[];
}

// ─── Constants ───────────────────────────────────────

const CONTINENTS = ["Africa", "Asia", "Europe", "North America", "Oceania", "South America"];

// ─── Trip Card ───────────────────────────────────────

function TripCard({ trip }: { trip: PublicTrip }) {
  const dest = trip.destinations[0];
  if (!dest) return null;

  const destNames = trip.destinations.map((d) => d.name).join(" → ");


  return (
    <Link href={`/trip/${trip.shareId}`}>
      <Card className="group overflow-hidden transition-all hover:shadow-lg hover:-translate-y-1 h-full">
        {/* Image */}
        <div className="relative h-44 overflow-hidden bg-slate-100">
          <PlacePhoto photo={photoFor(dest.name)} name={dest.name}
            className="h-full transition-transform duration-300 group-hover:scale-105"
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
            </div>
          )}

          {/* Interests */}


          {/* Creator */}
          <p className="text-xs text-slate-400">
            Created {new Date(trip.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}

// ─── Main Page ───────────────────────────────────────

export default function ExploreContent({places}:{places:DestinationCardView[]}) {
  const [trips, setTrips] = useState<PublicTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "longest">("newest");

  // Filters
  const [continent, setContinent] = useState("");

  const fetchTrips = useCallback(
    async (cursor?: string, signal?: AbortSignal) => {
      const params = new URLSearchParams();
      if (continent) params.set("continent", continent);
      if (cursor) params.set("cursor", cursor);

      const res = await fetch(`/api/trips/public?${params.toString()}`, {signal});
      if (!res.ok) return;
      const data = await res.json();
      return data;
    },
    [continent]
  );

  // Initial fetch + refetch on filter change
  useEffect(() => {
    const controller = new AbortController();
    fetchTrips(undefined, controller.signal).catch(() => undefined).then(data => {
      if (controller.signal.aborted) return;
      setFailed(!data);
      setTrips(data?.trips ?? []);
      setNextCursor(data?.nextCursor ?? null);
      setLoading(false);
    });
    return () => controller.abort();
  }, [fetchTrips]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    const data = await fetchTrips(nextCursor).catch(() => undefined);
    setFailed(!data);
    if (data) {
      setTrips((prev) => [...prev, ...data.trips]);
      setNextCursor(data.nextCursor);
    }
    setLoadingMore(false);
  };

  const clearFilters = () => {
    setContinent("");
    setSearch("");
  };

  const hasFilters = continent;
  const visibleTrips = trips
    .filter((trip) => {
      if (!search.trim()) return true;
      const haystack = `${trip.destinations.map((d) => `${d.name} ${d.country} ${d.continent}`).join(" ")}`.toLowerCase();
      return haystack.includes(search.toLowerCase());
    })
    .sort((a, b) => {
      if (sort === "longest") return (b.input?.days ?? 0) - (a.input?.days ?? 0);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div className="st-wrap py-9">
      <h1 className="st-display mb-6">Explore trips</h1>
      <Explore places={places} />
      <h2 className="st-title mt-14">Shared itineraries</h2>
      <p className="text-ink-2 mt-2">Browse shared itineraries. Check prices for your own party.</p>

      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search destination or country…"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <select
              aria-label="Sort trips"
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="newest">Newest trips</option>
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
                  {[continent].filter(Boolean).length}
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

            </div>
          )}
        </div>

        {/* Results */}
        {failed && <p role="status">Shared trips couldn’t load. Please try again later.</p>}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : failed && !trips.length ? null : visibleTrips.length === 0 ? (
          <div className="text-center py-20">
            <Globe className="mx-auto mb-4 h-12 w-12 text-slate-300" />
            <h2 className="text-xl font-bold text-slate-700">No trips found</h2>
            <Link href="/destinations" className="inline-block py-3 font-semibold text-blue-700">Browse destination guides →</Link>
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
