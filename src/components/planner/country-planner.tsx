"use client";
import { start as startTextPlan } from "@/lib/measurement/browser";
import { planner } from "@/lib/tools/planner";
import { read, scope } from "@/lib/tools/tab";
import { drafts } from "@/lib/browser-privacy";
import { note } from "@/lib/measurement/browser";
import { saveRequest } from "@/lib/measurement/browser";


import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { useTrip } from "@/hooks/use-trip";
import { getCountryByCodeOrName } from "@/lib/countries";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCosts, CostFields } from "@/components/planner/cost-fields";
import { DaysSelector } from "@/components/planner/days-selector";
import { TravelerType } from "@/components/planner/traveler-type";
import { InterestsPicker } from "@/components/planner/interests-picker";
import { TravelPace } from "@/components/planner/travel-pace";
import { SeasonPicker } from "@/components/planner/season-picker";
import { DepartureInput } from "@/components/planner/departure-input";
import { DepartureDate } from "@/components/planner/departure-date";
import { DestinationCard } from "@/components/results/destination-card";
import { ItineraryTimeline } from "@/components/trip/itinerary-timeline";
import { BudgetBreakdown } from "@/components/trip/budget-breakdown";
import { StaySection } from "@/components/trip/stay-section";
import { FoodSection } from "@/components/trip/food-section";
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
  Globe,
  Grid3X3,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { downloadTripPDF } from "@/lib/pdf";
import { ShareModal } from "@/components/trip/share-modal";

const VALID_TRAVELER_TYPES = ["solo", "couple", "family", "friends"];
const VALID_TRAVEL_PACES = ["relaxed", "moderate", "packed"];

export default function CountryPlanner() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const countryParam = params.country as string;
  const [check,setCheck]=useState<ReturnType<typeof planner>|null>();
  const checking=countryParam==="check";
  const country = checking ? check?.country : getCountryByCodeOrName(countryParam);

  // Form state
  const form = useCosts();
  const { setDetails, setCurrency } = form;
  const [budget, setBudget] = useState(0);
  const [days, setDays] = useState(7);
  const [travelerType, setTravelerType] = useState<TravelerTypeValue>("solo");
  const [travelers, setTravelers] = useState(1);
  const [interests, setInterests] = useState<string[]>([]);
  const [travelPace, setTravelPace] = useState<TravelPaceValue>("moderate");
  const [season, setSeason] = useState<Season>("summer");
  const [departureCity, setDepartureCity] = useState("");
  const [specificDestination, setSpecificDestination] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [kids, setKids] = useState(0);
  const [kidAges, setKidAges] = useState<number[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [compareView, setCompareView] = useState(false);

  const { trip, loading, error, planningDisabled, upgradeRequired, stage, generateTrip, retry, reset, acceptTrip } = useTrip();

  // Auth guard + fetch pro status
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/auth/login?redirect=${encodeURIComponent(`/plan/${countryParam}`)}`);
    }
    if (user) {
      if (countryParam==="check") {
        let active=true;
        void scope(user.id).then(owner=>{
          if(!active) return;
          const f=read("planner",owner);
          if(!f) return setCheck(null);
          const saved=planner(f);
          setCheck(saved);
          setBudget(saved.budget);
          setDepartureCity(saved.origin);
          setDepartureDate(saved.date);
          setDays(saved.days);
          setTravelers(saved.adults);
          setKids(saved.kids);
          setKidAges(Array.from({length:saved.kids},(_,i)=>saved.ages[i]??-1));
          setTravelerType(saved.kids||saved.infants?"family":saved.adults===1?"solo":saved.adults===2?"couple":"friends");
          setCurrency(saved.currency);
          setDetails(saved.details);
          if(drafts.delete("calculatorReturn")) note("tool_authenticated",{tool:f.tool==="family"?"family":"trip",example:!!f.sample});
        }).catch(()=>{if(active) setCheck(null);});
        return ()=>{active=false;};
      }
      fetch("/api/user/profile")
        .then((r) => r.ok ? r.json() : null)
        .then((data) => {
          const preferences = data?.preferences;
          if (!preferences) return;
          if (typeof preferences.defaultBudget === "number") {
            setBudget(preferences.defaultBudget);
          }
          if (
            typeof preferences.travelerType === "string" &&
            VALID_TRAVELER_TYPES.includes(preferences.travelerType)
          ) {
            setTravelerType(preferences.travelerType as TravelerTypeValue);
            if (preferences.travelerType === "couple") setTravelers(2);
          }
          if (
            typeof preferences.preferredPace === "string" &&
            VALID_TRAVEL_PACES.includes(preferences.preferredPace)
          ) {
            setTravelPace(preferences.preferredPace as TravelPaceValue);
          }
          if (Array.isArray(preferences.interests) && preferences.interests.length > 0) {
            setInterests(preferences.interests.slice(0, 8));
          }
        })
        .catch(() => {});
    }
  }, [user, authLoading, router, countryParam, setCurrency, setDetails]);

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (checking && !check) return <p className="p-8">{check===undefined?"Opening your calculation…":"This draft has expired. "}<Link href="/tools" className="underline">Travel tools</Link></p>;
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
    if (!budget || !departureCity.trim() || interests.length === 0) return;

    const input: TripInputData = {
      budget,
      currency: form.currency, details: form.details,
      days,
      travelerType,
      travelers: travelers + kids + (form.details.infants ?? 0),
      kids,
      kidAges: kidAges.filter(age => age >= 0),
      interests,
      travelPace,
      season,
      departureDate: departureDate || undefined,
      departureCity: departureCity.trim(),
      departureCountry: undefined,
      destinationCountry: country.name,
      specificDestination: specificDestination.trim() || undefined,
      flexibility: "moderate",
      dietaryNeeds: [],
      accessibility: [],
    };

    generateTrip(input);
  };

  const handleReset = () => {
    reset();
    setSelectedSlug(null);
  };

  const selectedDestination = trip?.destinations.find(
    (d) => d.destinationSlug === selectedSlug
  );

  // ─── Detail View ────────────────────────────────────────
  if (selectedDestination) {
    return (
      <TripDetailView
        calculator={checking ? check : undefined}
        destination={selectedDestination}
        trip={trip!}
        onEdit={(itinerary) => acceptTrip({ ...trip!, decision: undefined, estimateState: "stale",
          destinations: trip!.destinations.map(d => d === selectedDestination ? { ...d, itinerary } : d) })}
        countryName={country.name}
        tripId={trip?.id ?? null}
        onBack={() => setSelectedSlug(null)}
      />
    );
  }

  // ─── Main View ──────────────────────────────────────────
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 [overflow-wrap:anywhere]">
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
          <CardContent className="space-y-6 p-6" onChangeCapture={() => startTextPlan("text")}>
            {checking && check && <p className="rounded-lg bg-sunk p-3 text-blue-950">
              {check.sample && <strong>Illustrative example · Review sample prices before planning. </strong>}
              From your calculator · {check.travelers} travelers, {check.nights} hotel nights originally.
              {check.days-1>check.nights && " Extra nights at the end count as overnight travel until you change duration. Changing duration resets nights to days minus one."}
              {" "}Review the group totals below. Estimates and missing costs stay unknown until priced.
              {" "}Generating a new plan uses one included allowance or one trip credit after the allowance. Membership limits apply.
            </p>}
            {country.name === "Nepal" && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
                Nepal examples require at least 4 days. Duration, listed seasons and party restrictions can rule out routes.
                We cannot confirm personal fitness, altitude tolerance, current permit fees or affordability.
                Unscheduled days stay open. Verify conditions before committing.
              </p>
            )}
            <label className="block">Total budget ({form.currency})
              <input type="number" min={1} step="any" className="mt-1 block w-full rounded-lg border p-2" value={budget || ""} onChange={e => setBudget(Number(e.target.value))} />
            </label>
            <CostFields form={form} country />
            <DaysSelector value={days} onChange={value => { startTextPlan("text"); if(checking && value!==days)form.setDetails({...form.details,overnightAfterDays:[],confirmed:false}); setDays(value); }} />
            <TravelerType
              value={travelerType}
              onChange={value => { startTextPlan("text"); setTravelerType(value); }}
              travelers={travelers}
              onTravelersChange={value => { startTextPlan("text"); setTravelers(value); }}
              kids={kids}
              onKidsChange={value => { startTextPlan("text"); setKids(value); }}
              kidAges={kidAges}
              onKidAgesChange={value => { startTextPlan("text"); setKidAges(value); }}
            />
            <InterestsPicker value={interests} onChange={value => { startTextPlan("text"); setInterests(value); }} />
            <TravelPace value={travelPace} onChange={value => { startTextPlan("text"); setTravelPace(value); }} />
            <SeasonPicker value={season} onChange={value => { startTextPlan("text"); setSeason(value); }} />
            <DepartureDate value={departureDate} onChange={value => { startTextPlan("text"); setDepartureDate(value); }} />
            <DepartureInput
              city={departureCity}
              onCityChange={value => { startTextPlan("text"); setDepartureCity(value); }}
            />

            {/* Specific destination */}
            <div className="space-y-1.5">
              <label htmlFor="specific-destination" className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                Specific destination{" "}
                <span className="text-xs font-normal text-ink-2">(optional)</span>
              </label>
              <input
                type="text"
                id="specific-destination"
                value={specificDestination}
                onChange={(e) => setSpecificDestination(e.target.value)}
                placeholder={`e.g. Grand Canyon, Tokyo, Amalfi Coast`}
                className="w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <p className="text-xs text-ink-2">
                {country.name === "Nepal"
                  ? "Choose a listed route or leave this open. We cannot match every location."
                  : "We’ll check whether this place is available for your dates and route."}
              </p>
            </div>

            {/* Social proof */}
            <div className="rounded-xl border border-blue-100 bg-sunk/70 px-4 py-3 text-sm text-blue-800">
              <div className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Check your travel details</p>
                  <p className="mt-0.5 text-[13px] text-sea">
                    Adjust anything here, then generate a fresh itinerary with your changes.
                  </p>
                </div>
              </div>
            </div>

            {error && planningDisabled ? (
              <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
                <p>{error}</p>
                <Link href="/trips" className="mt-2 inline-block font-semibold underline">My Trips</Link>
              </div>
            ) : error && !upgradeRequired && country.name === "Nepal" ? (
              <p role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">{error}</p>
            ) : error && upgradeRequired ? (
              <div className="rounded-xl border-2 border-violet-200 bg-sunk p-5 text-center">
                <Crown className="mx-auto mb-2 h-8 w-8 text-violet-500" />
                <p className="font-semibold text-violet-900">{error}</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <Link className="inline-flex min-h-11 items-center font-semibold text-sea underline" href="/pricing">Review planning options</Link>
                </div>
              </div>
            ) : error ? (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0 text-red-500 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800">{error}</p>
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
                loading || !budget || !departureCity.trim() || interests.length === 0
              }
              size="lg"
              className="h-auto w-full whitespace-normal py-2 text-base"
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
                    <Sparkles className="h-7 w-7 text-sea animate-pulse" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-ink">
                  {country.name === "Nepal"
                    ? "Checking Nepal route examples"
                    : `Building your ${country.name} trip`}
                </h3>
                <p className="mt-1 text-sm text-ink-2">
                  {country.name === "Nepal"
                    ? "Reviewing the listed seasons and duration…"
                    : "Our AI is crafting a personalized itinerary just for you"}
                </p>
              </div>

              <div className="space-y-3">
                {(country.name === "Nepal" ? [
                  { id: "analyzing", label: "Checking trek duration", icon: "🏔️" },
                  { id: "finding", label: "Checking the listed season", icon: "📋" },
                  { id: "building", label: "Preparing a route example", icon: "🛖" },
                  { id: "enriching", label: "Adding safety warnings & photos", icon: "🛡️" },
                ] : [
                  { id: "analyzing", label: "Analyzing your preferences", icon: "🎯" },
                  { id: "finding", label: "Finding best destinations", icon: "🌍" },
                  { id: "building", label: "Building day-by-day itinerary", icon: "📋" },
                  { id: "enriching", label: "Adding photos & final touches", icon: "✨" },
                ]).map((s) => {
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
                          ? "bg-sunk border border-blue-200"
                          : isDone
                            ? "bg-emerald-50 border border-emerald-200"
                            : "bg-paper border border-transparent"
                      }`}
                    >
                      <span className="text-lg">{s.icon}</span>
                      <span className={`flex-1 text-sm font-medium ${
                        isActive ? "text-sea" : isDone ? "text-emerald-700" : "text-slate-400"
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
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">
                {country.name === "Nepal" ? "Nepal route example" : country.name + " Trip Recommendations"}
              </h2>
              <p className="text-muted-foreground">
                {trip.input.days} days, {trip.input.currency}{" "}
                {trip.input.budget.toLocaleString()} budget,{" "}
                {trip.input.travelerType} traveler · Selected season: {trip.input.season}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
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

          <BudgetBreakdown trip={trip} />

          {editing && (
            <Card className="mb-6">
              <CardContent className="space-y-4 p-5">
                <p className="text-sm font-medium text-muted-foreground">Adjust preferences and regenerate</p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground" htmlFor="adjust-budget">Budget ({form.currency})</label>
                    <input id="adjust-budget" type="number" value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="w-full rounded-md border px-3 py-2 text-sm" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground" htmlFor="adjust-days">Days</label>
                    <select id="adjust-days" value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full rounded-md border px-3 py-2 text-sm">
                      {[2,3,4,5,6,7,8,9,10,14].map(d => <option key={d} value={d}>{d} days</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground" htmlFor="adjust-pace">Pace</label>
                    <select id="adjust-pace" value={travelPace} onChange={(e) => setTravelPace(e.target.value as TravelPaceValue)} className="w-full rounded-md border px-3 py-2 text-sm">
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

          {/* View Toggle — hidden on mobile (table doesn't work on small screens) */}
          {trip.destinations.length > 1 && (
            <div className="hidden sm:flex items-center gap-2">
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

          {!trip.destinations.length && <p role="status">No stops found. Adjust your trip and try again.</p>}
          {/* Card View */}
          {!compareView && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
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
                    <tr className="border-b bg-paper">
                      <th className="px-4 py-3 text-left font-medium text-ink-2 w-36">Metric</th>
                      {trip.destinations.map((d) => (
                        <th key={d.destinationSlug} className="px-4 py-3 text-center font-semibold text-ink min-w-[140px]">
                          <button onClick={() => setSelectedSlug(d.destinationSlug)} className="hover:text-sea transition-colors">
                            {d.name}
                          </button>
                          <div className="mt-0.5 text-xs font-normal text-ink-2">{d.country}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="px-4 py-2.5 font-medium text-ink-2">Days</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-2.5 text-center text-slate-700">
                          {d.daysAllocated} days
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-ink-2">View</td>
                      {trip.destinations.map((d) => (
                        <td key={d.destinationSlug} className="px-4 py-3 text-center">
                          <Button size="sm" variant="outline" onClick={() => setSelectedSlug(d.destinationSlug)}>
                            Reality Check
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

function TripDetailView({
  calculator,
  destination,
  trip,
  countryName,
  tripId,
  onEdit,
  onBack,
}: {
  calculator?: ReturnType<typeof planner>|null;
  destination: DestinationResult;
  trip: TripResponse;
  countryName: string;
  tripId: string | null;
  onEdit: (itinerary: DestinationResult["itinerary"]) => void;
  onBack: () => void;
}) {
  const d = destination;
  const itineraryDays = d.itinerary;
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  // Check if this destination is saved
  useEffect(() => {
    if (tripId) {
      fetch(`/api/trip/save?tripId=${tripId}&destinationSlug=${d.destinationSlug}`)
        .then((r) => r.json())
        .then((data) => setSaved(data.saved))
        .catch(() => {});
    }
  }, [tripId, d.destinationSlug]);

  const handleSave = async () => {
    if (!tripId || saving) return;
    setSaving(true);
    try {
      const res = await saveRequest(tripId, { tripId, destinationSlug: d.destinationSlug });
      if (res.ok) {
        const data = await res.json();
        setSaved(data.saved);
        if(data.saved && calculator) note("tool_saved",{tool:calculator.tool,example:calculator.sample});
      }
    } catch {} finally { setSaving(false); }
  };

  const handlePublish = async () => {
    if (!tripId || publishing) return;
    setPublishing(true);
    try {
      const res = await fetch("/api/trip/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId, isPublic: !isPublic }),
      });
      if (res.ok) {
        const data = await res.json();
        setIsPublic(data.isPublic);
      }
    } catch {
      //
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 [overflow-wrap:anywhere]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" className="h-auto max-w-full whitespace-normal py-2" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to {countryName} results
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadTripPDF(trip)}>
            <Download className="mr-2 h-4 w-4" />
            PDF
          </Button>
          {tripId && (
            <Button variant="outline" onClick={() => setShowShareModal(true)} size="sm">
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </Button>
          )}
          {tripId && (
            <Button variant={saved ? "default" : "outline"} onClick={handleSave} disabled={saving} size="sm">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : saved ? <BookmarkCheck className="mr-2 h-4 w-4" /> : <Bookmark className="mr-2 h-4 w-4" />}
              {saved ? "Saved" : "Save"}
            </Button>
          )}
          {tripId && (
            <Button
              variant={isPublic ? "default" : "outline"}
              onClick={handlePublish}
              disabled={publishing}
              size="sm"
              className={isPublic ? "bg-emerald-600 hover:bg-emerald-700" : ""}
            >
              {publishing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Globe className="mr-2 h-4 w-4" />}
              {isPublic ? "Published" : "Publish"}
            </Button>
          )}
        </div>
      </div>

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="secondary">#{d.rank} Pick</Badge>
        </div>
        <h1 className="text-4xl font-bold">{d.name}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-1 text-muted-foreground">
          <MapPin className="h-4 w-4" />
          <span>
            {d.country}, {d.continent}
          </span>
          <span className="mx-2">|</span>
          <span>{d.daysAllocated} days</span>
          <span className="mx-2">|</span>
        </div>
        <p className="mt-4 text-muted-foreground leading-relaxed">
          {d.explanation}
        </p>

      </div>

      <BudgetBreakdown trip={trip} />

      {/* Tabs */}
      <Tabs defaultValue="itinerary" className="space-y-4">
        <TabsList aria-label="Trip details" className="w-full justify-start overflow-x-auto [&_button]:text-slate-700">
          <TabsTrigger value="itinerary">Itinerary</TabsTrigger>
          <TabsTrigger value="budget">Budget</TabsTrigger>
          <TabsTrigger value="stay">Where to Stay</TabsTrigger>
          <TabsTrigger value="food">Where to Eat</TabsTrigger>
        </TabsList>

        <TabsContent value="itinerary">
          {d.itinerary.length > 0 ? (
            <ItineraryTimeline
              days={itineraryDays}
              tripId={tripId}
              editable={!!tripId}
              onDaysChange={onEdit}
            />
          ) : (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                No itinerary data available.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="budget">
          <a className="underline" href="#trip-costs">View combined trip costs</a>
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
        <div className="sticky bottom-[calc(var(--st-tabbar)+env(safe-area-inset-bottom))] mt-6 -mx-4 border-t bg-background/95 backdrop-blur px-4 py-4">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold">Like this itinerary?</p>
              <p className="text-sm text-muted-foreground">
                Save it to My Trips so you don&apos;t lose it
              </p>
            </div>
            <Button onClick={handleSave} disabled={saving} size="lg">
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
          <p className="mt-1 text-sm text-emerald-800">
            You can find it anytime in{" "}
            <Link href="/trips" className="underline font-medium">My Trips</Link>
          </p>
        </div>
      )}

      {/* Share Modal */}
      {tripId && (
        <ShareModal
          key={tripId}
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
          tripId={tripId}
          destinationName={d.name}
          country={d.country}
          days={d.daysAllocated}
          trip={trip}
        />
      )}
    </div>
  );
}
