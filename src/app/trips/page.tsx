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
  Search,
  Filter,
  X,
  Archive,
  GitCompare,
  CopyPlus,
  TrendingDown,
  Crown,
  Globe,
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
type TripFilter = "all" | "saved" | "shared" | "published" | "upcoming" | "archived";
type SortMode = "recent" | "cheapest" | "highestFit" | "longest" | "shortest";
type TripStatus = "Idea" | "Planning" | "Ready" | "Booked" | "Past";

function getTripStatus(dest: SavedDestination): TripStatus {
  if (dest.daysAllocated <= 3) return "Idea";
  if (dest.shareId) return "Ready";
  if (dest.input?.season === "winter") return "Booked";
  if (new Date(dest.savedAt).getTime() < Date.now() - 90 * 86400000) return "Past";
  return "Planning";
}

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
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [archivedIds, setArchivedIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const filteredDestinations = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = destinations.filter((dest) => {
      const archived = archivedIds.includes(dest.savedId);
      const matchesQuery =
        !q ||
        dest.name.toLowerCase().includes(q) ||
        dest.country.toLowerCase().includes(q) ||
        dest.continent.toLowerCase().includes(q) ||
        dest.input?.travelerType.toLowerCase().includes(q) ||
        dest.input?.season.toLowerCase().includes(q);

      const matchesFilter =
        filter === "all" ||
        (filter === "saved" && !archived) ||
        (filter === "shared" && !!dest.shareId) ||
        (filter === "published" && !!dest.shareId) ||
        (filter === "upcoming" && getTripStatus(dest) !== "Past" && !archived) ||
        (filter === "archived" && archived);

      return matchesQuery && matchesFilter && (filter === "archived" || !archived);
    });

    return filtered.sort((a, b) => {
      if (sortMode === "cheapest") return a.estimatedTotal - b.estimatedTotal;
      if (sortMode === "longest") return b.daysAllocated - a.daysAllocated;
      if (sortMode === "shortest") return a.daysAllocated - b.daysAllocated;
      if (sortMode === "highestFit") return a.rank - b.rank;
      return new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
    });
  }, [archivedIds, destinations, filter, query, sortMode]);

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

  const handleArchive = (dest: SavedDestination, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setArchivedIds((prev) =>
      prev.includes(dest.savedId)
        ? prev.filter((id) => id !== dest.savedId)
        : [...prev, dest.savedId]
    );
    setCompareIds((prev) => prev.filter((id) => id !== dest.savedId));
  };

  const handleCompareToggle = (dest: SavedDestination, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCompareIds((prev) => {
      if (prev.includes(dest.savedId)) return prev.filter((id) => id !== dest.savedId);
      return [...prev, dest.savedId].slice(-3);
    });
  };

  const handleDuplicate = async (dest: SavedDestination, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (duplicatingId) return;
    setDuplicatingId(dest.savedId);
    try {
      const res = await fetch("/api/trip/duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: dest.id }),
      });
      if (res.ok) fetchTrips();
    } finally {
      setDuplicatingId(null);
    }
  };

  const comparedTrips = compareIds
    .map((id) => destinations.find((dest) => dest.savedId === id))
    .filter((dest): dest is SavedDestination => !!dest);

  if (loading || !user) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-32">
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
                ["saved", "Saved"],
                ["shared", "Shared"],
                ["published", "Published"],
                ["upcoming", "Upcoming"],
                ["archived", "Archived"],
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
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-slate-500">
              Showing {filteredDestinations.length} of {destinations.length}. Use this as your trip board: resume, compare, share, duplicate, or archive ideas.
            </p>
            <label className="flex items-center gap-2 text-[13px] font-semibold text-slate-600">
              Sort
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[13px] outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
              >
                <option value="recent">Recently saved</option>
                <option value="cheapest">Cheapest</option>
                <option value="highestFit">Highest fit</option>
                <option value="longest">Longest</option>
                <option value="shortest">Shortest</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {fetching ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : destinations.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h3 className="text-2xl font-extrabold text-slate-900">Start your travel board</h3>
          <p className="mx-auto mt-2 max-w-lg text-[15px] leading-relaxed text-slate-500">
            Save one trip to unlock reminders, comparison, readiness checklists, and budget insights.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { icon: Camera, title: "Snap from photo", desc: "Turn a screenshot or camera-roll image into a plan.", href: "/snap-trip" },
              { icon: Globe, title: "Plan by country", desc: "Pick a destination and use your saved preferences.", href: "/dashboard#plan-section" },
              { icon: Sparkles, title: "Surprise me", desc: "Let AI suggest three ideas based on budget and dates.", href: "/inspire" },
            ].map(({ icon: Icon, title, desc, href }) => (
              <Link key={title} href={href}>
                <div className="h-full rounded-2xl border border-slate-200 p-5 text-left transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                  <Icon className="mb-4 h-6 w-6 text-blue-700" />
                  <h4 className="font-bold text-slate-950">{title}</h4>
                  <p className="mt-2 text-[14px] leading-relaxed text-slate-500">{desc}</p>
                </div>
              </Link>
            ))}
          </div>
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
                      {getTripStatus(dest)}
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
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      onClick={(e) => handleCompareToggle(dest, e)}
                      className={`rounded-lg border px-2 py-2 text-[12px] font-bold transition ${
                        compareIds.includes(dest.savedId)
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 text-slate-600 hover:border-blue-200 hover:text-blue-700"
                      }`}
                    >
                      <GitCompare className="mr-1 inline h-3.5 w-3.5" />
                      Compare
                    </button>
                    <button
                      onClick={(e) => handleDuplicate(dest, e)}
                      className="rounded-lg border border-slate-200 px-2 py-2 text-[12px] font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-700"
                    >
                      {duplicatingId === dest.savedId ? <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" /> : <CopyPlus className="mr-1 inline h-3.5 w-3.5" />}
                      Duplicate
                    </button>
                    <Link href="/pricing?checkout=pro_monthly&feature=make_cheaper" onClick={(e) => e.stopPropagation()} className="rounded-lg border border-violet-200 px-2 py-2 text-center text-[12px] font-bold text-violet-700 transition hover:bg-violet-50">
                      <TrendingDown className="mr-1 inline h-3.5 w-3.5" />
                      Make cheaper
                    </Link>
                    <button
                      onClick={(e) => handleArchive(dest, e)}
                      className="rounded-lg border border-slate-200 px-2 py-2 text-[12px] font-bold text-slate-600 transition hover:border-amber-200 hover:text-amber-700"
                    >
                      <Archive className="mr-1 inline h-3.5 w-3.5" />
                      Archive
                    </button>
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

      {destinations.length > 0 && (
        <div className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-2xl backdrop-blur sm:bottom-6">
          {comparedTrips.length === 0 ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold text-slate-950">Compare trips</p>
                <p className="text-[14px] text-slate-500">Pick 2 saved trips to compare cost, fit, pace, and travel ease.</p>
              </div>
              <Link href="/pricing?checkout=pro_monthly&feature=compare_trips">
                <Button variant="outline" className="w-full sm:w-auto">
                  <Crown className="mr-2 h-4 w-4" />
                  Compare side by side
                </Button>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-bold text-slate-950">{comparedTrips.length}/3 selected for compare</p>
                <p className="truncate text-[14px] text-slate-500">
                  {comparedTrips.map((trip) => trip.name).join(" vs ")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setCompareIds([])}>
                  Clear
                </Button>
                <Link href="/pricing?checkout=pro_monthly&feature=compare_trips">
                  <Button className="bg-blue-600 hover:bg-blue-700">
                    Compare these trips
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
