"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { TripResponse } from "@/types/trip";

export default function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [trip, setTrip] = useState<TripResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
      return;
    }
    if (!user) return;

    async function fetchTrip() {
      try {
        const res = await fetch(`/api/trip/${id}`);
        if (!res.ok) {
          setError("Trip not found");
          return;
        }
        const data = await res.json();
        setTrip(data);
      } catch {
        setError("Failed to load trip");
      } finally {
        setLoading(false);
      }
    }
    fetchTrip();
  }, [id, user, authLoading, router]);

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 text-center">
        <p className="text-lg text-slate-600">{error || "Trip not found"}</p>
        <Link href="/trips" className="mt-4 inline-block">
          <Button variant="outline">Back to My Trips</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link
        href="/trips"
        className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Trips
      </Link>

      <h1 className="mb-3 text-3xl font-bold tracking-tight text-slate-950">
        {trip.destinations.map((d) => d.name).join(" → ")}
      </h1>
      <p className="mb-8 text-base text-slate-600">
        {trip.input.days} days · {trip.input.currency}{" "}
        {trip.input.budget.toLocaleString()} budget · {trip.input.season} ·{" "}
        {trip.input.travelerType}
      </p>

      <div className="space-y-8">
        {trip.destinations.map((dest) => (
          <div
            key={dest.destinationSlug}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  #{dest.rank} {dest.name}, {dest.country}
                </h2>
                <p className="text-base text-slate-500">
                  {dest.daysAllocated} days · {dest.continent}
                </p>
              </div>
              <div className="text-right">
                <p className="text-base font-semibold text-blue-600">
                  Score: {(dest.scores.tripFitScore * 100).toFixed(0)}%
                </p>
                <p className="text-[13px] text-slate-500">
                  Est. ${dest.estimatedTotal.realistic.toLocaleString()}
                </p>
              </div>
            </div>

            <p className="mb-5 text-base leading-relaxed text-slate-600">
              {dest.whyThisDestination}
            </p>

            {/* Itinerary summary */}
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-slate-700">
                Itinerary
              </h3>
              {dest.itinerary.map((day) => (
                <div
                  key={day.dayNumber}
                  className="rounded-xl bg-slate-50 p-4"
                >
                  <p className="text-base font-medium text-slate-800">
                    Day {day.dayNumber}: {day.theme}
                  </p>
                  <p className="mt-1 text-[15px] leading-relaxed text-slate-500">{day.summary}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
