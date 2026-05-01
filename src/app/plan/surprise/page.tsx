"use client";

import { useEffect, useState } from "react";
import posthog from "posthog-js";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { useTrip } from "@/hooks/use-trip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DestinationCard } from "@/components/results/destination-card";
import { ItineraryTimeline } from "@/components/trip/itinerary-timeline";
import { BudgetBreakdown } from "@/components/trip/budget-breakdown";
import { StaySection } from "@/components/trip/stay-section";
import { FoodSection } from "@/components/trip/food-section";
import { ScoreBar } from "@/components/results/score-bar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadTripPDF } from "@/lib/pdf";
import type { TripInputData, ItineraryDay } from "@/types/trip";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Download,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Globe,
  Share2,
  Sparkles,
} from "lucide-react";

export default function SurprisePlanPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { trip, loading, error, stage, generateTrip, regenerateTrip, retry, reset } = useTrip();

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [triggered, setTriggered] = useState(false);
  const [editedItinerary, setEditedItinerary] = useState<Record<string, ItineraryDay[]>>({});
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    if (user) {
      fetch("/api/user/plan").then(r => r.json()).then(d => setIsPro(!!d.isPremium)).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && !user) {
      const qs = searchParams.toString();
      const continuation = `/plan/surprise${qs ? `?${qs}` : ""}`;
      router.replace(`/auth/login?redirect=${encodeURIComponent(continuation)}`);
    }
  }, [user, authLoading, router, searchParams]);

  // Auto-trigger generation on mount from search params
  useEffect(() => {
    if (triggered || authLoading || !user) return;
    const surprise = searchParams.get("surprise");
    if (surprise !== "true") return;

    const input: TripInputData = {
      budget: Number(searchParams.get("budget")) || 3000,
      currency: "USD",
      days: Number(searchParams.get("days")) || 7,
      travelerType: (searchParams.get("travelerType") as TripInputData["travelerType"]) || "solo",
      travelers: 1,
      interests: searchParams.get("interests")?.split(",").filter(Boolean) || ["culture"],
      travelPace: "moderate",
      season: (searchParams.get("season") as TripInputData["season"]) || "summer",
      departureCity: searchParams.get("departureCity") || "New York",
      destinationCountry: searchParams.get("destinationCountry") || undefined,
      specificDestination: searchParams.get("specificDestination") || undefined,
      flexibility: "flexible",
      dietaryNeeds: [],
      accessibility: [],
    };

    setTriggered(true);
    generateTrip(input);
  }, [triggered, authLoading, user, searchParams, generateTrip]);

  // Check save status for selected destination
  useEffect(() => {
    if (trip?.id && selectedSlug) {
      fetch(`/api/trip/save?tripId=${trip.id}&destinationSlug=${selectedSlug}`)
        .then((r) => r.json())
        .then((d) => setSavedMap((prev) => ({ ...prev, [selectedSlug]: d.saved })))
        .catch(() => {});
    }
  }, [trip?.id, selectedSlug]);

  const handleSave = async (slug: string) => {
    if (!trip?.id || savingSlug) return;
    setSavingSlug(slug);
    try {
      const res = await fetch("/api/trip/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, destinationSlug: slug }),
      });
      if (res.ok) {
        const d = await res.json();
        setSavedMap((prev) => ({ ...prev, [slug]: d.saved }));
      }
    } catch {} finally { setSavingSlug(null); }
  };

  const [isPublic, setIsPublic] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const handlePublish = async () => {
    if (!trip?.id || publishing) return;
    setPublishing(true);
    try {
      const res = await fetch("/api/trip/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, isPublic: !isPublic }),
      });
      if (res.ok) {
        const data = await res.json();
        setIsPublic(data.isPublic);
      }
    } catch {} finally { setPublishing(false); }
  };

  const handleShare = async () => {
    if (!trip?.id || sharing) return;
    setSharing(true);
    try {
      const res = await fetch("/api/trip/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id }),
      });
      if (res.ok) {
        const d = await res.json();
        setShareUrl(d.shareUrl);
        const dest = trip.destinations[0];
        const shareText = `Check out this ${dest?.daysAllocated || ''}-day trip! 🌍`;
        if (navigator.share) {
          await navigator.share({
            title: 'SnapTrip',
            text: shareText,
            url: d.shareUrl,
          });
        } else {
          await navigator.clipboard.writeText(d.shareUrl);
        }
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name === "AbortError") return;
      if (shareUrl) navigator.clipboard.writeText(shareUrl);
    } finally { setSharing(false); }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const selectedDest = trip?.destinations.find((d) => d.destinationSlug === selectedSlug);

  // Detail view
  if (selectedDest && trip) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setSelectedSlug(null)}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to results
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                posthog.capture("make_cheaper_clicked", {
                  trip_id: trip.id,
                  source: "surprise_detail",
                  destination: selectedDest.name,
                  confidence_score: selectedDest.confidence.score,
                });
                regenerateTrip("Make this trip cheaper", {}, "make_cheaper");
              }}
              disabled={loading}
            >
              <RefreshCw className="mr-2 h-4 w-4" />Make cheaper
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                posthog.capture("make_easier_clicked", {
                  trip_id: trip.id,
                  source: "surprise_detail",
                  destination: selectedDest.name,
                  confidence_score: selectedDest.confidence.score,
                });
                regenerateTrip("Make this trip easier", {}, "make_easier");
              }}
              disabled={loading}
            >
              <CheckCircle2 className="mr-2 h-4 w-4" />Make easier
            </Button>
            <Button variant="outline" size="sm" onClick={() => downloadTripPDF(trip)}>
              <Download className="mr-2 h-4 w-4" />PDF
            </Button>
            <Button variant="outline" size="sm" onClick={handleShare} disabled={sharing}>
              {sharing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Share2 className="mr-2 h-4 w-4" />}
              {shareUrl ? "Copied!" : "Share"}
            </Button>
            <Button variant={savedMap[selectedDest.destinationSlug] ? "default" : "outline"} size="sm" onClick={() => handleSave(selectedDest.destinationSlug)} disabled={savingSlug === selectedDest.destinationSlug}>
              {savingSlug === selectedDest.destinationSlug ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : savedMap[selectedDest.destinationSlug] ? <BookmarkCheck className="mr-2 h-4 w-4" /> : <Bookmark className="mr-2 h-4 w-4" />}
              {savedMap[selectedDest.destinationSlug] ? "Saved" : "Save"}
            </Button>
            <Button
              variant={isPublic ? "default" : "outline"}
              size="sm"
              onClick={handlePublish}
              disabled={publishing}
              className={isPublic ? "bg-emerald-600 hover:bg-emerald-700" : ""}
            >
              {publishing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Globe className="mr-2 h-4 w-4" />}
              {isPublic ? "Published" : "Publish"}
            </Button>
          </div>
        </div>

        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="secondary">#{selectedDest.rank} Pick</Badge>
            <Badge variant="outline">{Math.round(selectedDest.scores.tripFitScore * 100)}% Fit</Badge>
          </div>
          <h1 className="text-4xl font-bold">{selectedDest.name}</h1>
          <p className="mt-1 text-muted-foreground flex items-center gap-1">
            <MapPin className="h-4 w-4" />
            {selectedDest.country}, {selectedDest.continent} · {selectedDest.daysAllocated} days · ~${selectedDest.estimatedTotal.realistic.toLocaleString()}
          </p>
          <p className="mt-4 text-muted-foreground leading-relaxed">{selectedDest.explanation}</p>
        </div>

        <Card className="mb-6">
          <CardContent className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:col-span-2 lg:col-span-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold uppercase tracking-wide text-emerald-700">Can you realistically take this?</p>
                  <p className="mt-1 text-3xl font-extrabold text-emerald-950">{selectedDest.confidence.score}/100</p>
                </div>
                <p className="max-w-xl text-sm leading-relaxed text-emerald-900">{selectedDest.confidence.summary}</p>
              </div>
            </div>
            <ScoreBar label="Trip Fit" value={selectedDest.scores.tripFitScore} />
            <ScoreBar label="Budget Fit" value={selectedDest.scores.budgetFitScore} />
            <ScoreBar label="Travel Ease" value={selectedDest.scores.travelEaseScore} />
            <ScoreBar label="Interest Match" value={selectedDest.scores.interestMatchScore} />
            <ScoreBar label="Group Compat" value={selectedDest.scores.groupCompatScore} />
            <ScoreBar label="Confidence" value={selectedDest.scores.confidenceScore} />
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardContent className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Budget", selectedDest.decisionSignals.budgetStatusLabel],
              ["Visa", selectedDest.decisionSignals.visaComplexity],
              ["Airport transfer", selectedDest.decisionSignals.airportTransferLabel],
              ["Stress", selectedDest.decisionSignals.stressLevel],
              ["Hidden costs", selectedDest.decisionSignals.hiddenCostRisk],
              ["Best month", selectedDest.decisionSignals.bestMonth],
              ["Family reality", selectedDest.decisionSignals.familyRealityLabel],
              ["Weather", selectedDest.decisionSignals.weatherRisk],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
                <p className="mt-1 font-extrabold capitalize text-slate-950">{value}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Tabs defaultValue="itinerary" className="space-y-4">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="itinerary">Itinerary</TabsTrigger>
            <TabsTrigger value="budget">Budget</TabsTrigger>
            <TabsTrigger value="stay">Where to Stay</TabsTrigger>
            <TabsTrigger value="food">Where to Eat</TabsTrigger>
          </TabsList>
          <TabsContent value="itinerary">
            <ItineraryTimeline
              days={editedItinerary[selectedDest.destinationSlug] || selectedDest.itinerary}
              tripId={trip?.id || null}
              editable={!!trip?.id}
              isPro={isPro}
              onDaysChange={(days) => setEditedItinerary((prev) => ({ ...prev, [selectedDest.destinationSlug]: days }))}
            />
          </TabsContent>
          <TabsContent value="budget">
            <BudgetBreakdown items={selectedDest.budgetBreakdown} total={selectedDest.estimatedTotal} userBudget={Number(searchParams.get("budget")) || 3000} />
          </TabsContent>
          <TabsContent value="stay">
            <StaySection accommodations={selectedDest.accommodations} />
          </TabsContent>
          <TabsContent value="food">
            <FoodSection restaurants={selectedDest.restaurants} />
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard")} className="mb-4">
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        Back to Dashboard
      </Button>

      {/* Loading */}
      {loading && !trip && (
        <div className="mx-auto max-w-2xl space-y-6">
          <Card>
            <CardContent className="p-6">
              <div className="mb-6 text-center">
                <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center">
                  <div className="absolute inset-0 animate-ping rounded-full bg-blue-200 opacity-30" />
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-blue-100">
                    <Sparkles className="h-7 w-7 text-blue-600 animate-pulse" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Checking which trip is actually realistic
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  AI is weighing budget, ease, season, pace, and fit
                </p>
              </div>

              <div className="space-y-3">
                {[
                  { id: "analyzing", label: "Analyzing your preferences", icon: "🎯" },
                  { id: "finding", label: "Finding realistic destination matches", icon: "🌍" },
                  { id: "building", label: "Building the trip reality check", icon: "📋" },
                  { id: "enriching", label: "Adding confidence signals & final touches", icon: "✨" },
                ].map((s) => {
                  const stages = ["analyzing", "finding", "building", "enriching"];
                  const currentIdx = stage ? stages.indexOf(stage) : 0;
                  const thisIdx = stages.indexOf(s.id);
                  const isDone = thisIdx < currentIdx;
                  const isActive = thisIdx === currentIdx;
                  return (
                    <div key={s.id} className={`flex items-center gap-3 rounded-lg px-4 py-3 transition-all duration-500 ${
                      isActive ? "bg-blue-50 border border-blue-200" : isDone ? "bg-emerald-50 border border-emerald-200" : "bg-slate-50 border border-transparent"
                    }`}>
                      <span className="text-lg">{s.icon}</span>
                      <span className={`flex-1 text-sm font-medium ${isActive ? "text-blue-700" : isDone ? "text-emerald-700" : "text-slate-400"}`}>{s.label}</span>
                      {isDone && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                      {isActive && <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="overflow-hidden animate-pulse">
                <div className="h-40 bg-slate-200" />
                <div className="p-4 space-y-3">
                  <div className="h-4 w-2/3 rounded bg-slate-200" />
                  <div className="h-3 w-full rounded bg-slate-100" />
                  <div className="h-3 w-4/5 rounded bg-slate-100" />
                  <div className="h-9 w-full rounded-md bg-slate-200 mt-3" />
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="mx-auto max-w-md">
          <Card className="border-red-200">
            <CardContent className="p-6 text-center">
              <AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
              <h3 className="text-lg font-semibold text-slate-900">Something went wrong</h3>
              <p className="mt-1 text-sm text-slate-500">{error}</p>
              <div className="mt-4 flex gap-2 justify-center">
                <Button onClick={retry} size="sm">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Try Again
                </Button>
                <Button variant="outline" size="sm" onClick={() => router.push("/dashboard")}>
                  Back to Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Results */}
      {trip && !loading && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="h-5 w-5 text-blue-600" />
                <h2 className="text-2xl font-bold">Can you realistically take this trip?</h2>
              </div>
              <p className="text-muted-foreground">
                {trip.input.days} days · ${trip.input.budget.toLocaleString()} budget · {trip.input.travelerType}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => { reset(); setTriggered(false); router.push("/dashboard"); }}>
                <RotateCcw className="mr-2 h-4 w-4" />
                New Search
              </Button>
            </div>
          </div>

          {/* Estimated Total */}
          <Card className="border-emerald-200 bg-emerald-50">
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                  <MapPin className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm text-emerald-700">Realistic cost across these options</p>
                  <p className="text-2xl font-bold text-emerald-800">
                    ${trip.destinations.reduce((s, d) => s + d.estimatedTotal.realistic, 0).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="text-right text-xs text-emerald-600">
                <p>{trip.destinations.length} option{trip.destinations.length > 1 ? "s" : ""} · compare confidence before committing</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {trip.destinations.map((dest) => (
              <DestinationCard key={dest.destinationSlug} destination={dest} onSelect={setSelectedSlug} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
