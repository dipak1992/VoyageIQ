"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ClipboardCheck, Loader2, Share2, WalletCards } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";


type SavedTrip = {
  current:boolean; isOwner:boolean; sample?:boolean;
  id: string;
  name: string;
  country: string;
  daysAllocated: number;
  estimate: string; overBudget?: boolean;
  shareId?: string | null;
  savedAt?: string;
  input?: {
    budget?: number;
    departureCity?: string;
    season?: string;
    travelerType?: string;
  } | null;
};

export default function NotificationsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);

  useEffect(() => {
    if (!loading && !user) router.replace("/auth/login?redirect=/notifications");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/trip/list")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setTrips(Array.isArray(data) ? data : []))
      .catch(() => setTrips([]))
      .finally(() => setLoadingTrips(false));
  }, [user]);

  const inbox = useMemo(() => {
    const owned = trips.filter(t=>t.isOwner && t.current && !t.sample);
    const latest = owned[0];
    const overBudget = owned.find(trip => trip.overBudget);
    const sharedCount = new Set(trips.filter(t=>t.shareId || !t.isOwner).map(t=>t.id)).size;

    return [
      {
        icon: ClipboardCheck,
        title: latest ? `${latest.name} readiness checklist is open` : "Trip readiness starts with your first saved plan",
        text: latest
          ? "Review flights, stays, visa, packing, bookings, and share/export steps before you travel."
          : "Save a trip to review your travel checklist.",
        href: latest ? `/trips/${latest.id}?view=details` : "/plan/check",
        tag: latest ? "Action" : "Setup",
      },
      {
        icon: WalletCards,
        title: overBudget ? `${overBudget.name} is over budget` : "Budget insights are waiting",
        text: overBudget
          ? `Review the whole trip and missing costs. ${overBudget.estimate}`
          : "Save a trip to review its estimate and assumptions.",
        href: overBudget ? "/trips/"+overBudget.id+"?view=budget" : "/tools",
        tag: "Budget",
      },
      {
        icon: Share2,
        title: sharedCount ? `${sharedCount} shared trip ${sharedCount === 1 ? "space" : "spaces"}` : "No shared-trip activity yet",
        text: sharedCount ? "Open shared planning spaces and continue collaborating." : "Invite a travel partner from any trip detail page.",
        href: "/shared",
        tag: "Shared",
      },
    ];
  }, [trips]);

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
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-sunk px-3 py-1 text-sm font-bold text-sea">
            <Bell className="h-4 w-4" />
            My Trips
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Trip reminders</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-2">
            Review your saved plans, costs and shared links here.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 py-8 ">
        <div className="space-y-4">
          {loadingTrips ? (
            <div className="rounded-2xl border border-line bg-white p-6 text-ink-2">
              <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
              Loading inbox...
            </div>
          ) : (
            inbox.map(({ icon: Icon, title, text, href, tag }) => (
              <Link key={title} href={href}>
                <div className="rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                  <div className="flex gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sunk text-sea">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-extrabold text-ink">{title}</h2>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-ink-2">{tag}</span>
                      </div>
                      <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{text}</p>
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>

      </section>
    </div>
  );
}
