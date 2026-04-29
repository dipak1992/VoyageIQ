"use client";

import { useState, useEffect } from "react";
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

function PricingContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [plan, setPlan] = useState<string>("free");
  const [tripsUsed, setTripsUsed] = useState(0);
  const [tripsLimit, setTripsLimit] = useState<number | null>(3);
  const [tripCredits, setTripCredits] = useState(0);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);
  const [yearly, setYearly] = useState(false);

  const success = searchParams.get("success") === "true";
  const canceled = searchParams.get("canceled") === "true";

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

  const handleCheckout = async (priceType: string) => {
    if (!user) {
      router.push("/auth/login");
      return;
    }
    posthog.capture("checkout_started", { price_type: priceType });
    setCheckoutLoading(priceType);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceType }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      // handle error
    } finally {
      setCheckoutLoading(null);
    }
  };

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

      {/* Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-1.5 text-[15px] font-medium text-emerald-700 mb-4">
          <CheckCircle2 className="h-4 w-4" />
          First trip always free — no credit card needed
        </div>
        <h1 className="text-4xl font-bold">Simple, transparent pricing</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Try it free. Upgrade when you want unlimited trips.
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
          <span className={`text-sm ${!yearly ? "font-semibold" : "text-muted-foreground"}`}>Monthly</span>
          <button
            onClick={() => setYearly(!yearly)}
            className={`relative h-7 w-12 rounded-full transition-colors ${yearly ? "bg-primary" : "bg-muted-foreground/30"}`}
          >
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${yearly ? "translate-x-5.5 left-0.5" : "left-0.5"}`} style={{ transform: yearly ? "translateX(22px)" : "translateX(0)" }} />
          </button>
          <span className={`text-sm ${yearly ? "font-semibold" : "text-muted-foreground"}`}>
            Yearly
            <Badge variant="secondary" className="ml-1.5 text-[13px]">Save 33%</Badge>
          </span>
        </div>
      </div>

      {/* Checkout trust row */}
      <div className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm">
          <CreditCard className="h-5 w-5 text-blue-600" />
          <div>
            <p className="text-[15px] font-semibold text-slate-900">Secure Stripe checkout</p>
            <p className="text-[13px] text-slate-500">Payments are handled by Stripe.</p>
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
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3 text-[15px] leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-1 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>1 full AI trip, completely free</strong> — full itinerary, budget & hotels unlocked</span>
              </li>
              <li className="flex items-start gap-2">
                <Camera className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Snap Mode included</strong> — photo, link, or preferences → trip in 12s</span>
              </li>
              <li className="flex items-start gap-2">
                <Zap className="mt-0.5 h-4 w-4 text-violet-500 shrink-0" />
                <span><strong>Smart AI detection</strong> — enhanced detection activates automatically when needed</span>
              </li>
              <li className="flex items-start gap-2">
                <Globe className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>77+ countries · day-by-day itinerary · budget breakdown</span>
              </li>
              <li className="flex items-start gap-2">
                <Mountain className="mt-1 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Himalayan Treks always free</strong> — full trek itinerary, no credit used</span>
              </li>
              <li className="flex items-start gap-2">
                <MessageCircle className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>5 Maya AI chat messages/month</span>
              </li>
              <li className="flex items-start gap-2 text-muted-foreground">
                <Lock className="mt-0.5 h-4 w-4 text-slate-300 shrink-0" />
                <span>After free trip: upgrade for more</span>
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
              <span className="text-4xl font-bold">{yearly ? "$79.99" : "$9.99"}</span>
              <span className="text-muted-foreground">/{yearly ? "year" : "month"}</span>
            </div>
            {yearly && <p className="text-[13px] text-emerald-600 font-medium">$6.67/mo — Save 33%</p>}
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3 text-[15px] leading-relaxed">
              <li className="flex items-start gap-2">
                <Camera className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Unlimited</strong> Snap Mode — photo-to-trip, no limits</span>
              </li>
              <li className="flex items-start gap-2 rounded-lg bg-violet-50 -mx-2 px-2 py-1.5">
                <Sparkles className="mt-0.5 h-4 w-4 text-violet-600 shrink-0" />
                <span>
                  <strong className="text-violet-700">Enhanced AI photo detection</strong>
                  <Badge className="ml-1.5 bg-violet-600 text-white text-[10px] px-1.5 py-0">NEW</Badge>
                  <br />
                  <span className="text-[13px] text-violet-600">Google Vision landmark recognition for tricky photos</span>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Unlimited</strong> AI trip plans — full itinerary every day</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Full itinerary unlocked — all days visible (no blur)</span>
              </li>
              <li className="flex items-start gap-2">
                <Globe className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>77+ countries + specific destination locking</span>
              </li>
              <li className="flex items-start gap-2">
                <MessageCircle className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Unlimited</strong> Maya AI chat — visa, budget, tips</span>
              </li>
              <li className="flex items-start gap-2">
                <Bookmark className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Unlimited</strong> saves, notes & shareable trip links</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Priority AI generation</span>
              </li>
              <li className="flex items-start gap-2">
                <Globe className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span><strong>Himalayan Trek Planner</strong> — personalised itinerary for 5 iconic treks, real permit &amp; teahouse costs, Kathmandu gateway add-on</span>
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
            <CardTitle>Per Trip</CardTitle>
            <div className="mt-2">
              {!isPro && tripsUsed === 0 && tripCredits === 0 ? (
                <>
                  <span className="text-lg text-muted-foreground line-through mr-2">$4.99</span>
                  <span className="text-4xl font-bold text-amber-600">$2.99</span>
                  <span className="text-muted-foreground">/trip</span>
                </>
              ) : (
                <>
                  <span className="text-4xl font-bold">$4.99</span>
                  <span className="text-muted-foreground">/trip</span>
                </>
              )}
            </div>
            {!isPro && tripsUsed === 0 && tripCredits === 0 && (
              <p className="text-[13px] text-amber-600 font-medium mt-1">First trip only — 40% off</p>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3 text-[15px] leading-relaxed">
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>1 full AI trip plan — complete day-by-day itinerary</span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>All days unlocked — no blur, no restrictions</span>
              </li>
              <li className="flex items-start gap-2">
                <Camera className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Works with Snap Mode — upload photo, get trip</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>Never expires — use whenever you&apos;re ready</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 text-emerald-500 shrink-0" />
                <span>No subscription needed</span>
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
              onClick={() => handleCheckout(!isPro && tripsUsed === 0 && tripCredits === 0 ? "first_trip" : "per_trip")}
              disabled={!!checkoutLoading}
            >
              {checkoutLoading === "per_trip" || checkoutLoading === "first_trip" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="mr-2 h-4 w-4" />
              )}
              {!isPro && tripsUsed === 0 && tripCredits === 0 ? "Get First Trip — $2.99" : "Buy 1 Trip Credit"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* FAQ */}
      <div className="mt-16 max-w-2xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-8">Frequently Asked Questions</h2>
        <div className="space-y-6">
          <div>
            <h3 className="font-semibold">Is Himalayan trekking planning really free?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Yes — Himalayan trek plans are always free and don&apos;t count against your trip limit. Free users get a curated itinerary matched to their days, fitness, and budget across 5 iconic routes (EBC, Annapurna, Langtang, and more). Pro unlocks the full multi-day breakdown, real permit &amp; teahouse costs, and the Kathmandu gateway add-on.</p>
          </div>
          <div>
            <h3 className="font-semibold">What is Snap Mode?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Snap Mode lets you upload any travel photo — from Instagram, TikTok, Pinterest, or your camera roll — and our AI instantly detects the destination and builds a complete trip plan. Photo detection is always free. Generating the full itinerary uses a trip credit.</p>
          </div>
          <div>
            <h3 className="font-semibold">What is Enhanced AI Detection?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">When our primary AI isn&apos;t confident about a location, we automatically activate Google Cloud Vision for landmark recognition and reverse image search. This identifies specific parks, temples, beaches, and landmarks that visual analysis alone might miss. Enhanced detection triggers automatically for all users — it&apos;s included free with Pro and activates as-needed for free users.</p>
          </div>
          <div>
            <h3 className="font-semibold">What counts as a trip?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Each time you generate an AI trip plan (via Snap Mode or manual planner) that counts as one trip. Viewing saved trips or using Maya chat doesn&apos;t count.</p>
          </div>
          <div>
            <h3 className="font-semibold">Can I cancel anytime?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Yes! Cancel your Pro subscription at any time from the billing portal. You&apos;ll keep access until the end of your billing period.</p>
          </div>
          <div>
            <h3 className="font-semibold">What&apos;s Maya?</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">Maya is your AI travel assistant. Ask her about visa rules, best time to visit, local food, budget tips, and more. Free users get 5 messages per month — Pro unlocks unlimited conversations.</p>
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
