"use client";

import { useEffect, useState, useCallback } from "react";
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

export default function TripsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [destinations, setDestinations] = useState<SavedDestination[]>([]);
  const [fetching, setFetching] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);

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
        <Link href="/dashboard">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Plan New Trip
          </Button>
        </Link>
      </div>

      {fetching ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : destinations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center px-4">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-blue-50 to-emerald-50 text-4xl">
            🗺️
          </div>
          <h3 className="text-xl font-bold text-slate-800">No saved trips yet</h3>
          <p className="mt-2 max-w-sm text-sm text-slate-500">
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
            <Link href="/nepal">
              <Button size="lg" variant="outline" className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50">
                🏔️ Himalayan Treks
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-xs text-slate-400">Takes 10 seconds · Free to start</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {destinations.map((dest) => (
            <Link key={dest.savedId} href={`/trips/${dest.id}`}>
              <Card className="group overflow-hidden transition-all hover:shadow-lg hover:-translate-y-0.5 cursor-pointer h-full">
                {/* Image */}
                <div className="relative h-44 overflow-hidden bg-slate-100">
                  {dest.imageUrl ? (
                    <Image
                      src={dest.imageUrl}
                      alt={dest.name}
                      fill
                      className="object-cover transition-transform group-hover:scale-105"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <MapPin className="h-10 w-10 text-slate-300" />
                    </div>
                  )}
                  {/* Rank badge */}
                  <div className="absolute top-2 left-2">
                    <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                      #{dest.rank} Pick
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
                </div>

                <CardContent className="p-4">
                  <h3 className="text-lg font-bold">{dest.name}</h3>
                  <p className="text-sm text-muted-foreground">{dest.country} · {dest.continent}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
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
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 capitalize">
                        {dest.input.season}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 capitalize">
                        {dest.input.travelerType}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                        From {dest.input.departureCity}
                      </span>
                    </div>
                  )}

                  <p className="mt-3 text-xs text-slate-400">
                    Saved{" "}
                    {new Date(dest.savedAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
