"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Loader2, Share2, Sparkles, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

type SavedTrip = {
  id: string;
  name: string;
  country: string;
  imageUrl: string | null;
  daysAllocated: number;
  estimatedTotal: number;
  shareId?: string | null;
  savedAt?: string;
};

export default function SharedTripsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);

  useEffect(() => {
    if (!loading && !user) router.replace("/auth/login?redirect=/shared");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/trip/list")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setTrips(Array.isArray(data) ? data : []))
      .catch(() => setTrips([]))
      .finally(() => setLoadingTrips(false));
  }, [user]);

  const sharedTrips = useMemo(() => trips.filter((trip) => !!trip.shareId), [trips]);
  const suggestedTrips = useMemo(() => trips.filter((trip) => !trip.shareId).slice(0, 3), [trips]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-slate-50">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
            <Users className="h-4 w-4" />
            Shared planning
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Shared trips</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
            A persistent planning area for trip links, collaborators, public previews, and travel partner handoffs.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        {loadingTrips ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-500">
            <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
            Loading shared trips...
          </div>
        ) : sharedTrips.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {sharedTrips.map((trip) => (
              <Link key={trip.id} href={`/trips/${trip.id}`}>
                <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="relative h-44 bg-slate-200">
                    {trip.imageUrl ? (
                      <Image src={trip.imageUrl} alt={trip.name} fill className="object-cover" sizes="(min-width: 1024px) 33vw, 50vw" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-400">
                        <Share2 className="h-9 w-9" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-emerald-700 shadow-sm">Shared</span>
                  </div>
                  <div className="p-4">
                    <h2 className="text-lg font-extrabold text-slate-950">{trip.name}</h2>
                    <p className="mt-1 text-sm text-slate-500">{trip.country} · {trip.daysAllocated} days · ~${trip.estimatedTotal.toLocaleString()}</p>
                    <p className="mt-3 text-sm font-bold text-blue-700">Open shared planning space</p>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Users className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-slate-950">No shared trips yet</h2>
            <p className="mx-auto mt-2 max-w-xl text-base leading-relaxed text-slate-600">
              Invite a travel partner from any trip detail page to plan together, review an itinerary, or share a public preview.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/trips">
                <Button className="w-full bg-blue-600 hover:bg-blue-700 sm:w-auto">
                  Pick a saved trip
                </Button>
              </Link>
              <Link href="/snap-trip">
                <Button variant="outline" className="w-full bg-white sm:w-auto">
                  Snap a new idea
                </Button>
              </Link>
            </div>
          </div>
        )}

        {suggestedTrips.length > 0 && (
          <div className="mt-8 rounded-2xl border border-violet-200 bg-violet-50 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
                  <Sparkles className="h-5 w-5 text-violet-700" />
                  Collaboration roles are Pro
                </h2>
                <p className="mt-1 text-[15px] text-slate-600">
                  Add editor/viewer roles, shared planning notes, and smoother group decisions.
                </p>
              </div>
              <Link href="/pricing?checkout=pro_monthly&feature=collaboration">
                <Button variant="outline" className="border-violet-200 bg-white text-violet-700">
                  <Copy className="mr-2 h-4 w-4" />
                  Export share-ready itinerary
                </Button>
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
