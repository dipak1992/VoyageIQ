"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import posthog from "posthog-js";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Check,
  Loader2,
  Sparkles,
  Zap,
  Crown,
  CreditCard,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Camera,
  MapPin,
  MessageCircle,
  Bookmark,
  Globe,
  Lock,
  Mountain,
} from "lucide-react";
import { Suspense } from "react";
import { JourneySteps, PublicTrustBar } from "@/components/public/public-conversion";

type PriceType = "pro_monthly" | "pro_yearly" | "per_trip" | "first_trip" | "trip_pack" | "premium_trip";

const PRICE_LABELS: Record<PriceType, string> = {
  pro_monthly: "Pro monthly",
  pro_yearly: "Pro yearly",
  per_trip: "1 trip credit",
  first_trip: "First trip credit",
  trip_pack: "3 trip pack",
  premium_trip: "Premium trip",
};

const FEATURE_CONTEXT: Record<string, { title: string; text: string; recommended: PriceType }> = {
  make_cheaper: {
    title: "Make this trip cheaper",
    text: "Pro unlocks cheaper regenerations, smart budget comparisons, and constraint-based trip rewrites.",
    recommended: "pro_monthly",
  },
  compare: {
    title: "Compare trips side by side",
    text: "Pro gives you compare mode, confidence explanations, and smarter saved-trip decisions.",
    recommended: "pro_monthly",
  },
  compare_trips: {
    title: "Compare trips side by side",
    text: "Pro unlocks multi-trip comparison for cost, fit, pace, and travel ease.",
    recommended: "pro_monthly",
  },
  budget_insights: {
    title: "Unlock advanced budget insights",
    text: "Pro adds deeper budget breakdowns and cheaper/luxury versions of your plans.",
    recommended: "pro_monthly",
  },
  collaboration: {
    title: "Plan with your travel partner",
    text: "Pro adds collaboration roles, share-ready exports, notes, and planning boards.",
    recommended: "pro_monthly",
  },
  smart_alerts: {
    title: "Turn on smart travel alerts",
    text: "Pro tracks seasonal timing, budget shifts, saved-trip updates, and cheaper options.",
    recommended: "pro_monthly",
  },
  dashboard_memory: {
    title: "Let AI remember your style",
    text: "Pro makes saved preferences work harder across trips, ideas, alerts, and budget tools.",
    recommended: "pro_monthly",
  },
  regenerate_cheaper: {
    title: "Regenerate this trip cheaper",
    text: "Pro gives you cheaper, luxury, family-friendly, and relaxed versions in seconds.",
    recommended: "pro_monthly",
  },
  concierge: {
    title: "Upgrade complex trip planning",
    text: "Pro is best for bigger trips that need revisions, exports, and deeper planning support.",
    recommended: "pro_monthly",
  },
};

function PricingContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [plan, setPlan] = useState<string>("free");
  const [tripsUsed, setTripsUsed] = useState(0);
  const [tripsLimit, setTripsLimit] = useState<number | null>(1);
  const [tripCredits, setTripCredits] = useState(0);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);
  const [yearly, setYearly] = useState(false);
  const autoCheckoutStarted = useRef(false);

  const success = searchParams.get("success") === "true";
  const canceled = searchParams.get("canceled") === "true";
  const feature = searchParams.get("feature") || searchParams.get("unlock") || searchParams.get("offer") || "";
  const requestedCheckout = searchParams.get("checkout") as PriceType | null;
  const returnPath = searchParams.get("return") || "/dashboard";
  const featureContext = FEATURE_CONTEXT[feature] ?? (
    feature === "first_trip"
      ? {
          title: "Buy one complete trip",
          text: "Get one full itinerary without starting a subscription. Credits never expire.",
          recommended: "first_trip" as PriceType,
        }
      : null
  );

  useEffect(() => {
    if (user) {
      fetch("/api/user/plan")
        .then((r) => r.json())
        .then((data) => {
          setPlan(data.plan || "free");
          setTripsUsed(data.tripsUsed || 0);
          setTripsLimit(data.tripsLimit);
          setTripCredits(data.tripCredits || 0);
        })
        .catch(() => {})
        .finally(() => setLoadingPlan(false));
    } else {
      setLoadingPlan(false);
    }
  }, [user]);

  const handleCheckout = useCallback(async (priceType: PriceType) => {
    const pricingIntent = `/pricing?checkout=${priceType}${feature ? `&feature=${encodeURIComponent(feature)}` : ""}&return=${encodeURIComponent(returnPath)}`;
    if (!user) {
      router.push(`/auth/signup?redirect=${encodeURIComponent(pricingIntent)}`);
      return;
    }
    if (feature) {
      posthog.capture("pricing_from_confidence_action", {
        feature,
        price_type: priceType,
        return_path: returnPath,
      });
    }
    posthog.capture("checkout_started", { price_type: priceType, feature, returnPath });
    setCheckoutLoading(priceType);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priceType,
          successPath: returnPath,
          cancelPath: `/pricing?checkout=${priceType}${feature ? `&feature=${encodeURIComponent(feature)}` : ""}&return=${encodeURIComponent(returnPath)}`,
        }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setCheckoutLoading(null);
    } catch {
      setCheckoutLoading(null);
    }
  }, [feature, returnPath, router, user]);

  useEffect(() => {
    const validCheckout =
      requestedCheckout === "pro_monthly" ||
      requestedCheckout === "pro_yearly" ||
      requestedCheckout === "per_trip" ||
      requestedCheckout === "first_trip" ||
      requestedCheckout === "trip_pack" ||
      requestedCheckout === "premium_trip";
    if (!validCheckout || autoCheckoutStarted.current || authLoading || loadingPlan) return;
    autoCheckoutStarted.current = true;
    handleCheckout(requestedCheckout);
  }, [requestedCheckout, authLoading, loadingPlan, handleCheckout]);

  const handleBillingPortal = async () => {
    setBillingLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } catch {
      //
    } finally {
      setBillingLoading(false);
    }
  };

  if (authLoading || loadingPlan) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isPro = plan === "pro";

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      {/* Success / Cancel Banner */}
      {success && (
        <div className="mb-6 flex items-center gap-3 rounded-lg bg-emerald-50 border border-emerald-200 p-4">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <div>
            <p className="font-semibold text-emerald-800">Payment successful!</p>
            <p className="text-sm text-emerald-600">Your account has been upgraded. Enjoy your new features!</p>
          </div>
        </div>
      )}
      {canceled && (
        <div className="mb-6 flex items-center gap-3 rounded-lg bg-amber-50 border border-amber-200 p-4">
          <XCircle className="h-5 w-5 text-amber-600" />
          <p className="text-sm text-amber-700">Payment was canceled. No charges were made.</p>
        </div>
      )}
      {checkoutLoading && (
        <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-center">
          <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-blue-700" />
          <p className="text-lg font-extrabold text-slate-950">Opening secure Stripe checkout...</p>
          <p className="mt-1 text-sm text-slate-600">You selected {PRICE_LABELS[checkoutLoading as PriceType]}. This usually takes a second.</p>
        </div>
      )}

      {/* Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-1.5 text-[15px] font-medium text-emerald-700 mb-4">
          <CheckCircle2 className="h-4 w-4" />
          First trip always free — no credit card needed
        </div>
        <h1 className="text-4xl font-black sm:text-5xl tracking-[-0.03em]">Pay for trip confidence, not generic AI output</h1>
        <p className="mt-3 text-lg font-medium text-slate-600">
          Your first realistic plan is free. Upgrade when you need compare mode, smarter rewrites, exports, and readiness tools.
        </p>

        {/* Current plan status */}
        {user && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-sm">
            <span>Current plan:</span>
            <Badge variant={isPro ? "default" : "secondary"} className="capitalize">
              {plan}
            </Badge>
            {!isPro && (
              <span className="text-muted-foreground">
                · {tripsUsed}/{tripsLimit} trips used this month
                {tripCredits > 0 && ` · ${tripCredits} credit${tripCredits !== 1 ? "s" : ""}`}
              </span>
            )}
          </div>
        )}

        {/* Yearly toggle */}
        <div className="mt-6 flex items-center justify-center gap-3">
          <span className={`text-[15px] ${!yearly ? "font-semibold text-slate-900" : "text-slate-500"}`}>Monthly</span>
          <button
            onClick={() => setYearly(!yearly)}
            className={`relative h-7 w-12 rounded-full transition-colors ${yearly ? "bg-primary" : "bg-muted-foreground/30"}`}
          >
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${yearly ? "translate-x-5.5 left-0.5" : "left-0.5"}`} style={{ transform: yearly ? "translateX(22px)" : "translateX(0)" }} />
          </button>
          <span className={`text-[15px] ${yearly ? "font-semibold text-slate-900" : "text-slate-500"}`}>
            Yearly
            <Badge variant="secondary" className="ml-1.5 text-[13px] font-semibold">Save 33%</Badge>
          </span>
        </div>
      </div>

      <div className="mb-8 rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-violet-50 p-5 shadow-sm">
        <div className="grid gap-5 lg:grid-cols-[1fr_360px] lg:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-blue-700">Fast checkout</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
              {featureContext?.title || "Choose once. Checkout in seconds."}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
              {featureContext?.text || "Pick Pro, a 3-trip pack, or one premium trip. If you are not logged in, we will create your account first and continue checkout automatically."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-slate-500">
              <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">Secure Stripe checkout</span>
              <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">No lost upgrade intent</span>
              <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">Credits never expire</span>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="mb-3 text-sm font-extrabold text-slate-950">Recommended next step</p>
            <div className="grid gap-2">
              <Button
                className="h-11 w-full bg-blue-600 font-bold hover:bg-blue-700"
                onClick={() => handleCheckout(featureContext?.recommended || (yearly ? "pro_yearly" : "pro_monthly"))}
                disabled={!!checkoutLoading}
              >
                {checkoutLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Crown className="mr-2 h-4 w-4" />}
                {featureContext?.recommended === "first_trip" ? "Buy first trip now" : yearly ? "Start Pro yearly" : "Start Pro monthly"}
              </Button>
              <Button
                variant="outline"
                className="h-11 w-full bg-white font-bold"
                onClick={() => handleCheckout(!isPro && tripsUsed === 0 && tripCredits === 0 ? "first_trip" : "per_trip")}
                disabled={!!checkoutLoading}
              >
                <CreditCard className="mr-2 h-4 w-4" />
                Buy premium trip instead
              </Button>
              <Button
                variant="outline"
                className="h-11 w-full bg-white font-bold"
                onClick={() => handleCheckout("trip_pack")}
                disabled={!!checkoutLoading}
              >
                <CreditCard className="mr-2 h-4 w-4" />
                Buy 3-trip pack
              </Button>
            </div>
            <p className="mt-3 text-center text-xs text-slate-500">Subscription, 3-trip pack, or one premium trip. Credits never expire.</p>
          </div>
        </div>
      </div>

      {/* Checkout trust row */}
      <div className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm">
          <CreditCard className="h-5 w-5 text-blue-600" />
          <div>
            <p className="text-[15px] font-semibold text-slate-900">Secure Stripe checkout</p>
            <p className="text-[14px] text-slate-600">Payments are handled by Stripe.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <div>
            <p className="text-[15px] font-semibold text-slate-900">Cancel anytime</p>
            <p className="text-[13px] text-slate-500">Keep access through your billing period.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm">
          <Lock className="h-5 w-5 text-violet-600" />
          <div>
            <p className="text-[15px] font-semibold text-slate-900">Credits never expire</p>
            <p className="text-[13px] text-slate-500">Use per-trip credits whenever you are ready.</p>
          </div>
        </div>
      </div>
      <div className="mb-8">
        <JourneySteps />
      </div>

      {/* Pricing Cards */}
      <div className="grid gap-6 md:grid-cols-3 mt-4">
        {/* Free */}
        <Card className={`relative overflow-visible ${!isPro && plan === "free" ? "border-primary" : ""}`}>
          {!isPro && plan === "free" && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
              <Badge>Current Plan</Badge>
            </div>
          )}
          <CardHeader className="text-center pb-2 pt-8">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
              <Zap className="h-6 w-6 text-slate-600" />
            </div>
            <CardTitle>Free</CardTitle>
            <div className="mt-2">
              <span className="text-4xl font-bold">$0</span>
              <span className="text-muted-foreground">/month</span>
            </div>
            <p className="mx-auto mt-2 max-w-[220px] text-[15px] leading-relaxed text-slate-500">
              Best for checking whether one trip idea is realistic.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3 text-[15px] leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-1 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>1 realistic trip check per month</strong> — itinerary, budget, and confidence basics</span>
              </li>
              <li className="flex items-start gap-2">
                <Camera className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Snap Mode detection</strong> — upload any photo to identify destinations</span>
              </li>
              <li className="flex items-start gap-2">
                <Globe className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Day-by-day plan · basic budget status · shareable saved trip</span>
              </li>
              <li className="flex items-start gap-2">
                <Mountain className="mt-1 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Himalayan Treks always free</strong> — unlimited trek plans, no credit used</span>
              </li>
              <li className="flex items-start gap-2">
                <MessageCircle className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Maya contextual help — 5 messages/month for trip questions</span>
              </li>
            </ul>
            <Button variant="outline" className="w-full" disabled>
              {plan === "free" ? "Current Plan" : "Free"}
            </Button>
          </CardContent>
        </Card>

        {/* Pro */}
        <Card className={`relative overflow-visible border-2 ${isPro ? "border-primary" : "border-primary/50"} shadow-lg`}>
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
            <Badge className="border-0 bg-blue-600">
              {isPro ? "Current Plan" : "Most Popular"}
            </Badge>
          </div>
          <CardHeader className="text-center pb-2 pt-10">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-violet-100 to-pink-100">
              <Crown className="h-6 w-6 text-violet-600" />
            </div>
            <CardTitle>Pro</CardTitle>
            <div className="mt-2">
              <span className="text-4xl font-bold">{yearly ? "$79" : "$9.99"}</span>
              <span className="text-muted-foreground">/{yearly ? "year" : "month"}</span>
            </div>
            {yearly && <p className="text-[13px] text-emerald-600 font-medium">$6.58/mo — Save 34%</p>}
            <p className="mx-auto mt-2 max-w-[240px] text-[15px] leading-relaxed text-slate-500">
              Best for travelers who want to compare, improve, export, and actually move a trip forward.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3 text-[15px] leading-relaxed">
              <li className="flex items-start gap-2">
                <Camera className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Snap Mode priority — photo/link-to-trip confidence checks</span>
              </li>
              <li className="flex items-start gap-2 rounded-lg bg-violet-50 -mx-2 px-2 py-1.5">
                <Sparkles className="mt-0.5 h-4 w-4 text-violet-600 shrink-0" />
                <span>
                  <strong className="text-violet-700">Enhanced AI photo detection</strong>
                  <Badge className="ml-1.5 bg-violet-600 text-white text-[10px] px-1.5 py-0">NEW</Badge>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>High-volume realistic trip checks — full itinerary plus confidence layer</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Compare mode — cost, ease, season, fit, and tradeoffs side by side</span>
              </li>
              <li className="flex items-start gap-2">
                <Globe className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Smart rewrites — make cheaper, easier, family-friendly, rain-safe, or less crowded</span>
              </li>
              <li className="flex items-start gap-2">
                <MessageCircle className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Contextual Maya for visa, budget, checklist, and trip edits</span>
              </li>
              <li className="flex items-start gap-2">
                <Bookmark className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Exports, advanced checklist, notes, and unbranded share-ready trip links</span>
              </li>
            </ul>
            {isPro ? (
              <Button variant="outline" className="w-full" onClick={handleBillingPortal} disabled={billingLoading}>
                {billingLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
                Manage Billing
              </Button>
            ) : (
              <Button
                className="w-full bg-blue-600 hover:bg-blue-700"
                onClick={() => handleCheckout(yearly ? "pro_yearly" : "pro_monthly")}
                disabled={!!checkoutLoading}
              >
                {checkoutLoading === "pro_monthly" || checkoutLoading === "pro_yearly" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                Upgrade to Pro
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Per Trip */}
        <Card className={`relative overflow-visible ${!isPro && tripsUsed === 0 && tripCredits === 0 ? "border-amber-400 border-2 shadow-lg" : ""}`}>
          {!isPro && tripsUsed === 0 && tripCredits === 0 && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
              <Badge className="bg-amber-500 border-0 text-white">
                Limited First-Trip Offer
              </Badge>
            </div>
          )}
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100">
              <CreditCard className="h-6 w-6 text-amber-600" />
            </div>
            <CardTitle>Premium Trip</CardTitle>
            <div className="mt-2">
              {!isPro && tripsUsed === 0 && tripCredits === 0 ? (
                <>
                  <span className="text-lg text-muted-foreground line-through mr-2">$14.99</span>
                  <span className="text-4xl font-bold text-amber-600">$9.99</span>
                  <span className="text-muted-foreground">/trip</span>
                </>
              ) : (
                <>
                  <span className="text-4xl font-bold">$14.99</span>
                  <span className="text-muted-foreground">/trip</span>
                </>
              )}
            </div>
            {!isPro && tripsUsed === 0 && tripCredits === 0 && (
              <p className="text-[13px] text-amber-600 font-medium mt-1">First premium trip only</p>
            )}
            <p className="mx-auto mt-2 max-w-[220px] text-[15px] leading-relaxed text-slate-500">
              Best when you want one polished trip decision without a subscription.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3 text-[15px] leading-relaxed">
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>One polished premium trip — confidence layer, checklist, and export</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Compare 3 options and make cheaper/easier rewrites for this trip</span>
              </li>
              <li className="flex items-start gap-2">
                <Camera className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Works with Snap Mode — upload photo, check if the trip works</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Never expires — use whenever you&apos;re ready</span>
              </li>
            </ul>
            {tripCredits > 0 && (
              <p className="text-center text-[15px] text-muted-foreground">
                You have <strong>{tripCredits}</strong> credit{tripCredits !== 1 ? "s" : ""} remaining
              </p>
            )}
            <Button
              variant={!isPro && tripsUsed === 0 && tripCredits === 0 ? "default" : "outline"}
              className={`w-full ${!isPro && tripsUsed === 0 && tripCredits === 0 ? "bg-amber-500 hover:bg-amber-600 text-white" : ""}`}
              onClick={() => handleCheckout(!isPro && tripsUsed === 0 && tripCredits === 0 ? "first_trip" : "premium_trip")}
              disabled={!!checkoutLoading}
            >
              {checkoutLoading === "premium_trip" || checkoutLoading === "first_trip" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="mr-2 h-4 w-4" />
              )}
              {!isPro && tripsUsed === 0 && tripCredits === 0 ? "Get Premium Trip — $9.99" : "Buy Premium Trip"}
            </Button>
            <Button
              variant="outline"
              className="w-full bg-white"
              onClick={() => handleCheckout("trip_pack")}
              disabled={!!checkoutLoading}
            >
              {checkoutLoading === "trip_pack" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
              3-Trip Pack — $9.99
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-black text-slate-950">Choose by what you want to do</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          {[
            ["One vacation", "Per Trip", "No subscription, one complete plan."],
            ["Frequent planning", "Pro", "Compare, rewrite, export, collaborate, and ask contextual Maya."],
            ["Share-ready itinerary", "Pro", "Exports, saved links, notes, and collaboration."],
            ["Nepal trekking", "Free + Pro", "Trek matching is free; advanced breakdowns are Pro."],
          ].map(([need, planName, text]) => (
            <div key={need} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-950">{need}</p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-blue-700">{planName}</p>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8">
        <PublicTrustBar />
      </div>

      {/* FAQ */}
      <div className="mt-16 max-w-2xl mx-auto">
        <h2 className="text-2xl font-black text-center mb-8 tracking-[-0.02em]">Frequently Asked Questions</h2>
        <div className="space-y-6">
          <div>
            <h3 className="font-semibold">Is Himalayan trekking planning really free?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Yes — the Nepal trek matcher and basic trek planning stay free and don&apos;t count against your trip limit. Pro unlocks the deeper confidence layer: altitude pacing, permit details, teahouse budget, export, checklist, and Kathmandu/Pokhara add-ons.</p>
          </div>
          <div>
            <h3 className="font-semibold">What is Snap Mode?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Snap Mode lets you upload any travel photo — from Instagram, TikTok, Pinterest, or your camera roll — and our AI instantly detects the destination. Photo detection is always free for everyone. Generating the full trip itinerary requires a free account (1 trip/month included) or Pro subscription.</p>
          </div>
          <div>
            <h3 className="font-semibold">What is Enhanced AI Detection?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">When our primary AI isn&apos;t confident about a location, we automatically activate Google Cloud Vision for landmark recognition and reverse image search. This identifies specific parks, temples, beaches, and landmarks that visual analysis alone might miss. Enhanced detection triggers automatically for all users — it&apos;s included free with Pro and activates as-needed for free users.</p>
          </div>
          <div>
            <h3 className="font-semibold">What counts as a trip?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Each time you generate a realistic trip check with a full plan, that counts as one trip. Free accounts get 1 trip per month. Viewing saved trips, using Maya chat, or detecting locations from photos doesn&apos;t count. The Nepal trek matcher stays free.</p>
          </div>
          <div>
            <h3 className="font-semibold">Can I cancel anytime?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Yes! Cancel your Pro subscription at any time from the billing portal. You&apos;ll keep access until the end of your billing period.</p>
          </div>
          <div>
            <h3 className="font-semibold">What&apos;s Maya?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Maya is most useful inside a trip. Ask why a plan is over budget, what to book first, whether the pace is too intense, or how to make a day easier. Free users get 5 messages per month — Pro unlocks unlimited contextual help.</p>
          </div>
          <div>
            <h3 className="font-semibold">Do trip credits expire?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">No! Per-trip credits never expire. Use them whenever you&apos;re ready to plan your next adventure.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <PricingContent />
    </Suspense>
  );
}
