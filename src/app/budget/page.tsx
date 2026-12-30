"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, WalletCards } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

type SavedTrip = {
  id: string;
  name: string;
  country: string;
  daysAllocated: number;
  estimate: string;
  overBudget?: boolean;
};

export default function BudgetInsightsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);

  useEffect(() => {
    if (!loading && !user) router.replace("/auth/login?redirect=/budget");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/trip/list")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setTrips(Array.isArray(data) ? data : []))
      .catch(() => setTrips([]))
      .finally(() => setLoadingTrips(false));
  }, [user]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-slate-50">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700">
            <WalletCards className="h-4 w-4" />
            Budget intelligence
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Budget insights</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
            Each range covers the selected expenses across all stops. Partial amounts leave out missing prices.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        {loadingTrips ? <Loader2 className="animate-spin" /> : !trips.length ?
          <Link href="/plan/surprise">Plan and save a trip to see its budget here</Link> :
          Array.from(new Map(trips.map(t => [t.id, t])).values()).map(t =>
            <Link key={t.id} href={`/trips/${t.id}`} className="mb-3 block rounded-xl border bg-white p-5">
              <h2 className="font-bold">Trip including {t.name}</h2>
              <p>{t.overBudget && "Over budget · "}{t.estimate}</p>
              <p className="text-sm underline">Review party, expense scope and missing costs</p>
            </Link>)}
      </section>
    </div>
  );
}
