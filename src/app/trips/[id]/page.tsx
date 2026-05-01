"use client";

import { useEffect, useMemo, useRef, useState, use, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import {
  ArrowLeft,
  AlertTriangle,
  Bus,
  Camera,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CopyPlus,
  Crown,
  Download,
  Edit3,
  FileText,
  Clock,
  CloudSun,
  DollarSign,
  Hotel,
  Luggage,
  Loader2,
  MapPin,
  Plane,
  RefreshCw,
  Route,
  Send,
  Share2,
  ShieldCheck,
  Star,
  Utensils,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { getContinentImage } from "@/lib/unsplash";
import { downloadTripPDF } from "@/lib/pdf";
import type { DestinationResult, ItineraryItem, SmartRewriteType, TripResponse } from "@/types/trip";

const itemIcon: Record<ItineraryItem["type"], typeof Camera> = {
  activity: Camera,
  meal: Utensils,
  transport: Bus,
  rest: Clock,
};

const itemTone: Record<ItineraryItem["type"], string> = {
  activity: "bg-blue-50 text-blue-700 ring-blue-100",
  meal: "bg-amber-50 text-amber-700 ring-amber-100",
  transport: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  rest: "bg-slate-100 text-slate-600 ring-slate-200",
};

function destinationImage(dest: DestinationResult) {
  return dest.imageUrl || getContinentImage(dest.continent);
}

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
  const [sharing, setSharing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [rewriting, setRewriting] = useState<SmartRewriteType | null>(null);
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState<Array<{ id: string; content: string; createdAt: string }>>([]);
  const [savingNote, setSavingNote] = useState(false);
  const [comfortLevel, setComfortLevel] = useState(50);
  const trackedDecisionView = useRef(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/auth/login?redirect=${encodeURIComponent(`/trips/${id}`)}`);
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

  useEffect(() => {
    if (!user) return;
    fetch(`/api/trip/notes?tripId=${id}`)
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (Array.isArray(data?.notes)) setNotes(data.notes);
      })
      .catch(() => {});
  }, [id, user]);

  const primaryDestination = trip?.destinations[0];
  const heroImage = useMemo(
    () => (primaryDestination ? destinationImage(primaryDestination) : ""),
    [primaryDestination]
  );

  useEffect(() => {
    if (!trip || !primaryDestination || trackedDecisionView.current) return;
    trackedDecisionView.current = true;
    posthog.capture("confidence_score_viewed", {
      trip_id: trip.id,
      destination: primaryDestination.name,
      country: primaryDestination.country,
      confidence_score: primaryDestination.confidence.score,
      budget_status: primaryDestination.decisionSignals.budgetStatus,
      hidden_cost_risk: primaryDestination.decisionSignals.hiddenCostRisk,
      airport_transfer_score: primaryDestination.decisionSignals.airportTransferScore,
      stress_level: primaryDestination.decisionSignals.stressLevel,
    });
    posthog.capture("hidden_costs_viewed", {
      trip_id: trip.id,
      destination: primaryDestination.name,
      hidden_cost_risk: primaryDestination.decisionSignals.hiddenCostRisk,
      warnings_count: primaryDestination.decisionSignals.hiddenCostWarnings.length,
    });
  }, [trip, primaryDestination]);

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !trip || !primaryDestination) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 text-center">
        <p className="text-lg text-slate-600">{error || "Trip not found"}</p>
        <Link href="/trips" className="mt-4 inline-block">
          <Button variant="outline">Back to My Trips</Button>
        </Link>
      </div>
    );
  }

  const totalRealistic = trip.destinations.reduce((sum, d) => sum + d.estimatedTotal.realistic, 0);
  const budgetDelta = Math.round(((totalRealistic - trip.input.budget) / Math.max(trip.input.budget, 1)) * 100);
  const confidenceScore = primaryDestination.confidence.score;
  const budgetFactor = primaryDestination.confidence.factors.find((f) => f.key === "budget");
  const easeFactor = primaryDestination.confidence.factors.find((f) => f.key === "transit");
  const hiddenCostFactor = primaryDestination.confidence.factors.find((f) => f.key === "hiddenCosts");
  const readinessItems = [
    { icon: Plane, label: "Flights", done: false },
    { icon: Hotel, label: "Stay", done: primaryDestination.accommodations.length > 0 },
    { icon: ShieldCheck, label: "Visa", done: false },
    { icon: Luggage, label: "Packing", done: false },
    { icon: ClipboardCheck, label: "Bookings", done: primaryDestination.itinerary.length > 0 },
  ];
  const completedReadiness = readinessItems.filter((item) => item.done).length;
  const comfortEstimate = Math.round(
    primaryDestination.estimatedTotal.min +
    ((primaryDestination.estimatedTotal.premium - primaryDestination.estimatedTotal.min) * comfortLevel) / 100
  );

  const handleShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const res = await fetch("/api/trip/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const shareUrl = data.shareUrl;
      if (navigator.share) {
        await navigator.share({
          title: `SnapTrip: ${primaryDestination.name}`,
          text: `Check out this ${trip.input.days}-day trip plan.`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
      }
    } finally {
      setSharing(false);
    }
  };

  const handleDuplicate = async () => {
    if (duplicating) return;
    setDuplicating(true);
    try {
      const res = await fetch("/api/trip/duplicate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id }),
      });
      const data = await res.json().catch(() => null);
      if (data?.tripId) router.push(`/trips/${data.tripId}`);
    } finally {
      setDuplicating(false);
    }
  };

  const handleSmartRewrite = async (rewriteType: SmartRewriteType) => {
    if (rewriting) return;
    const eventMap: Partial<Record<SmartRewriteType, string>> = {
      make_cheaper: "make_cheaper_clicked",
      make_easier: "make_easier_clicked",
      rain_safe: "weather_safe_clicked",
      stress_free: "stress_free_clicked",
    };
    posthog.capture(eventMap[rewriteType] || "smart_rewrite_clicked", {
      trip_id: trip.id,
      rewrite_type: rewriteType,
      destination: primaryDestination.name,
      confidence_score: primaryDestination.confidence.score,
      hidden_cost_risk: primaryDestination.decisionSignals.hiddenCostRisk,
    });
    setRewriting(rewriteType);
    try {
      const res = await fetch("/api/trip/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: trip.id,
          originalInput: trip.input,
          rewriteType,
          feedback: rewriteType,
          adjustments: {},
        }),
      });
      if (res.status === 403 || res.status === 401) {
        posthog.capture("pricing_from_confidence_action", {
          trip_id: trip.id,
          feature: rewriteType,
          source: "trip_detail_smart_rewrite",
        });
        router.push(`/pricing?feature=${rewriteType}`);
        return;
      }
      const data = await res.json();
      if (res.ok) setTrip(data);
    } finally {
      setRewriting(null);
    }
  };

  const handleAddNote = async () => {
    if (!note.trim() || savingNote) return;
    setSavingNote(true);
    try {
      const res = await fetch("/api/trip/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, content: note.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.note) {
        setNotes((prev) => [data.note, ...prev]);
        setNote("");
      }
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fbfaf7]">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src={heroImage}
            alt={`${primaryDestination.name}, ${primaryDestination.country}`}
            fill
            priority
            className="object-cover"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-slate-950/20" />
          <div className="absolute inset-0 snap-map-texture opacity-30" />
        </div>

        <div className="snap-container relative z-10 py-8 text-white sm:py-12">
          <Link
            href="/trips"
            className="mb-12 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white/85 backdrop-blur hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Trips
          </Link>

          <div className="max-w-4xl pb-10 pt-16 sm:pt-24">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-semibold backdrop-blur">
              <MapPin className="h-4 w-4 text-amber-300" />
              {primaryDestination.country} · {primaryDestination.continent}
            </p>
            <h1 className="text-5xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl">
              {trip.destinations.map((d) => d.name).join(" → ")}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/82">
              {primaryDestination.whyThisDestination}
            </p>

            <div className="mt-8 grid max-w-3xl gap-3 sm:grid-cols-4">
              {[
                [`${trip.input.days}`, "Days"],
                [`${confidenceScore}/100`, "Confidence"],
                [`$${primaryDestination.estimatedTotal.realistic.toLocaleString()}`, "Realistic cost"],
                [trip.input.travelerType, "Traveler style"],
              ].map(([value, label]) => (
                <div key={label} className="rounded-2xl border border-white/15 bg-white/12 p-4 backdrop-blur">
                  <p className="text-2xl font-bold capitalize">{value}</p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-white/60">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="sticky top-16 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="snap-container flex gap-2 overflow-x-auto py-3">
          <Link href={`/plan/${(trip.input.destinationCountry || primaryDestination.country).toLowerCase()}`} className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[0.8rem] font-medium text-slate-700 transition hover:bg-slate-50">
            <Edit3 className="h-3.5 w-3.5" />
            Edit trip
          </Link>
          <button
            type="button"
            onClick={() => handleSmartRewrite("make_cheaper")}
            disabled={!!rewriting}
            className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[0.8rem] font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Make cheaper
          </button>
          <button
            type="button"
            onClick={() => handleSmartRewrite("make_easier")}
            disabled={!!rewriting}
            className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[0.8rem] font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Make easier
          </button>
          <button
            type="button"
            onClick={() => handleSmartRewrite("rain_safe")}
            disabled={!!rewriting}
            className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[0.8rem] font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Weather-safe
          </button>
          <button
            type="button"
            onClick={() => handleSmartRewrite("stress_free")}
            disabled={!!rewriting}
            className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[0.8rem] font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Stress-free
          </button>
          <a href="#compare" className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[0.8rem] font-medium text-slate-700 transition hover:bg-slate-50">
            <Route className="h-3.5 w-3.5" />
            Compare
          </a>
          <Button variant="outline" size="sm" onClick={handleDuplicate} disabled={duplicating}>
            {duplicating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CopyPlus className="mr-2 h-4 w-4" />}
            Duplicate
          </Button>
          <Button variant="outline" size="sm" onClick={handleShare} disabled={sharing}>
            {sharing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Share2 className="mr-2 h-4 w-4" />}
            Share
          </Button>
          <Button variant="outline" size="sm" onClick={() => downloadTripPDF(trip)}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Link href="/pricing?checkout=pro_monthly&feature=collaboration" className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[0.8rem] font-medium text-slate-700 transition hover:bg-slate-50">
            <Users className="h-3.5 w-3.5" />
            Invite
          </Link>
        </div>
      </section>

      <div className="snap-container grid gap-8 py-8 lg:grid-cols-[1fr_340px] lg:items-start">
        <main className="min-w-0 space-y-8">
          <section id="compare" className="scroll-mt-32 snap-card-premium p-6 sm:p-8">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="snap-eyebrow">Decision compare</p>
                <h2 className="mt-3 text-3xl font-bold text-slate-950">Which trip can you actually take?</h2>
              </div>
              <p className="max-w-sm text-[15px] leading-relaxed text-slate-500">
                ChatGPT gives ideas. SnapTrip compares real cost, ease, season, hidden costs, and next actions before you commit.
              </p>
            </div>

            <div className="grid gap-3">
              {trip.destinations.map((dest) => (
                <article key={dest.destinationSlug} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xl font-extrabold text-slate-950">{dest.name}</h3>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                          {dest.confidence.score}/100 confidence
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                          {dest.decisionSignals.budgetStatusLabel}
                        </span>
                      </div>
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">{dest.confidence.summary}</p>
                    </div>
                    <div className="grid shrink-0 grid-cols-2 gap-2 text-sm sm:grid-cols-4 lg:w-[420px]">
                      {[
                        ["Cost", `$${dest.estimatedTotal.realistic.toLocaleString()}`],
                        ["Ease", dest.decisionSignals.travelEaseLabel],
                        ["Best month", dest.decisionSignals.bestMonth],
                        ["Hidden costs", dest.decisionSignals.hiddenCostRisk],
                      ].map(([label, value]) => (
                        <div key={`${dest.destinationSlug}-${label}`} className="rounded-xl bg-slate-50 p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
                          <p className="mt-1 font-extrabold text-slate-950">{value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <div className="rounded-xl bg-emerald-50 p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Best for</p>
                      <p className="mt-1 text-sm font-semibold text-emerald-900">{dest.decisionSignals.bestFor.join(", ")}</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-amber-700">Watch out</p>
                      <p className="mt-1 text-sm font-semibold text-amber-900">{dest.decisionSignals.watchOutFor.join(", ")}</p>
                    </div>
                    <div className="rounded-xl bg-blue-50 p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Better if</p>
                      <p className="mt-1 text-sm font-semibold text-blue-900">{dest.decisionSignals.betterIf.join(", ")}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => handleSmartRewrite("make_cheaper")} disabled={!!rewriting} className="bg-blue-600 hover:bg-blue-700">
                Make cheapest realistic version
              </Button>
              <Button onClick={() => handleSmartRewrite("make_easier")} disabled={!!rewriting} variant="outline">
                Make easiest version
              </Button>
              <Link href="/pricing?checkout=pro_monthly&feature=advanced_compare">
                <Button variant="outline">Unlock advanced compare</Button>
              </Link>
            </div>
          </section>

          <nav className="sticky top-16 z-30 -mx-4 overflow-x-auto border-y border-slate-200 bg-[#fbfaf7]/95 px-4 py-3 backdrop-blur lg:top-20">
            <div className="flex min-w-max gap-2">
              {primaryDestination.itinerary.map((day) => (
                <a
                  key={day.dayNumber}
                  href={`#day-${day.dayNumber}`}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm hover:border-blue-200 hover:text-blue-700"
                >
                  Day {day.dayNumber}
                </a>
              ))}
            </div>
          </nav>

          <section className="snap-card-premium p-6 sm:p-8">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="snap-eyebrow">Saved plan</p>
                <h2 className="mt-3 text-3xl font-bold text-slate-950">Day-by-day plan</h2>
              </div>
              <p className="max-w-sm text-[15px] leading-relaxed text-slate-500">
                Built after checking budget, pace, season, departure city, and travel style. Use the confidence panel before booking.
              </p>
            </div>

            <div className="space-y-5">
              {primaryDestination.itinerary.map((day) => (
                <article
                  key={day.dayNumber}
                  id={`day-${day.dayNumber}`}
                  className="scroll-mt-36 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="mb-5 flex gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-lg font-bold text-white shadow-lg shadow-blue-600/20">
                      {day.dayNumber}
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-950">{day.theme}</h3>
                      <p className="mt-1 text-[15px] leading-relaxed text-slate-600">{day.summary}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {day.items.map((item, index) => {
                      const Icon = itemIcon[item.type];
                      return (
                        <div key={item.id || `${day.dayNumber}-${index}`} className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-[96px_1fr_auto] sm:items-start">
                          <div className="font-mono text-sm font-semibold text-slate-500">{item.timeSlot}</div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ring-1 ${itemTone[item.type]}`}>
                                <Icon className="h-4 w-4" />
                              </span>
                              <h4 className="font-bold text-slate-900">{item.title}</h4>
                            </div>
                            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{item.description}</p>
                            {item.location && (
                              <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-500">
                                <MapPin className="h-3.5 w-3.5" />
                                {item.location}
                              </p>
                            )}
                            {item.tip && (
                              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                                {item.tip}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-sm font-semibold text-slate-500 sm:justify-end">
                            <span>{item.duration}m</span>
                            {item.estimatedCost > 0 && <span>${item.estimatedCost}</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </main>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <SidePanel title="Trip confidence" icon={ShieldCheck}>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Can you actually take it?</p>
                  <p className="mt-1 text-3xl font-extrabold text-emerald-900">{confidenceScore}/100</p>
                </div>
                <ShieldCheck className="h-7 w-7 text-emerald-700" />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-emerald-800">
                {primaryDestination.confidence.summary}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ["Budget", `${budgetFactor?.score ?? Math.round(primaryDestination.scores.budgetFitScore * 100)}%`],
                ["Ease", `${easeFactor?.score ?? Math.round(primaryDestination.scores.travelEaseScore * 100)}%`],
                ["Risk", hiddenCostFactor?.risk ?? primaryDestination.decisionSignals.hiddenCostRisk],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-3">
                  <p className="font-extrabold text-slate-950">{value}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              {primaryDestination.confidence.factors.slice(0, 4).map((factor) => (
                <div key={factor.key} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-800">{factor.label}</span>
                    <span className="font-extrabold text-slate-950">{factor.score}/100</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{factor.summary}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {primaryDestination.smartRewriteActions.slice(0, 10).map((action) => (
                <Button
                  key={action.type}
                  variant={action.isPremium ? "outline" : "default"}
                  size="sm"
                  className="w-full"
                  onClick={() => handleSmartRewrite(action.type)}
                  disabled={!!rewriting}
                >
                  {rewriting === action.type ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                  {action.label}
                </Button>
              ))}
            </div>
          </SidePanel>

          <SidePanel title="Trip summary" icon={CalendarDays}>
            <div className="space-y-3">
              {[
                [`${trip.input.days} days`, "Duration"],
                [`${confidenceScore}/100`, "Confidence"],
                [`$${totalRealistic.toLocaleString()}`, "Estimated cost"],
                [trip.input.travelerType, "Travel style"],
              ].map(([value, label]) => (
                <div key={label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="text-sm font-medium text-slate-500">{label}</span>
                  <span className="font-bold capitalize text-slate-950">{value}</span>
                </div>
              ))}
              <Link href={budgetDelta > 0 ? "/pricing?feature=make_cheaper" : "/pricing?feature=premium_version"}>
                <Button className="w-full bg-blue-600 hover:bg-blue-700">
                  {budgetDelta > 0 ? "Make this trip cheaper" : "Unlock confidence tools"}
                </Button>
              </Link>
            </div>
          </SidePanel>

          <SidePanel title="Readiness checklist" icon={ClipboardCheck}>
            <div className="mb-4 rounded-xl bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-600">Trip readiness</span>
                <span className="font-bold text-slate-950">{completedReadiness}/{readinessItems.length}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-emerald-500 transition-all duration-300" style={{ width: `${(completedReadiness / readinessItems.length) * 100}%` }} />
              </div>
            </div>
            <div className="space-y-2">
              {readinessItems.map(({ icon: Icon, label, done }) => (
                <div key={label} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <Icon className="h-4 w-4 text-slate-400" />
                    {label}
                  </span>
                  {done ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <span className="text-[12px] font-medium text-slate-400">To do</span>}
                </div>
              ))}
            </div>
          </SidePanel>

          <SidePanel title="Logistics reality" icon={Plane}>
            <div className="grid grid-cols-2 gap-2 text-center">
              {[
                ["Airport", `${primaryDestination.decisionSignals.airportTransferScore}/100`, primaryDestination.decisionSignals.airportTransferLabel],
                ["Visa", primaryDestination.decisionSignals.visaComplexity, "Complexity"],
                ["Stress", primaryDestination.decisionSignals.stressLevel, "Trip load"],
                ["Weather", primaryDestination.decisionSignals.weatherRisk, "Season risk"],
              ].map(([label, value, sub]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-3">
                  <p className="font-extrabold capitalize text-slate-950">{value}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{sub}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              {[
                { icon: Plane, text: primaryDestination.decisionSignals.airportTransferLabel === "Simple landing" ? "Arrival should be straightforward, but save your transfer plan anyway." : "Pre-plan your airport transfer before landing." },
                { icon: ShieldCheck, text: primaryDestination.decisionSignals.visaSummary },
                { icon: CloudSun, text: primaryDestination.decisionSignals.stressFreeSummary },
                { icon: Users, text: primaryDestination.decisionSignals.familyRealitySummary },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex gap-2 rounded-xl border border-slate-200 p-3 text-sm leading-relaxed text-slate-600">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </SidePanel>

          <SidePanel title="Trip notes" icon={FileText}>
            <div className="space-y-3">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add reminders, booking links, or ideas..."
                className="min-h-24 w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
              />
              <Button onClick={handleAddNote} disabled={savingNote || !note.trim()} className="w-full">
                {savingNote ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                Save note
              </Button>
              <div className="space-y-2">
                {notes.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-500">
                    Notes appear here for reservations, reminders, and decisions.
                  </p>
                ) : notes.slice(0, 3).map((n) => (
                  <div key={n.id} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-sm leading-relaxed text-slate-700">{n.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </SidePanel>

          <SidePanel title="Route preview" icon={Route}>
            <div className="rounded-2xl bg-slate-950 p-4 text-white">
              <div className="flex items-center gap-2 text-sm font-semibold text-white/70">
                <MapPin className="h-4 w-4 text-amber-300" />
                {trip.input.departureCity} to {primaryDestination.name}
              </div>
              <div className="mt-5 space-y-3">
                {trip.destinations.slice(0, 4).map((dest, index) => (
                  <div key={dest.destinationSlug} className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-xs font-bold">{index + 1}</span>
                    <span className="text-sm font-semibold">{dest.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </SidePanel>

          <div className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
            <div className="flex items-start gap-3">
              <Crown className="mt-1 h-5 w-5 shrink-0 text-violet-700" />
              <div>
                <h3 className="font-extrabold text-slate-950">Contextual Maya</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Ask why this trip is over budget, what to book first, or how to make a day easier. Pro unlocks unlimited trip-specific help.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    "Why is this over budget?",
                    "Can I do this with kids?",
                    "What could go wrong?",
                    "What should I book first?",
                    "Make Day 3 less packed",
                    "Do I need permits?",
                  ].map((prompt) => (
                    <Link
                      key={prompt}
                      href={`/chat?tripId=${trip.id}&prompt=${encodeURIComponent(prompt)}`}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-100"
                    >
                      {prompt}
                    </Link>
                  ))}
                </div>
                <Link href="/pricing?checkout=pro_monthly&feature=concierge">
                  <Button size="sm" className="mt-3 bg-violet-700 hover:bg-violet-800">
                    Upgrade this trip
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          <SidePanel title="Budget" icon={DollarSign}>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ["Budget", primaryDestination.estimatedTotal.min, "text-emerald-700"],
                ["Realistic", primaryDestination.estimatedTotal.realistic, "text-slate-950"],
                ["Premium", primaryDestination.estimatedTotal.premium, "text-amber-700"],
              ].map(([label, value, color]) => (
                <div key={label as string} className="rounded-2xl bg-slate-50 p-3">
                  <p className={`text-lg font-bold ${color}`}>${Number(value).toLocaleString()}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-3">
              {primaryDestination.budgetBreakdown.map((item) => {
                const pct = Math.round((item.amount.realistic / primaryDestination.estimatedTotal.realistic) * 100);
                return (
                  <div key={item.label}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-medium text-slate-600">{item.label}</span>
                      <span className="font-bold text-slate-900">${item.amount.realistic.toLocaleString()}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
                <AlertTriangle className="h-4 w-4" />
                Costs travelers forget
              </div>
              <div className="mt-2 space-y-1.5">
                {primaryDestination.decisionSignals.hiddenCostWarnings.slice(0, 4).map((warning) => (
                  <p key={warning} className="text-xs leading-relaxed text-amber-800">{warning}</p>
                ))}
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-extrabold text-blue-950">Budget vs comfort slider</p>
                  <p className="mt-1 text-xs text-blue-800">Move toward cheaper stays or better location/comfort.</p>
                </div>
                <p className="text-lg font-black text-blue-950">${comfortEstimate.toLocaleString()}</p>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={comfortLevel}
                onChange={(e) => setComfortLevel(Number(e.target.value))}
                className="mt-3 w-full accent-blue-600"
              />
              <div className="mt-1 flex justify-between text-[11px] font-semibold text-blue-800">
                <span>Cheapest realistic</span>
                <span>More comfort</span>
              </div>
            </div>
          </SidePanel>

          <SidePanel title="Where to stay" icon={Hotel}>
            <div className="space-y-3">
              {primaryDestination.accommodations.slice(0, 3).map((stay) => (
                <div key={stay.name} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-950">{stay.name}</h3>
                      <p className="mt-1 text-sm capitalize text-slate-500">{stay.type}</p>
                    </div>
                    <p className="font-bold text-slate-950">${stay.pricePerNight}<span className="text-xs font-medium text-slate-400">/night</span></p>
                  </div>
                  {stay.rating && (
                    <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {stay.rating}
                    </p>
                  )}
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{stay.whyRecommended}</p>
                </div>
              ))}
            </div>
          </SidePanel>

          <SidePanel title="Food picks" icon={Utensils}>
            <div className="space-y-3">
              {primaryDestination.restaurants.slice(0, 3).map((restaurant) => (
                <div key={`${restaurant.name}-${restaurant.meal}`} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-950">{restaurant.name}</h3>
                      <p className="mt-1 text-sm capitalize text-slate-500">{restaurant.meal} · {restaurant.cuisine}</p>
                    </div>
                    <p className="font-bold text-emerald-700">{"$".repeat(restaurant.priceLevel)}</p>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{restaurant.whyRecommended}</p>
                </div>
              ))}
            </div>
          </SidePanel>
        </aside>
      </div>
    </div>
  );
}

function SidePanel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="snap-card bg-white p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
          <Icon className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-950">{title}</h2>
      </div>
      {children}
    </section>
  );
}
