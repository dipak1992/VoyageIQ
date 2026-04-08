"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { useTrip } from "@/hooks/use-trip";
import { getCountryByCode } from "@/lib/countries";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BudgetSlider } from "@/components/planner/budget-slider";
import { DaysSelector } from "@/components/planner/days-selector";
import { TravelerType } from "@/components/planner/traveler-type";
import { InterestsPicker } from "@/components/planner/interests-picker";
import { TravelPace } from "@/components/planner/travel-pace";
import { SeasonPicker } from "@/components/planner/season-picker";
import { DepartureInput } from "@/components/planner/departure-input";
import { DestinationCard } from "@/components/results/destination-card";
import { ItineraryTimeline } from "@/components/trip/itinerary-timeline";
import { BudgetBreakdown } from "@/components/trip/budget-breakdown";
import { StaySection } from "@/components/trip/stay-section";
import { FoodSection } from "@/components/trip/food-section";
import { ScoreBar } from "@/components/results/score-bar";
import type {
  TravelerType as TravelerTypeValue,
  TravelPace as TravelPaceValue,
  Season,
  TripInputData,
  TripResponse,
  DestinationResult,
} from "@/types/trip";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Crown,
  Download,
  Grid3X3,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  Share2,
  Sparkles,
  Users,
  X,
  MessageSquare,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { downloadTripPDF } from "@/lib/pdf";

export default function PlanCountryPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const countryCode = (params.country as string)?.toUpperCase();
  const country = getCountryByCode(countryCode);

  // Form state
  const [budget, setBudget] = useState(3000);
  const [days, setDays] = useState(7);
  const [travelerType, setTravelerType] = useState<TravelerTypeValue>("solo");
  const [travelers, setTravelers] = useState(1);
  const [interests, setInterests] = useState<string[]>([]);
  const [travelPace, setTravelPace] = useState<TravelPaceValue>("moderate");
  const [season, setSeason] = useState<Season>("summer");
  const [departureCity, setDepartureCity] = useState("");
  const [kids, setKids] = useState(0);
  const [kidAges, setKidAges] = useState<number[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [compareView, setCompareView] = useState(false);

  const { trip, loading, error, upgradeRequired, stage, generateTrip, retry, reset } = useTrip();

  // Auth guard
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
    }
  }, [user, authLoading, router]);

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!country) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 text-center">
        <h1 className="text-2xl font-bold">Country not found</h1>
        <p className="mt-2 text-muted-foreground">
          We couldn&apos;t find that country. Please go back and pick another.
        </p>
        <Button className="mt-4" onClick={() => router.push("/dashboard")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Countries
        </Button>
      </div>
    );
  }

  const handleGenerate = () => {
    if (!departureCity.trim() || interests.length === 0) return;

    const input: TripInputData = {
      budget,
      currency: "USD",
      days,
      travelerType,
      travelers: travelers + kids,
      kids,
      kidAges,
      interests,
      travelPace,
      season,
      departureCity: departureCity.trim(),
      departureCountry: undefined,
      destinationCountry: country.name,
      flexibility: "moderate",
      dietaryNeeds: [],
      accessibility: [],
    };

    generateTrip(input);
  };

  // Check if trip is already saved when trip loads
  useEffect(() => {
    if (trip?.id) {
      fetch(`/api/trip/save?tripId=${trip.id}`)
        .then((res) => res.json())
        .then((data) => setSaved(data.saved))
        .catch(() => {});
    }
  }, [trip?.id]);

  const handleSaveTrip = async () => {
    if (!trip?.id || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/trip/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setSaved(data.saved);
      }
    } catch {
      // silently fail
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    reset();
    setSelectedSlug(null);
    setSaved(false);
  };

  const selectedDestination = trip?.destinations.find(
    (d) => d.destinationSlug === selectedSlug
  );

  // ─── Detail View ────────────────────────────────────────
  if (selectedDestination) {
    return (
      <TripDetailView
        destination={selectedDestination}
        trip={trip!}
        userBudget={budget}
        countryName={country.name}
        tripId={trip?.id ?? null}
        saved={saved}
        saving={saving}
        onSave={handleSaveTrip}
        onBack={() => setSelectedSlug(null)}
      />
    );
  }

  // ─── Main View ──────────────────────────────────────────
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Country Header */}
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/dashboard")}
          className="mb-2"
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          All Countries
        </Button>
        <div className="flex items-center gap-3">
          <span className="text-4xl">{country.emoji}</span>
          <div>
            <h1 className="text-3xl font-bold">{country.name}</h1>
            <p className="text-muted-foreground">
              Plan your trip to {country.name}
            </p>
          </div>
        </div>
      </div>

      {/* Planner Form */}
      {!trip && (
        <Card className="mx-auto max-w-2xl">
          <CardContent className="space-y-6 p-6">
            <BudgetSlider value={budget} onChange={setBudget} />
            <DaysSelector value={days} onChange={setDays} />
            <TravelerType
              value={travelerType}
              onChange={setTravelerType}
              travelers={travelers}
              onTravelersChange={setTravelers}
              kids={kids}
              onKidsChange={setKids}
              kidAges={kidAges}
              onKidAgesChange={setKidAges}
            />
            <InterestsPicker value={interests} onChange={setInterests} />
            <TravelPace value={travelPace} onChange={setTravelPace} />
            <SeasonPicker value={season} onChange={setSeason} />
            <DepartureInput
              city={departureCity}
              onCityChange={setDepartureCity}
            />

            {error && upgradeRequired ? (
              <div className="rounded-xl border-2 border-violet-200 bg-violet-50 p-5 text-center">
                <Crown className="mx-auto mb-2 h-8 w-8 text-violet-500" />
                <p className="font-semibold text-violet-900">{error}</p>
                <div className="mt-3 flex justify-center gap-2">
                  <Link href="/pricing">
                    <Button size="sm" className="bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700">
                      <Sparkles className="mr-1.5 h-4 w-4" />
                      Upgrade to Pro
                    </Button>
                  </Link>
                  <Link href="/pricing">
                    <Button size="sm" variant="outline">
                      Buy 1 Trip — $2.99
                    </Button>
                  </Link>
                </div>
              </div>
            ) : error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0 text-red-500 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800">{error}</p>
                    <p className="mt-1 text-xs text-red-600">This can happen due to high demand. Give it another try.</p>
                  </div>
                </div>
                <Button onClick={retry} size="sm" variant="outline" className="mt-3 w-full border-red-200 text-red-700 hover:bg-red-100">
                  <RefreshCw className="mr-2 h-3.5 w-3.5" />
                  Try Again
                </Button>
              </div>
            ) : null}

            <Button
              onClick={handleGenerate}
              disabled={
                loading || !departureCity.trim() || interests.length === 0
              }
              size="lg"
              className="w-full text-base"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Planning your {country.name} trip...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-5 w-5" />
                  Plan My {country.name} Trip
                </>
              )}
            </Button>

            {!departureCity.trim() && (
              <p className="text-center text-xs text-muted-foreground">
                Enter your departure city to get started
              </p>
            )}
            {interests.length === 0 && departureCity.trim() && (
              <p className="text-center text-xs text-muted-foreground">
                Select at least one interest
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Loading Skeleton with Progress Stages */}
      {loading && !trip && (
        <div className="mx-auto max-w-2xl space-y-6">
          {/* Progress Stages */}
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
                  Building your {country.name} trip
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Our AI is crafting a personalized itinerary just for you
                </p>
              </div>

              <div className="space-y-3">
                {[
                  { id: "analyzing", label: "Analyzing your preferences", icon: "🎯" },
                  { id: "finding", label: "Finding best destinations", icon: "🌍" },
                  { id: "building", label: "Building day-by-day itinerary", icon: "📋" },
                  { id: "enriching", label: "Adding photos & final touches", icon: "✨" },
                ].map((s) => {
                  const stages = ["analyzing", "finding", "building", "enriching"];
                  const currentIdx = stage ? stages.indexOf(stage) : 0;
                  const thisIdx = stages.indexOf(s.id);
                  const isDone = thisIdx < currentIdx;
                  const isActive = thisIdx === currentIdx;

                  return (
                    <div
                      key={s.id}
                      className={`flex items-center gap-3 rounded-lg px-4 py-3 transition-all duration-500 ${
                        isActive
                          ? "bg-blue-50 border border-blue-200"
                          : isDone
                            ? "bg-emerald-50 border border-emerald-200"
                            : "bg-slate-50 border border-transparent"
                      }`}
                    >
                      <span className="text-lg">{s.icon}</span>
                      <span className={`flex-1 text-sm font-medium ${
                        isActive ? "text-blue-700" : isDone ? "text-emerald-700" : "text-slate-400"
                      }`}>
                        {s.label}
                      </span>
                      {isDone && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                      {isActive && <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Skeleton Cards */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="overflow-hidden animate-pulse">
                <div className="h-40 bg-slate-200" />
                <div className="p-4 space-y-3">
                  <div className="h-4 w-2/3 rounded bg-slate-200" />
                  <div className="h-3 w-full rounded bg-slate-100" />
                  <div className="h-3 w-4/5 rounded bg-slate-100" />
                  <div className="space-y-2 pt-2">
                    <div className="h-2 w-full rounded-full bg-slate-100" />
                    <div className="h-2 w-full rounded-full bg-slate-100" />
                    <div className="h-2 w-3/4 rounded-full bg-slate-100" />
                  </div>
                  <div className="h-9 w-full rounded-md bg-slate-200 mt-3" />
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {trip && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">
                {country.name} Trip Recommendations
              </h2>
              <p className="text-muted-foreground">
                {trip.input.days} days, $
                {trip.input.budget.toLocaleString()} budget,{" "}
                {trip.input.travelerType} traveler
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditing(!editing)}>
                <Settings className="mr-2 h-4 w-4" />
                {editing ? "Hide" : "Adjust Trip"}
              </Button>
              <Button variant="outline" onClick={handleReset}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Start Over
              </Button>
            </div>
          </div>

          {/* Estimated Total Cost Banner */}
          <Card className="border-emerald-200 bg-emerald-50">
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                  <MapPin className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm text-emerald-700">Estimated Total Trip Cost</p>
                  <p className="text-2xl font-bold text-emerald-800">
                    ${trip.destinations.reduce((s, d) => s + d.estimatedTotal.realistic, 0).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="text-right text-xs text-emerald-600">
                <p>Range: ${trip.destinations.reduce((s, d) => s + d.estimatedTotal.min, 0).toLocaleString()} – ${trip.destinations.reduce((s, d) => s + d.estimatedTotal.premium, 0).toLocaleString()}</p>
                <p className="mt-0.5">{trip.destinations.length} destination{trip.destinations.length > 1 ? "s" : ""} · {trip.input.days} days</p>
              </div>
            </CardContent>
          </Card>

          {editing && (
            <Card className="mb-6">
              <CardContent className="space-y-4 p-5">
                <p className="text-sm font-medium text-muted-foreground">Adjust preferences and regenerate</p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Budget (USD)</label>
                    <input type="number" value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="w-full rounded-md border px-3 py-2 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Days</label>
                    <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full rounded-md border px-3 py-2 text-sm">
                      {[2,3,4,5,6,7,8,9,10,14].map(d => <option key={d} value={d}>{d} days</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Pace</label>
                    <select value={travelPace} onChange={(e) => setTravelPace(e.target.value as TravelPaceValue)} className="w-full rounded-md border px-3 py-2 text-sm">
                      <option value="relaxed">Relaxed</option>
                      <option value="moderate">Moderate</option>
                      <option value="packed">Packed</option>
                    </select>
                  </div>
                </div>
                <Button onClick={() => { setEditing(false); handleGenerate(); }} disabled={loading} className="w-full">
                  {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Regenerating...</> : <><Sparkles className="mr-2 h-4 w-4" />Regenerate Trip</>}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* View Toggle */}
          {trip.destinations.length > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant={compareView ? "outline" : "default"}
                size="sm"
                onClick={() => setCompareView(false)}
              >
                <Grid3X3 className="mr-1.5 h-3.5 w-3.5" />
                Cards
              </Button>
              <Button
                variant={compareView ? "default" : "outline"}
                size="sm"
                onClick={() => setCompareView(true)}
              >
                <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
                Compare
              </Button>
            </div>
          )}

          {/* Card View */}
          {!compareView && (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {trip.destinations.map((dest) => (
                <DestinationCard
                  key={dest.destinationSlug}
                  destination={dest}
                  onSelect={setSelectedSlug}
                />
              ))}
            </div>
          )}

          {/* Compare View */}
          {compareView && (
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50">
                      <th className="px-4 py-3 text-left font-medium text-slate-500 w-36">Metric</th>
                      {trip.destinations.map((d) => (
                        <th key={d.destinationSlug} className="px-4 py-3 text-center font-semibold text-slate-900 min-w-[140px]">
                          <button onClick={() => setSelectedSlug(d.destinationSlug)} className="hover:text-blue-600 transition-colors">
                            {d.name}
                          </button>
                          <div className="mt-0.5 text-xs font-normal text-slate-500">{d.country}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="px-4 py-2.5 font-medium text-slate-600">Trip Fit</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-2.5 text-center">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            d.scores.tripFitScore >= 0.8 ? "bg-emerald-100 text-emerald-700" : d.scores.tripFitScore >= 0.6 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                          }`}>
                            {Math.round(d.scores.tripFitScore * 100)}%
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b bg-slate-50/50">
                      <td className="px-4 py-2.5 font-medium text-slate-600">Budget Fit</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-2.5 text-center">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            d.scores.budgetFitScore >= 0.8 ? "bg-emerald-100 text-emerald-700" : d.scores.budgetFitScore >= 0.6 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                          }`}>
                            {Math.round(d.scores.budgetFitScore * 100)}%
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b">
                      <td className="px-4 py-2.5 font-medium text-slate-600">Interest Match</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-2.5 text-center">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            d.scores.interestMatchScore >= 0.8 ? "bg-emerald-100 text-emerald-700" : d.scores.interestMatchScore >= 0.6 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                          }`}>
                            {Math.round(d.scores.interestMatchScore * 100)}%
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b bg-slate-50/50">
                      <td className="px-4 py-2.5 font-medium text-slate-600">Travel Ease</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-2.5 text-center">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            d.scores.travelEaseScore >= 0.8 ? "bg-emerald-100 text-emerald-700" : d.scores.travelEaseScore >= 0.6 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                          }`}>
                            {Math.round(d.scores.travelEaseScore * 100)}%
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b">
                      <td className="px-4 py-2.5 font-medium text-slate-600">Est. Cost</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-2.5 text-center font-semibold text-slate-900">
                          ${d.estimatedTotal.realistic.toLocaleString()}
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b bg-slate-50/50">
                      <td className="px-4 py-2.5 font-medium text-slate-600">Cost/Day</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-2.5 text-center text-slate-700">
                          ${Math.round(d.estimatedTotal.realistic / d.daysAllocated).toLocaleString()}/day
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b">
                      <td className="px-4 py-2.5 font-medium text-slate-600">Days</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-2.5 text-center text-slate-700">
                          {d.daysAllocated} days
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-600">View</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-3 text-center">
                          <Button size="sm" variant="outline" onClick={() => setSelectedSlug(d.destinationSlug)}>
                            Full Itinerary
                          </Button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Trip Detail View ───────────────────────────────────────

interface NoteData {
  id: string;
  content: string;
  destSlug: string | null;
  createdAt: string;
  user: { id: string; name: string | null; avatarUrl: string | null };
}

function TripDetailView({
  destination,
  trip,
  userBudget,
  countryName,
  tripId,
  saved,
  saving,
  onSave,
  onBack,
}: {
  destination: DestinationResult;
  trip: TripResponse;
  userBudget: number;
  countryName: string;
  tripId: string | null;
  saved: boolean;
  saving: boolean;
  onSave: () => void;
  onBack: () => void;
}) {
  const d = destination;
  const [sharing, setSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  // Plan with Friends
  const [showCollab, setShowCollab] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [collaborators, setCollaborators] = useState<Array<{ id: string; email: string; name: string | null; role: string }>>([]);

  // Notes
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState<NoteData[]>([]);
  const [noteText, setNoteText] = useState("");
  const [addingNote, setAddingNote] = useState(false);

  useEffect(() => {
    if (tripId && showCollab) {
      fetch(`/api/trip/collaborate?tripId=${tripId}`)
        .then((r) => r.json())
        .then((data) => setCollaborators(data.collaborators?.map((c: { user: { id: string; email: string; name: string | null }; role: string }) => ({ id: c.user.id, email: c.user.email, name: c.user.name, role: c.role })) || []))
        .catch(() => {});
    }
  }, [tripId, showCollab]);

  useEffect(() => {
    if (tripId && showNotes) {
      fetch(`/api/trip/notes?tripId=${tripId}`)
        .then((r) => r.json())
        .then((data) => setNotes(data.notes || []))
        .catch(() => {});
    }
  }, [tripId, showNotes]);

  const handleInvite = async () => {
    if (!tripId || !inviteEmail.trim() || inviting) return;
    setInviting(true);
    setInviteMsg(null);
    try {
      const res = await fetch("/api/trip/collaborate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, email: inviteEmail.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setCollaborators((prev) => [...prev, data.collaborator]);
        setInviteEmail("");
        setInviteMsg("Invited!");
      } else {
        setInviteMsg(data.error || "Failed to invite");
      }
    } catch {
      setInviteMsg("Something went wrong");
    } finally {
      setInviting(false);
    }
  };

  const handleAddNote = async () => {
    if (!tripId || !noteText.trim() || addingNote) return;
    setAddingNote(true);
    try {
      const res = await fetch("/api/trip/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, content: noteText.trim(), destSlug: d.destinationSlug }),
      });
      if (res.ok) {
        const data = await res.json();
        setNotes((prev) => [data.note, ...prev]);
        setNoteText("");
      }
    } catch {
      //
    } finally {
      setAddingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      const res = await fetch("/api/trip/notes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId }),
      });
      if (res.ok) setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch {
      //
    }
  };

  const handleShare = async () => {
    if (!tripId || sharing) return;
    setSharing(true);
    try {
      const res = await fetch("/api/trip/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId }),
      });
      if (res.ok) {
        const data = await res.json();
        setShareUrl(data.shareUrl);
        await navigator.clipboard.writeText(data.shareUrl);
      }
    } catch {
      //
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-4 flex items-center justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to {countryName} results
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadTripPDF(trip)}>
            <Download className="mr-2 h-4 w-4" />
            PDF
          </Button>
          {tripId && (
            <Button variant="outline" size="sm" onClick={() => { setShowCollab(!showCollab); setShowNotes(false); }}>
              <Users className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Plan with Friends</span>
              <span className="sm:hidden">Friends</span>
            </Button>
          )}
          {tripId && (
            <Button variant="outline" size="sm" onClick={() => { setShowNotes(!showNotes); setShowCollab(false); }}>
              <MessageSquare className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Notes</span>
            </Button>
          )}
          {tripId && (
            <Button variant="outline" onClick={handleShare} disabled={sharing} size="sm">
              {sharing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Share2 className="mr-2 h-4 w-4" />}
              {shareUrl ? "Copied!" : "Share"}
            </Button>
          )}
          {tripId && (
            <Button variant={saved ? "default" : "outline"} onClick={onSave} disabled={saving} size="sm">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : saved ? <BookmarkCheck className="mr-2 h-4 w-4" /> : <Bookmark className="mr-2 h-4 w-4" />}
              {saved ? "Saved" : "Save"}
            </Button>
          )}
        </div>
      </div>

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="secondary">#{d.rank} Pick</Badge>
          <Badge variant="outline">
            {Math.round(d.scores.tripFitScore * 100)}% Fit
          </Badge>
          <Badge variant="outline">
            {Math.round(d.scores.confidenceScore * 100)}% Confidence
          </Badge>
        </div>
        <h1 className="text-4xl font-bold">{d.name}</h1>
        <div className="mt-1 flex items-center gap-1 text-muted-foreground">
          <MapPin className="h-4 w-4" />
          <span>
            {d.country}, {d.continent}
          </span>
          <span className="mx-2">|</span>
          <span>{d.daysAllocated} days</span>
          <span className="mx-2">|</span>
          <span>~${d.estimatedTotal.realistic.toLocaleString()}</span>
        </div>
        <p className="mt-4 text-muted-foreground leading-relaxed">
          {d.explanation}
        </p>
      </div>

      {/* Plan with Friends Panel */}
      {showCollab && (
        <Card className="mb-6 border-blue-200">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-blue-600" />
                Plan with Friends
              </h3>
              <button onClick={() => setShowCollab(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">Invite friends to view this trip and leave notes together.</p>
            <div className="flex gap-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleInvite()}
                placeholder="friend@email.com"
                className="flex-1 rounded-md border px-3 py-2 text-sm"
              />
              <Button onClick={handleInvite} disabled={inviting || !inviteEmail.trim()} size="sm">
                {inviting ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Send className="mr-1 h-3 w-3" />}
                Invite
              </Button>
            </div>
            {inviteMsg && <p className={`text-xs ${inviteMsg === "Invited!" ? "text-emerald-600" : "text-destructive"}`}>{inviteMsg}</p>}
            {collaborators.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Collaborators</p>
                {collaborators.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
                    <div>
                      <span className="font-medium">{c.name || c.email}</span>
                      {c.name && <span className="ml-2 text-muted-foreground text-xs">{c.email}</span>}
                    </div>
                    <Badge variant="outline" className="text-xs">{c.role}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Notes Panel */}
      {showNotes && (
        <Card className="mb-6 border-amber-200">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-amber-600" />
                Notes — {d.name}
              </h3>
              <button onClick={() => setShowNotes(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddNote()}
                placeholder="Add a note..."
                className="flex-1 rounded-md border px-3 py-2 text-sm"
              />
              <Button onClick={handleAddNote} disabled={addingNote || !noteText.trim()} size="sm">
                {addingNote ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
              </Button>
            </div>
            {notes.length === 0 && <p className="text-sm text-muted-foreground text-center py-2">No notes yet. Be the first!</p>}
            {notes.map((note) => (
              <div key={note.id} className="rounded-lg bg-muted/50 px-3 py-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium">{note.user.name || "You"}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{new Date(note.createdAt).toLocaleDateString()}</span>
                    <button onClick={() => handleDeleteNote(note.id)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <p className="text-sm">{note.content}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Scores */}
      <Card className="mb-6">
        <CardContent className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
          <ScoreBar label="Trip Fit" value={d.scores.tripFitScore} />
          <ScoreBar label="Budget Fit" value={d.scores.budgetFitScore} />
          <ScoreBar label="Travel Ease" value={d.scores.travelEaseScore} />
          <ScoreBar label="Interest Match" value={d.scores.interestMatchScore} />
          <ScoreBar label="Group Compatibility" value={d.scores.groupCompatScore} />
          <ScoreBar label="Confidence" value={d.scores.confidenceScore} />
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="itinerary" className="space-y-4">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="itinerary">Itinerary</TabsTrigger>
          <TabsTrigger value="budget">Budget</TabsTrigger>
          <TabsTrigger value="stay">Where to Stay</TabsTrigger>
          <TabsTrigger value="food">Where to Eat</TabsTrigger>
        </TabsList>

        <TabsContent value="itinerary">
          {d.itinerary.length > 0 ? (
            <ItineraryTimeline days={d.itinerary} />
          ) : (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                No itinerary data available.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="budget">
          <BudgetBreakdown
            items={d.budgetBreakdown}
            total={d.estimatedTotal}
            userBudget={userBudget}
          />
        </TabsContent>

        <TabsContent value="stay">
          <StaySection accommodations={d.accommodations} />
        </TabsContent>

        <TabsContent value="food">
          <FoodSection restaurants={d.restaurants} />
        </TabsContent>
      </Tabs>

      {/* Sticky Save Bar */}
      {tripId && !saved && (
        <div className="sticky bottom-0 mt-6 -mx-4 border-t bg-background/95 backdrop-blur px-4 py-4">
          <div className="mx-auto flex max-w-5xl items-center justify-between">
            <div>
              <p className="font-semibold">Like this itinerary?</p>
              <p className="text-sm text-muted-foreground">
                Save it to My Trips so you don&apos;t lose it
              </p>
            </div>
            <Button onClick={onSave} disabled={saving} size="lg">
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Bookmark className="mr-2 h-4 w-4" />
              )}
              Save This Trip
            </Button>
          </div>
        </div>
      )}

      {/* Saved confirmation */}
      {tripId && saved && (
        <div className="mt-6 rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-center">
          <div className="flex items-center justify-center gap-2 text-emerald-700">
            <BookmarkCheck className="h-5 w-5" />
            <span className="font-semibold">Trip saved!</span>
          </div>
          <p className="mt-1 text-sm text-emerald-600">
            You can find it anytime in{" "}
            <a href="/trips" className="underline font-medium">My Trips</a>
          </p>
        </div>
      )}
    </div>
  );
}
