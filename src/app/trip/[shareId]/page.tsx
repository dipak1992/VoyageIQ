"use client";

import { useEffect, useState, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Copy,
  DollarSign,
  Loader2,
  MapPin,
  Plane,
  Share2,
  Sparkles,
  Star,
  Users,
  Utensils,
  Bed,
  X,
} from "lucide-react";
import Link from "next/link";
import type { TripResponse } from "@/types/trip";

// ─── Login Modal ──────────────────────────────────────

function LoginModal({
  open,
  action,
  onClose,
  returnUrl,
}: {
  open: boolean;
  action: string;
  onClose: () => void;
  returnUrl: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <Card className="w-full max-w-md relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>
        <CardContent className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <Sparkles className="h-7 w-7 text-primary" />
          </div>
          <h2 className="text-2xl font-bold">Sign in to {action}</h2>
          <p className="mt-2 text-muted-foreground">
            Create a free account to save trips, duplicate itineraries, and plan
            your own AI-powered adventures.
          </p>
          <div className="mt-6 space-y-3">
            <Link href={`/auth/signup?redirect=${encodeURIComponent(returnUrl)}`} className="block">
              <Button className="w-full" size="lg">
                <Sparkles className="mr-2 h-4 w-4" />
                Sign Up Free
              </Button>
            </Link>
            <Link href={`/auth/login?redirect=${encodeURIComponent(returnUrl)}`} className="block">
              <Button variant="outline" className="w-full" size="lg">
                Already have an account? Log In
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Free users get 1 AI trip per month
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────

export default function SharedTripPage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = use(params);
  const { user } = useAuth();
  const router = useRouter();
  const [trip, setTrip] = useState<TripResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loginModal, setLoginModal] = useState(false);
  const [loginAction, setLoginAction] = useState("");
  const [duplicating, setDuplicating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expandedDest, setExpandedDest] = useState<string | null>(null);

  const returnUrl = `/trip/${shareId}`;

  useEffect(() => {
    fetch(`/api/trip/share?shareId=${shareId}`)
      .then((r) => {
        if (!r.ok) throw new Error("Trip not found");
        return r.json();
      })
      .then(setTrip)
      .catch(() => setError("This trip doesn't exist or the link is invalid."))
      .finally(() => setLoading(false));
  }, [shareId]);

  // Check if already saved (logged-in users)
  useEffect(() => {
    if (user && trip?.id) {
      fetch(`/api/trip/save?tripId=${trip.id}`)
        .then((r) => r.json())
        .then((d) => setSaved(d.saved))
        .catch(() => {});
    }
  }, [user, trip?.id]);

  const requireAuth = useCallback(
    (action: string, callback: () => void) => {
      if (!user) {
        setLoginAction(action);
        setLoginModal(true);
        return;
      }
      callback();
    },
    [user]
  );

  const handleSave = () => {
    requireAuth("save this trip", async () => {
      if (!trip?.id || saving) return;
      setSaving(true);
      try {
        const res = await fetch("/api/trip/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId: trip.id }),
        });
        if (res.ok) {
          const d = await res.json();
          setSaved(d.saved);
        }
      } catch {
        //
      } finally {
        setSaving(false);
      }
    });
  };

  const handleDuplicate = () => {
    requireAuth("duplicate this trip", async () => {
      if (!trip?.id || duplicating) return;
      setDuplicating(true);
      try {
        const res = await fetch("/api/trip/duplicate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId: trip.id }),
        });
        if (res.ok) {
          const d = await res.json();
          router.push(`/trips/${d.tripId}`);
        }
      } catch {
        //
      } finally {
        setDuplicating(false);
      }
    });
  };

  const handleMakeYourOwn = () => {
    if (!trip) return;
    // Pre-fill parameters from this trip and redirect to planner
    const params = new URLSearchParams({
      country: trip.destinations[0]?.country || "",
      days: String(trip.input.days),
      budget: String(trip.input.budget),
      travelerType: trip.input.travelerType || "",
      from: "shared",
      ref: shareId,
    });
    if (user) {
      router.push(`/plan/${encodeURIComponent(trip.destinations[0]?.country || "Nepal")}?${params.toString()}`);
    } else {
      router.push(`/auth/signup?redirect=${encodeURIComponent(`/plan/${encodeURIComponent(trip.destinations[0]?.country || "Nepal")}?${params.toString()}`)}`);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      //
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="p-8">
            <Plane className="mx-auto mb-4 h-12 w-12 text-muted-foreground/40" />
            <h2 className="text-xl font-bold">Trip Not Found</h2>
            <p className="mt-2 text-muted-foreground">{error}</p>
            <Link href="/dashboard" className="mt-6 block">
              <Button>
                <Sparkles className="mr-2 h-4 w-4" />
                Create Your Own Trip
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const destNames = trip.destinations.map((d) => d.name).join(" → ");

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Login Modal */}
      <LoginModal
        open={loginModal}
        action={loginAction}
        onClose={() => setLoginModal(false)}
        returnUrl={returnUrl}
      />

      {/* Branded Header */}
      <div className="bg-gradient-to-r from-violet-600 to-pink-600 text-white px-4 py-3">
        <div className="mx-auto max-w-5xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            <span className="text-sm font-medium">Shared via SnapTrip AI</span>
          </div>
          <Link href="/" className="text-xs text-white/80 hover:text-white">
            Plan your own trip free &rarr;
          </Link>
        </div>
      </div>

      <div className="sticky top-0 z-40 border-b border-violet-100 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:hidden">
        <div className="flex gap-2">
          <Button size="sm" className="flex-1 bg-violet-600 hover:bg-violet-700" onClick={handleMakeYourOwn}>
            Customize
          </Button>
          <Button size="sm" variant="outline" className="flex-1" onClick={handleSave} disabled={saving}>
            {saved ? "Saved" : "Save"}
          </Button>
        </div>
      </div>

      {/* Travel Buddy Section */}
      <div className="mx-auto max-w-5xl px-4 pt-8 pb-2">
        <div className="rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-pink-50 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Users className="h-5 w-5 text-violet-600" />
            <span className="text-sm font-semibold text-slate-800">Travel Buddy Invite</span>
          </div>
          <p className="text-sm text-slate-600">
            A SnapTrip user shared this trip with you. Browse the full itinerary below!
          </p>
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-700">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-violet-500" />
              <strong>{trip.input.days}</strong> days
            </span>
            <span className="flex items-center gap-1.5">
              <DollarSign className="h-4 w-4 text-violet-500" />
              <strong>{trip.input.currency} {trip.input.budget.toLocaleString()}</strong> budget
            </span>
            <span className="flex items-center gap-1.5">
              <Star className="h-4 w-4 text-violet-500" />
              <strong>
                {trip.destinations.reduce(
                  (sum, d) =>
                    sum +
                    d.itinerary.reduce((s, day) => s + day.items.length, 0),
                  0
                )}
              </strong>{" "}
              activities
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              size="sm"
              className="bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-white"
              onClick={handleMakeYourOwn}
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              Make Your Own Version
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-violet-700 border-violet-300 hover:bg-violet-100"
              onClick={handleDuplicate}
              disabled={duplicating}
            >
              {duplicating ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Copy className="mr-1.5 h-4 w-4" />
              )}
              Duplicate Exact Copy
            </Button>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {[
              ["Make it cheaper", "Reduce hotels, activities, and route costs."],
              ["More relaxed", "Slow the pace and add recovery time."],
              ["Family-friendly", "Swap in easier logistics and kid-safe stops."],
            ].map(([title, text]) => (
              <button
                key={title}
                onClick={handleMakeYourOwn}
                className="rounded-xl border border-violet-200 bg-white/70 p-3 text-left transition hover:border-violet-300 hover:bg-white"
              >
                <p className="text-sm font-bold text-slate-900">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{text}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hero */}
      <div className="mx-auto max-w-5xl px-4 py-10">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900">{destNames}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {trip.input.days} days
              </span>
              <span className="flex items-center gap-1">
                <DollarSign className="h-4 w-4" />
                {trip.input.currency} {trip.input.budget.toLocaleString()}
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                From {trip.input.departureCity}
              </span>
              <Badge variant="outline" className="capitalize">
                {trip.input.season}
              </Badge>
              <Badge variant="outline" className="capitalize">
                {trip.input.travelerType}
              </Badge>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={handleShare}>
              {copied ? "Copied!" : <><Share2 className="mr-1.5 h-4 w-4" />Share</>}
            </Button>
            <Button
              variant={saved ? "default" : "outline"}
              size="sm"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Bookmark className="mr-1.5 h-4 w-4" />
              )}
              {saved ? "Saved" : "Save"}
            </Button>
            <Button size="sm" onClick={handleDuplicate} disabled={duplicating}>
              {duplicating ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Copy className="mr-1.5 h-4 w-4" />
              )}
              Duplicate
            </Button>
          </div>
        </div>
      </div>

      {/* Destinations */}
      <div className="mx-auto max-w-5xl px-4 pb-8 space-y-6">
        {trip.destinations.map((dest) => {
          const isExpanded = expandedDest === dest.destinationSlug;

          return (
            <Card key={dest.destinationSlug} className="overflow-hidden">
              {/* Destination Header */}
              <div className="bg-gradient-to-br from-slate-50 to-white p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="secondary">#{dest.rank}</Badge>
                      <Badge variant="outline">
                        {Math.round(dest.scores.tripFitScore * 100)}% Fit
                      </Badge>
                    </div>
                    <h2 className="text-2xl font-bold">{dest.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {dest.country}, {dest.continent} · {dest.daysAllocated} days
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-primary">
                      ${dest.estimatedTotal.realistic.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground">estimated</p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                  {dest.whyThisDestination}
                </p>
              </div>

              {/* Itinerary */}
              <CardContent className="p-6 pt-0">
                <div className="space-y-4">
                  {dest.itinerary.map((day) => (
                    <div key={day.dayNumber} className="rounded-xl border bg-slate-50/50 p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold text-sm">
                          Day {day.dayNumber}: {day.theme}
                        </h3>
                        <span className="text-[13px] text-muted-foreground">{day.summary.split("—")[1]?.trim()}</span>
                      </div>
                      <div className="space-y-2">
                        {day.items.map((item, idx) => (
                          <div key={idx} className="flex items-start gap-3 text-sm">
                            <div className="shrink-0 mt-0.5">
                              {item.type === "meal" ? (
                                <Utensils className="h-3.5 w-3.5 text-orange-500" />
                              ) : item.type === "rest" ? (
                                <Bed className="h-3.5 w-3.5 text-blue-400" />
                              ) : (
                                <Star className="h-3.5 w-3.5 text-violet-500" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[13px] text-muted-foreground w-20 shrink-0">{item.timeSlot}</span>
                                <span className="font-medium truncate">{item.title}</span>
                                <span className="text-[13px] text-muted-foreground ml-auto shrink-0">${item.estimatedCost}</span>
                              </div>
                              {item.tip && (
                                <p className="ml-20 text-[13px] text-muted-foreground mt-0.5">
                                  Tip: {item.tip}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Accommodations & Restaurants (collapsed by default) */}
                {!isExpanded ? (
                  <button
                    onClick={() => setExpandedDest(dest.destinationSlug)}
                    className="mt-4 w-full text-center text-sm text-primary hover:underline"
                  >
                    Show hotels & restaurants
                  </button>
                ) : (
                  <div className="mt-4 space-y-4">
                    {/* Accommodations */}
                    {dest.accommodations.length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                          <Bed className="h-4 w-4 text-blue-500" />
                          Where to Stay
                        </h4>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {dest.accommodations.slice(0, 4).map((acc, i) => (
                            <div key={i} className="rounded-lg border p-3 text-sm">
                              <div className="flex items-center justify-between">
                                <span className="font-medium">{acc.name}</span>
                                <Badge variant="outline" className="text-[13px]">${acc.pricePerNight}/night</Badge>
                              </div>
                              <p className="text-[13px] text-muted-foreground mt-1">{acc.whyRecommended}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Restaurants */}
                    {dest.restaurants.length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                          <Utensils className="h-4 w-4 text-orange-500" />
                          Where to Eat
                        </h4>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {dest.restaurants.slice(0, 4).map((r, i) => (
                            <div key={i} className="rounded-lg border p-3 text-sm">
                              <div className="flex items-center justify-between">
                                <span className="font-medium">{r.name}</span>
                                <Badge variant="outline" className="text-[13px] capitalize">{r.meal}</Badge>
                              </div>
                              <p className="text-[13px] text-muted-foreground mt-1">{r.cuisine} · {r.whyRecommended}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() => setExpandedDest(null)}
                      className="w-full text-center text-sm text-muted-foreground hover:underline"
                    >
                      Hide details
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Mid-page CTA */}
      <div className="bg-gradient-to-r from-violet-50 to-pink-50 border-y">
        <div className="mx-auto max-w-5xl px-4 py-10 text-center">
          <h2 className="text-2xl font-bold text-slate-900">
            Want a personalized version of this trip?
          </h2>
          <p className="mt-2 text-muted-foreground max-w-lg mx-auto">
            Adjust the budget, dates, travel style, and interests — our AI will
            create a custom itinerary tailored just for you.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button
              size="lg"
              className="bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700"
              onClick={handleMakeYourOwn}
            >
              <Sparkles className="mr-2 h-4 w-4" />
              Make My Own Version
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={handleDuplicate}
              disabled={duplicating}
            >
              {duplicating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Copy className="mr-2 h-4 w-4" />
              )}
              Duplicate & Edit
            </Button>
          </div>
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <Plane className="mx-auto mb-4 h-10 w-10 text-primary/60" />
        <h2 className="text-3xl font-bold text-slate-900">
          Create your own AI trip in seconds
        </h2>
        <p className="mt-3 text-muted-foreground max-w-md mx-auto">
          Pick a country, set your preferences, and let SnapTrip build a
          complete day-by-day itinerary with budgets, hotels, and restaurants.
        </p>
        <Link
          href={user ? "/dashboard" : "/auth/signup"}
          className="mt-6 inline-block"
        >
          <Button size="lg">
            Start Planning
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
        <p className="mt-3 text-xs text-muted-foreground">Free — no credit card required</p>
      </div>

      {/* Footer */}
      <div className="border-t bg-slate-50 py-6 text-center text-xs text-muted-foreground">
        <p>
          Powered by{" "}
          <Link href="/" className="font-medium text-primary hover:underline">
            SnapTrip
          </Link>{" "}
          — Travel Decision Hub
        </p>
      </div>
    </div>
  );
}
