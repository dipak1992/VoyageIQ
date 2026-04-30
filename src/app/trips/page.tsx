"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  Plus,
  Calendar,
  Camera,
  DollarSign,
  MapPin,
  Trash2,
  Share2,
  Sparkles,
  LayoutGrid,
  Clock,
  ArrowRight,
  Mountain,
  Search,
  Filter,
  X,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";

interface SavedDestination {
  id: string;
  savedId: string;
  destinationSlug: string;
  shareId: string | null;
  savedAt: string;
  name: string;
  country: string;
  continent: string;
  imageUrl: string | null;
  daysAllocated: number;
  estimatedTotal: number;
  rank: number;
  input: {
    budget: number;
    currency: string;
    days: number;
    travelerType: string;
    season: string;
    departureCity: string;
  } | null;
}

type ViewMode = "grid" | "timeline";
type TripFilter = "all" | "budget" | "premium" | "weeklong" | "short";

export default function TripsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [destinations, setDestinations] = useState<SavedDestination[]>([]);
  const [fetching, setFetching] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TripFilter>("all");

  const filteredDestinations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return destinations.filter((dest) => {
      const matchesQuery =
        !q ||
        dest.name.toLowerCase().includes(q) ||
        dest.country.toLowerCase().includes(q) ||
        dest.continent.toLowerCase().includes(q) ||
        dest.input?.travelerType.toLowerCase().includes(q) ||
        dest.input?.season.toLowerCase().includes(q);

      const matchesFilter =
        filter === "all" ||
        (filter === "budget" && dest.estimatedTotal <= 1500) ||
        (filter === "premium" && dest.estimatedTotal >= 4000) ||
        (filter === "weeklong" && dest.daysAllocated >= 7) ||
        (filter === "short" && dest.daysAllocated <= 4);

      return matchesQuery && matchesFilter;
    });
  }, [destinations, filter, query]);

  const fetchTrips = useCallback(async () => {
    try {
      const res = await fetch("/api/trip/list");
      if (res.ok) {
        const data = await res.json();
        setDestinations(data);
      }
    } catch (err) {
      console.error("Failed to fetch trips:", err);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth/login");
    }
    if (user) {
      fetchTrips();
    }
  }, [user, loading, router, fetchTrips]);

  // Group destinations by month/year for timeline view
  const groupedTrips = useMemo(() => {
    const sorted = [...filteredDestinations].sort(
      (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
    );
    const groups: Record<string, SavedDestination[]> = {};
    for (const dest of sorted) {
      const monthYear = new Date(dest.savedAt).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
      if (!groups[monthYear]) {
        groups[monthYear] = [];
      }
      groups[monthYear].push(dest);
    }
    return groups;
  }, [filteredDestinations]);

  const handleRemove = async (dest: SavedDestination, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setRemovingId(dest.savedId);
    try {
      const res = await fetch("/api/trip/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: dest.id, destinationSlug: dest.destinationSlug }),
      });
      if (res.ok) {
        setDestinations((prev) => prev.filter((d) => d.savedId !== dest.savedId));
      }
    } catch {
      // silently fail
    } finally {
      setRemovingId(null);
    }
  };

  const handleShare = async (dest: SavedDestination, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (sharingId) return;
    setSharingId(dest.savedId);
    try {
      // Get or create share URL
      const res = await fetch("/api/trip/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: dest.id }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const shareUrl = data.shareUrl;
      const shareText = `Check out this ${dest.daysAllocated}-day trip to ${dest.name}! 🌍`;

      if (navigator.share) {
        await navigator.share({
          title: `${dest.name} - SnapTrip`,
          text: shareText,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name === "AbortError") return;
    } finally {
      setSharingId(null);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Saved Trips</h1>
          <p className="text-sm text-muted-foreground">
            {destinations.length} {destinations.length === 1 ? "destination" : "destinations"} saved
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          {destinations.length > 0 && (
            <div className="flex items-center rounded-lg border bg-white p-1 shadow-sm">
              <button
                onClick={() => setViewMode("grid")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  viewMode === "grid"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
                Grid
              </button>
              <button
                onClick={() => setViewMode("timeline")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  viewMode === "timeline"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Clock className="h-4 w-4" />
                Timeline
              </button>
            </div>
          )}
          <Link href="/dashboard">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Plan New Trip
            </Button>
          </Link>
        </div>
      </div>

      {destinations.length > 0 && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by destination, country, season, or traveler type"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-[15px] outline-none transition focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto">
              <span className="hidden items-center gap-1 text-[13px] font-semibold text-slate-500 sm:flex">
                <Filter className="h-3.5 w-3.5" />
                Filter
              </span>
              {[
                ["all", "All"],
                ["short", "Short trips"],
                ["weeklong", "7+ days"],
                ["budget", "Under $1.5k"],
                ["premium", "$4k+"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setFilter(value as TripFilter)}
                  className={`shrink-0 rounded-full border px-3 py-2 text-[13px] font-semibold transition ${
                    filter === value
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-3 text-[13px] text-slate-500">
            Showing {filteredDestinations.length} of {destinations.length}. Use this as your trip board: resume, share, remove, or compare ideas.
          </p>
        </div>
      )}

      {fetching ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : destinations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center px-4">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-emerald-50 shadow-sm">
            <MapPin className="h-9 w-9 text-blue-600" />
          </div>
          <h3 className="text-xl font-bold text-slate-800">No saved trips yet</h3>
          <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-slate-500">
            Generate a trip plan and tap <strong>Save</strong> on any destination you love — find them all here.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
            <Link href="/snap-trip">
              <Button size="lg" className="gap-2 bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700">
                <Camera className="h-4 w-4" />
                Snap a Trip
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button size="lg" variant="outline" className="gap-2">
                <Sparkles className="h-4 w-4" />
                Plan from Scratch
              </Button>
            </Link>
            <Link href="/inspire">
              <Button size="lg" variant="outline" className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
                <Mountain className="h-4 w-4" />
                Inspire Me
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-[13px] text-slate-400">Takes 10 seconds · Free to start</p>
        </div>
      ) : filteredDestinations.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-16 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50">
            <Search className="h-6 w-6 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">No trips match that view</h3>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-slate-500">
            Clear the search or try a broader filter. Your saved ideas are still here.
          </p>
          <Button
            className="mt-5"
            variant="outline"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
          >
            Reset filters
          </Button>
        </div>
      ) : viewMode === "grid" ? (
        /* ===== GRID VIEW ===== */
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDestinations.map((dest) => (
            <Link key={dest.savedId} href={`/trips/${dest.id}`}>
              <Card className="group h-full cursor-pointer overflow-hidden border-0 bg-white shadow-sm ring-1 ring-slate-200 transition-all hover:-translate-y-1 hover:shadow-xl hover:ring-blue-200">
                {/* Image */}
                <div className="relative h-56 overflow-hidden bg-slate-100">
                  {dest.imageUrl ? (
                    <Image
                      src={dest.imageUrl}
                      alt={dest.name}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-emerald-50">
                      <MapPin className="h-10 w-10 text-blue-300" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                  {/* Rank badge */}
                  <div className="absolute top-2 left-2">
                    <span className="rounded-full bg-white/90 px-2.5 py-1 text-[13px] font-semibold text-slate-900 backdrop-blur-sm">
                      #{dest.rank} Pick
                    </span>
                  </div>
                  <div className="absolute left-2 top-11">
                    <span className="rounded-full bg-blue-600/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
                      Planning
                    </span>
                  </div>
                  {/* Action buttons */}
                  <div className="absolute top-2 right-2 flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 bg-black/40 hover:bg-black/60 text-white backdrop-blur-sm"
                      onClick={(e) => handleShare(dest, e)}
                      disabled={sharingId === dest.savedId}
                    >
                      {sharingId === dest.savedId ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Share2 className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 bg-black/40 hover:bg-red-600/80 text-white backdrop-blur-sm"
                      onClick={(e) => handleRemove(dest, e)}
                      disabled={removingId === dest.savedId}
                    >
                      {removingId === dest.savedId ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <h3 className="text-2xl font-bold text-white drop-shadow">{dest.name}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-[15px] text-white/85">
                      <MapPin className="h-4 w-4" />
                      {dest.country} · {dest.continent}
                    </p>
                  </div>
                </div>

                <CardContent className="p-5">
                  <div className="grid grid-cols-2 gap-2 text-[15px]">
                    <span className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 font-medium text-slate-700">
                      <Calendar className="h-4 w-4 text-blue-600" />
                      {dest.daysAllocated} days
                    </span>
                    <span className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 font-medium text-slate-700">
                      <DollarSign className="h-4 w-4 text-emerald-600" />
                      ~${dest.estimatedTotal.toLocaleString()}
                    </span>
                  </div>

                  {dest.input && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[13px] text-slate-600 capitalize">
                        {dest.input.season}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[13px] text-slate-600 capitalize">
                        {dest.input.travelerType}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[13px] text-slate-600">
                        From {dest.input.departureCity}
                      </span>
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <p className="text-[13px] text-slate-400">
                      Saved{" "}
                      {new Date(dest.savedAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                    <span className="flex items-center gap-1 text-[13px] font-semibold text-blue-600">
                      View trip <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        /* ===== TIMELINE VIEW ===== */
        <div className="relative">
          {/* Vertical timeline line */}
          <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-slate-200" />

          {Object.entries(groupedTrips).map(([monthYear, trips]) => (
            <div key={monthYear} className="mb-10">
              {/* Month/year label on timeline */}
              <div className="relative flex items-center gap-3 mb-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-100 border-2 border-white shadow-sm z-10">
                  <Calendar className="h-5 w-5 text-blue-600" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">{monthYear}</h3>
                <span className="text-sm text-slate-400">
                  {trips.length} {trips.length === 1 ? "trip" : "trips"}
                </span>
              </div>

              {/* Trip cards for this month */}
              <div className="space-y-4">
                {trips.map((dest) => (
                  <div key={dest.savedId} className="relative flex items-start gap-4 pl-2">
                    {/* Dot on timeline */}
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center z-10">
                      <div className="h-3 w-3 rounded-full bg-violet-400 border-2 border-white shadow-sm" />
                    </div>

                    {/* Trip card */}
                    <Link href={`/trips/${dest.id}`} className="flex-1 min-w-0">
                      <Card className="group overflow-hidden border-0 shadow-sm ring-1 ring-slate-200 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:ring-blue-200 cursor-pointer">
                        <div className="flex flex-col sm:flex-row">
                          {/* Image */}
                          <div className="relative h-40 sm:h-auto sm:w-48 shrink-0 overflow-hidden bg-slate-100">
                            {dest.imageUrl ? (
                              <Image
                                src={dest.imageUrl}
                                alt={dest.name}
                                fill
                                className="object-cover transition-transform duration-700 group-hover:scale-105"
                                sizes="(max-width: 640px) 100vw, 192px"
                              />
                            ) : (
                              <div className="flex h-full min-h-[120px] items-center justify-center bg-gradient-to-br from-blue-50 to-emerald-50">
                                <MapPin className="h-8 w-8 text-blue-300" />
                              </div>
                            )}
                            {/* Rank badge */}
                            <div className="absolute top-2 left-2">
                              <span className="rounded-full bg-white/90 px-2.5 py-1 text-[13px] font-semibold text-slate-900 backdrop-blur-sm">
                                #{dest.rank} Pick
                              </span>
                            </div>
                          </div>

                          {/* Content */}
                          <CardContent className="flex flex-1 flex-col justify-between p-4">
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h4 className="text-lg font-bold text-slate-900">{dest.name}</h4>
                                  <p className="text-[15px] text-muted-foreground">{dest.country} · {dest.continent}</p>
                                </div>
                                {/* Action buttons */}
                                <div className="flex shrink-0 gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-slate-400 hover:text-slate-600"
                                    onClick={(e) => handleShare(dest, e)}
                                    disabled={sharingId === dest.savedId}
                                  >
                                    {sharingId === dest.savedId ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Share2 className="h-4 w-4" />
                                    )}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-slate-400 hover:text-red-500"
                                    onClick={(e) => handleRemove(dest, e)}
                                    disabled={removingId === dest.savedId}
                                  >
                                    {removingId === dest.savedId ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-4 w-4" />
                                    )}
                                  </Button>
                                </div>
                              </div>

                              <div className="mt-2 flex flex-wrap items-center gap-3 text-[15px] text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-3.5 w-3.5" />
                                  {dest.daysAllocated} days
                                </span>
                                <span className="flex items-center gap-1">
                                  <DollarSign className="h-3.5 w-3.5" />
                                  ~${dest.estimatedTotal.toLocaleString()}
                                </span>
                              </div>

                              {dest.input && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[13px] text-slate-600 capitalize">
                                    {dest.input.season}
                                  </span>
                                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[13px] text-slate-600 capitalize">
                                    {dest.input.travelerType}
                                  </span>
                                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[13px] text-slate-600">
                                    From {dest.input.departureCity}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="mt-3 flex items-center justify-between">
                              <p className="text-[13px] text-slate-400">
                                Saved{" "}
                                {new Date(dest.savedAt).toLocaleDateString("en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </p>
                              <span className="flex items-center gap-1 text-[13px] font-semibold text-blue-600 opacity-0 transition-opacity group-hover:opacity-100">
                                View trip <ArrowRight className="h-3 w-3" />
                              </span>
                            </div>
                          </CardContent>
                        </div>
                      </Card>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
