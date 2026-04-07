"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Compass,
  Loader2,
  Plus,
  Calendar,
  DollarSign,
  MapPin,
  ArrowRight,
  Bookmark,
  Trash2,
} from "lucide-react";
import Link from "next/link";

interface TripSummary {
  id: string;
  savedId: string;
  status: string;
  version: number;
  createdAt: string;
  savedAt: string;
  title: string | null;
  notes: string | null;
  input: {
    budget: number;
    currency: string;
    days: number;
    travelerType: string;
    season: string;
    departureCity: string;
    destinationCountry: string | null;
  } | null;
  destinations: {
    name: string;
    country: string;
    imageUrl: string | null;
    rank: number;
  }[];
}

export default function TripsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [fetching, setFetching] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchTrips = useCallback(async () => {
    try {
      const res = await fetch("/api/trip/list");
      if (res.ok) {
        const data = await res.json();
        setTrips(data);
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

  const handleRemove = async (tripId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setRemovingId(tripId);
    try {
      const res = await fetch("/api/trip/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId }),
      });
      if (res.ok) {
        setTrips((prev) => prev.filter((t) => t.id !== tripId));
      }
    } catch {
      // silently fail
    } finally {
      setRemovingId(null);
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
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Saved Trips</h1>
          <p className="text-sm text-muted-foreground">
            {trips.length} {trips.length === 1 ? "trip" : "trips"} saved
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
      ) : trips.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center p-12 text-center">
            <Bookmark className="mb-4 h-12 w-12 text-muted-foreground/50" />
            <h3 className="text-lg font-semibold">No saved trips yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Generate a trip and click &quot;Save Trip&quot; to keep it here.
            </p>
            <Link href="/dashboard" className="mt-4">
              <Button variant="outline">
                <Compass className="mr-2 h-4 w-4" />
                Start Planning
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {trips.map((trip) => (
            <Link key={trip.id} href={`/trips/${trip.id}`}>
              <Card className="transition-all hover:shadow-lg hover:-translate-y-0.5 cursor-pointer">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      {/* Destination country badge */}
                      {trip.input?.destinationCountry && (
                        <span className="mb-2 inline-block rounded-full bg-primary/10 px-3 py-0.5 text-xs font-medium text-primary">
                          {trip.input.destinationCountry}
                        </span>
                      )}

                      <h3 className="text-lg font-bold text-slate-900">
                        {trip.destinations.length > 0
                          ? trip.destinations
                              .map((d) => d.name)
                              .join(" → ")
                          : "Trip Plan"}
                      </h3>

                      {trip.input && (
                        <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-500">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {trip.input.days} days
                          </span>
                          <span className="flex items-center gap-1">
                            <DollarSign className="h-3.5 w-3.5" />
                            {trip.input.currency}{" "}
                            {trip.input.budget.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            From {trip.input.departureCity}
                          </span>
                          <span className="capitalize">
                            {trip.input.season} · {trip.input.travelerType}
                          </span>
                        </div>
                      )}

                      <p className="mt-2 text-xs text-slate-400">
                        Saved{" "}
                        {new Date(trip.savedAt).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={(e) => handleRemove(trip.id, e)}
                        disabled={removingId === trip.id}
                      >
                        {removingId === trip.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                      <ArrowRight className="h-5 w-5 text-slate-300" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
