"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BarChart3, Crown, Loader2, PiggyBank, TrendingDown, WalletCards } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

type SavedTrip = {
  id: string;
  name: string;
  country: string;
  daysAllocated: number;
  estimatedTotal: number;
  input?: {
    budget?: number;
    currency?: string;
    travelerType?: string;
    season?: string;
  } | null;
};

function formatMoney(value: number) {
  return `$${Math.round(value).toLocaleString()}`;
}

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

  const insights = useMemo(() => {
    const total = trips.reduce((sum, trip) => sum + trip.estimatedTotal, 0);
    const totalDays = trips.reduce((sum, trip) => sum + trip.daysAllocated, 0);
    const sorted = [...trips].sort((a, b) => a.estimatedTotal - b.estimatedTotal);
    const withBudget = trips.filter((trip) => typeof trip.input?.budget === "number");
    const overBudget = withBudget.filter((trip) => trip.input?.budget && trip.estimatedTotal > trip.input.budget);
    return {
      total,
      avgPerDay: totalDays ? total / totalDays : 0,
      cheapest: sorted[0],
      highest: sorted[sorted.length - 1],
      overBudget,
      withBudget,
    };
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
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700">
            <WalletCards className="h-4 w-4" />
            Budget intelligence
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Budget insights</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
            Compare saved plans by total cost, daily pace, budget fit, and cheaper alternatives without changing planner logic.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        {loadingTrips ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-500">
            <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
            Loading budget insights...
          </div>
        ) : trips.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
              <PiggyBank className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-slate-950">No budget history yet</h2>
            <p className="mx-auto mt-2 max-w-xl text-base leading-relaxed text-slate-600">
              Generate one trip to unlock budget insights, cost/day comparisons, and cheaper recreations.
            </p>
            <Link href="/snap-trip">
              <Button className="mt-6 bg-blue-600 hover:bg-blue-700">
                Generate one trip
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-4">
              {[
                { label: "Saved trip value", value: formatMoney(insights.total), icon: WalletCards },
                { label: "Average cost/day", value: formatMoney(insights.avgPerDay), icon: BarChart3 },
                { label: "Cheapest plan", value: insights.cheapest ? formatMoney(insights.cheapest.estimatedTotal) : "$0", icon: TrendingDown },
                { label: "Over budget", value: String(insights.overBudget.length), icon: PiggyBank },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <Icon className="mb-4 h-5 w-5 text-blue-700" />
                  <p className="text-2xl font-extrabold text-slate-950">{value}</p>
                  <p className="mt-1 text-sm font-medium text-slate-500">{label}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-xl font-extrabold text-slate-950">Saved trip budget board</h2>
                <div className="mt-4 space-y-3">
                  {trips.map((trip) => {
                    const target = trip.input?.budget;
                    const percent = target ? Math.min(140, Math.round((trip.estimatedTotal / target) * 100)) : 0;
                    const over = !!target && trip.estimatedTotal > target;
                    return (
                      <Link key={trip.id} href={`/trips/${trip.id}`}>
                        <div className="rounded-xl border border-slate-200 p-4 transition hover:border-blue-200 hover:bg-slate-50">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p className="font-extrabold text-slate-950">{trip.name}</p>
                              <p className="mt-1 text-sm text-slate-500">{trip.country} · {trip.daysAllocated} days · {formatMoney(trip.estimatedTotal)}</p>
                            </div>
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${over ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                              {target ? `${percent}% of target` : "No target"}
                            </span>
                          </div>
                          {target && (
                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                              <div className={`h-full rounded-full ${over ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, percent)}%` }} />
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <aside className="space-y-5">
                <div className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
                    <Crown className="h-5 w-5 text-violet-700" />
                    Advanced budget breakdown
                  </h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
                    Pro unlocks accommodation, food, transport, activities, and cheaper/luxury regenerations.
                  </p>
                  <Link href="/pricing?checkout=pro_monthly&feature=budget_insights">
                    <Button className="mt-4 w-full bg-violet-700 hover:bg-violet-800">
                      Make this trip cheaper
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-lg font-extrabold text-slate-950">Best budget move</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
                    {insights.overBudget[0]
                      ? `${insights.overBudget[0].name} is the first plan to recreate cheaper.`
                      : insights.cheapest
                        ? `${insights.cheapest.name} is currently your most efficient saved plan.`
                        : "Save a trip with a target budget to get a smart recommendation."}
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
