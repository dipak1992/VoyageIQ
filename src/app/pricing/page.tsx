"use client";

import {useAvailability} from "@/components/availability";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { note } from "@/lib/measurement/browser";
import { AccessSummary, CheckoutStatus, Plans } from "@/experience/commerce/commerce";
import type { CommercialView, ProductKey } from "@/experience/contracts";
import { ButtonLink } from "@/experience/ui/button";
import { Notice } from "@/experience/ui/feedback";

const loading: CommercialView = {
  prices: { state: "loading" }, disabled: false, paused: false, manage: false,
};
const reload = () => window.location.reload();

function PricingContent() {
  const { user, loading: authLoading, verifiedSession } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const order = search.get("order");
  const canceled = search.get("canceled") === "true";
  const requested = search.get("checkout") as ProductKey | null;
  const [view, setView] = useState(loading);
  const [message, setMessage] = useState("");
  const opening = useRef(false);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();
    async function load() {
      try {
        if (!verifiedSession) throw Error();
        const params = new URLSearchParams();
        if (order) params.set("order", order);
        if (canceled) params.set("canceled", "true");
        const response = await fetch("/api/stripe/catalog?" + params, {
          cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const result: CommercialView = await response.json();
        if (controller.signal.aborted) return;
        if (result.status === "canceled" || canceled) note("checkout_canceled");
        if (result.pendingProduct && order && result.status === "pending")
          note("fulfillment_pending", { product: result.pendingProduct }, undefined, order);
        setView(result);
      } catch {
        if (controller.signal.aborted) return;
        setView({ ...loading, prices: { state: "unavailable" }, paused: true, status: order ? "unverified" : undefined });
      }
    }
    void load();
    return () => controller.abort();
  }, [authLoading, verifiedSession, order, canceled]);

  async function checkout(priceType: ProductKey) {
    const shown = view.prices.state === "ready" ? view.prices.items[priceType] : null;
    if (opening.current || !shown || view.disabled || view.paused) return null;
    note("product_selected", { product: priceType });
    if (!user) {
      const params = new URLSearchParams(search.toString());
      params.delete("canceled");
      params.set("checkout", priceType);
      router.push("/auth/signup?redirect=" + encodeURIComponent("/pricing?" + params));
      return null;
    }
    opening.current = true;
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceType, shown }),
      });
      const data = await response.json();
      if (response.ok && data.url) {
        note("checkout_started", { product: priceType }, undefined, data.orderId);
        window.location.assign(data.url);
        return null;
      }
      if (response.ok && data.order) {
        router.replace("/pricing?order=" + encodeURIComponent(data.order));
        return null;
      }
      throw Error();
    } catch {
      setView({ ...view, paused: true, status: "unverified" });
      return "Check payment status before you try again.";
    }
  }

  async function billing() {
    if (opening.current || !view.manage) return;
    opening.current = true;
    try {
      const response = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.url) throw Error();
      window.location.assign(data.url);
    } catch {
      opening.current = false;
      setMessage("Billing couldn’t open. Check your connection and try again.");
    }
  }

  const selected = requested && view.prices.state === "ready" && Object.hasOwn(view.prices.items, requested)
    ? requested : undefined;
  return (
    <div className="space-y-6">
      {view.status && <CheckoutStatus state={view.status} returnHref="/trips" returnLabel="Open My Trips"
        onRefresh={reload} onRetry={view.disabled || view.paused ? undefined : () => router.replace("/pricing")} />}
      {canceled && !view.status && view.prices.state !== "loading" && (
        <Notice title="You left checkout">Check your account before trying again. This return link can’t confirm a payment.</Notice>
      )}
      {message && <Notice tone="error" live>{message}</Notice>}
      {view.review && <Notice tone="caution">{view.review}</Notice>}
      {!!view.credits && <AccessSummary access={{ kind: "credits", count: view.credits }} />}
      {requested && !selected && view.prices.state === "ready" &&
        <Notice>That selection is unavailable for this account. Review the options below.</Notice>}
      <Plans prices={view.prices} access={view.access} selected={selected} disabled={view.disabled} paused={view.paused}
        onChoose={checkout} onReload={reload} onManage={view.manage ? billing : undefined} />
    </div>
  );
}

function PricingSession() {
  const search = useSearchParams();
  return <PricingContent key={search.toString()} />;
}

export default function PricingPage() {
  const {photo}=useAvailability();
  return (
    <div className="mx-auto max-w-6xl space-y-7 px-5 py-8 md:py-14">
      <h1 className="st-title">Plan for free</h1>
      <p className="st-lead max-w-2xl">
        {photo ? <>Check a budget for free. A free account includes one new standard day-by-day plan each month.
        Edit dates and costs or undo changes for free. New plans beyond your allowance and full rewrites may use a trip credit.</> : <>Budget checks and calculators are free. Sign in to save your trips. New itinerary generation is unavailable. Your existing credits and subscription stay on your account.</>}
      </p>
      <ButtonLink href="/plan/check">Check my trip</ButtonLink>
      <Suspense fallback={<p role="status">Checking your planning options…</p>}>
        <PricingSession />
      </Suspense>
    </div>
  );
}
