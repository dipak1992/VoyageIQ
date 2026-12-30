"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Share2, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

type SavedTrip = {
  id: string;
  name: string;
  country: string;
  imageUrl: string | null;
  daysAllocated: number;
  estimate: string;
  isOwner: boolean;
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

  const sharedTrips = useMemo(() => trips.filter((trip) => !!trip.shareId || !trip.isOwner), [trips]);
  if (loading || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-sea" />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-paper">
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
            <Users className="h-4 w-4" />
            Shared planning
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Shared trips</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-2">
            A persistent planning area for trip links, collaborators, public previews, and travel partner handoffs.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        {loadingTrips ? (
          <div className="rounded-2xl border border-line bg-white p-6 text-ink-2">
            <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
            Loading shared trips...
          </div>
        ) : sharedTrips.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {sharedTrips.map((trip) => (
              <Link key={trip.id} href={`/trips/${trip.id}`}>
                <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="relative h-44 bg-slate-200">
                    {trip.imageUrl ? (
                      <Image src={trip.imageUrl.startsWith("/art/")?trip.imageUrl:"/art/river.svg"} alt={trip.name} fill className="object-cover" sizes="(min-width: 1024px) 33vw, 50vw" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-400">
                        <Share2 className="h-9 w-9" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-emerald-700 shadow-sm">Shared</span>
                  </div>
                  <div className="p-4">
                    <h2 className="text-lg font-extrabold text-ink">{trip.name}</h2>
                    <p className="mt-1 text-sm text-ink-2">{trip.country} · {trip.daysAllocated} days · {trip.estimate}</p>
                    <p className="mt-3 text-sm font-bold text-sea">Open shared planning space</p>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Users className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-ink">No shared trips yet</h2>
            <p className="mx-auto mt-2 max-w-xl text-base leading-relaxed text-ink-2">
              Share a read-only link from a trip you own. Review or revoke a shared link in Details.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/trips">
                <Button className="w-full bg-sea hover:bg-sea-deep sm:w-auto">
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

      </section>
    </div>
  );
}
