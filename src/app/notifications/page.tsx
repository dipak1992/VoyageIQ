"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CalendarDays, ClipboardCheck, Loader2, PlaneTakeoff, Settings2, Share2, Sparkles, WalletCards } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

type SavedTrip = {
  id: string;
  name: string;
  country: string;
  daysAllocated: number;
  estimatedTotal: number;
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
    const latest = trips[0];
    const overBudget = trips.find((trip) => trip.input?.budget && trip.estimatedTotal > trip.input.budget * 1.1);
    const sharedCount = trips.filter((trip) => !!trip.shareId).length;

    return [
      {
        icon: ClipboardCheck,
        title: latest ? `${latest.name} readiness checklist is open` : "Trip readiness starts with your first saved plan",
        text: latest
          ? "Review flights, stays, visa, packing, bookings, and share/export steps before you travel."
          : "Generate or save a trip to unlock trip-specific reminders.",
        href: latest ? `/trips/${latest.id}` : "/snap-trip",
        tag: latest ? "Action" : "Setup",
      },
      {
        icon: WalletCards,
        title: overBudget ? `${overBudget.name} is trending over budget` : "Budget insights are waiting",
        text: overBudget
          ? `This plan is estimated around $${overBudget.estimatedTotal.toLocaleString()}, above the $${overBudget.input?.budget?.toLocaleString()} target.`
          : "Save a trip with a budget to unlock cost/day, cheaper recreations, and advanced Pro comparisons.",
        href: "/budget",
        tag: "Budget",
      },
      {
        icon: CalendarDays,
        title: "Weekly smart ideas",
        text: "Weekend escapes, seasonal prompts, bucket-list reminders, and destinations that now fit your budget.",
        href: "/dashboard",
        tag: "Retention",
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
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-slate-50">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-sm font-bold text-blue-700">
            <Bell className="h-4 w-4" />
            Dashboard inbox
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Alerts worth checking</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
            Your reminders, budget signals, seasonal prompts, and shared-trip updates in one calm place.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 py-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {loadingTrips ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-500">
              <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
              Loading inbox...
            </div>
          ) : (
            inbox.map(({ icon: Icon, title, text, href, tag }) => (
              <Link key={title} href={href}>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                  <div className="flex gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-extrabold text-slate-950">{title}</h2>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">{tag}</span>
                      </div>
                      <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{text}</p>
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
              <Settings2 className="h-5 w-5 text-slate-500" />
              Alert controls
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
              Enable season alerts, trip countdowns, saved-trip updates, and budget-fit ideas from your travel memory.
            </p>
            <Link href="/account#travel-preferences">
              <Button className="mt-4 w-full bg-blue-600 hover:bg-blue-700">
                Tune travel memory
              </Button>
            </Link>
          </div>

          <div className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
              <Sparkles className="h-5 w-5 text-violet-700" />
              Smart alerts are Pro
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
              Get cheaper-trip alerts, advanced budget shifts, and collaborator updates across saved plans.
            </p>
            <Link href="/pricing?checkout=pro_monthly&feature=smart_alerts">
              <Button variant="outline" className="mt-4 w-full border-violet-200 bg-white text-violet-700">
                Make this trip cheaper
              </Button>
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
              <PlaneTakeoff className="h-5 w-5 text-slate-500" />
              Empty inbox states
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
              No notifications should feel like a dead end. SnapTrip turns empty states into clear next actions.
            </p>
          </div>
        </aside>
      </section>
    </main>
  );
}
