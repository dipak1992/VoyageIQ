"use client";

import { drafts } from "@/lib/browser-privacy";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArrowRight, Brain, Check, Compass, Loader2, MapPin, Plus, Sparkles, Trash2, Umbrella } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

type BucketItem = {
  id: string;
  destination: string;
  reason: string;
  status: "Dreaming" | "Planning" | "Ready";
};

type Preferences = {
  defaultBudget?: number | null;
  travelerType?: string | null;
  preferredPace?: string | null;
  interests?: string[];
};

const STARTER_IDEAS = [
  { destination: "Nepal", reason: "Trekking season, teahouses, altitude-aware routes", status: "Ready" as const },
  { destination: "Japan", reason: "Food, culture, rail routes, seasonal cities", status: "Dreaming" as const },
  { destination: "Portugal", reason: "Coastal cities, value, short-hop planning", status: "Dreaming" as const },
];

export default function BucketListPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<BucketItem[]>(() => {
    if (typeof window === "undefined") return [];
    const stored = drafts.get("snaptrip_bucket_list");
    if (!stored) return [];
    try {
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [destination, setDestination] = useState("");
  const [reason, setReason] = useState("");
  const [prefs, setPrefs] = useState<Preferences | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/auth/login?redirect=/bucket-list");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/user/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setPrefs(data?.preferences ?? null))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    drafts.set("snaptrip_bucket_list", JSON.stringify(items));
  }, [items, user]);

  const personalizedIdeas = useMemo(() => {
    const interests = prefs?.interests?.join(" ").toLowerCase() ?? "";
    if (interests.includes("adventure") || interests.includes("nature")) return STARTER_IDEAS;
    if (interests.includes("food")) {
      return [
        { destination: "Japan", reason: "Food-first itinerary with rail-friendly cities", status: "Ready" as const },
        { destination: "Italy", reason: "Regional dining, cities, coast, and slower pace", status: "Dreaming" as const },
        { destination: "Thailand", reason: "Street food, islands, temples, and strong budget fit", status: "Dreaming" as const },
      ];
    }
    return STARTER_IDEAS;
  }, [prefs]);

  const addItem = (nextDestination = destination, nextReason = reason || "Saved from my travel ideas") => {
    const trimmed = nextDestination.trim();
    if (!trimmed) return;
    setItems((current) => [
      {
        id: `${Date.now()}-${trimmed}`,
        destination: trimmed,
        reason: nextReason.trim(),
        status: "Dreaming",
      },
      ...current,
    ]);
    setDestination("");
    setReason("");
  };

  const updateStatus = (id: string, status: BucketItem["status"]) => {
    setItems((current) => current.map((item) => item.id === id ? { ...item, status } : item));
  };

  const removeItem = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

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
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-sm font-bold text-blue-700">
            <Archive className="h-4 w-4" />
            Bucket list planner
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Turn dream trips into a planning queue</h1>
          <p className="text-sm">This list stays in this tab until refresh or sign-out.</p>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
            Keep destination ideas, seasonal timing, travel memory, and next planning actions in one lightweight board.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 py-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-extrabold text-slate-950">Add a place</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <input
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Destination"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why it belongs on the list"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <Button onClick={() => addItem()} className="bg-blue-600 hover:bg-blue-700">
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                <Compass className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-2xl font-extrabold text-slate-950">No bucket-list trips yet</h2>
              <p className="mx-auto mt-2 max-w-xl text-base leading-relaxed text-slate-600">
                Add a destination manually or start from one of SnapTrip&apos;s personalized suggestions.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((item) => (
                <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
                        <MapPin className="h-5 w-5 text-blue-700" />
                        {item.destination}
                      </p>
                      <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{item.reason}</p>
                    </div>
                    <button onClick={() => removeItem(item.id)} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {(["Dreaming", "Planning", "Ready"] as const).map((status) => (
                      <button
                        key={status}
                        onClick={() => updateStatus(item.id, status)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                          item.status === status
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
                        }`}
                      >
                        {item.status === status && <Check className="mr-1 inline h-3 w-3" />}
                        {status}
                      </button>
                    ))}
                  </div>

                  <Link href={`/plan/${encodeURIComponent(item.destination.toLowerCase())}`} className="mt-4 inline-flex items-center text-sm font-bold text-blue-700 hover:text-blue-800">
                    Plan this trip
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
              <Brain className="h-5 w-5 text-violet-700" />
              Based on your style
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
              {prefs?.travelerType ? `${prefs.travelerType} mode` : "Traveler mode"} · {prefs?.preferredPace || "balanced"} pace · {prefs?.defaultBudget ? `Preferred budget $${prefs.defaultBudget.toLocaleString()}` : "Budget not set"}
            </p>
            <Link href="/account#travel-preferences">
              <Button variant="outline" className="mt-4 w-full bg-white">
                Edit travel memory
              </Button>
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
              <Sparkles className="h-5 w-5 text-blue-700" />
              Smart suggestions
            </h2>
            <div className="mt-4 space-y-3">
              {personalizedIdeas.map((idea) => (
                <button
                  key={idea.destination}
                  onClick={() => addItem(idea.destination, idea.reason)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-blue-200 hover:bg-white"
                >
                  <p className="font-bold text-slate-950">{idea.destination}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{idea.reason}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
              <Umbrella className="h-5 w-5 text-amber-700" />
              Season alert idea
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
              SnapTrip can turn bucket-list places into monthly season alerts, weekend prompts, and budget-fit ideas.
            </p>
            <Link href="/notifications?type=bucket">
              <Button variant="outline" className="mt-4 w-full border-amber-200 bg-white text-amber-700">
                View alerts
              </Button>
            </Link>
          </div>
        </aside>
      </section>
    </div>
  );
}
