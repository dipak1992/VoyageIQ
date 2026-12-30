"use client";
import Link from "next/link";
import { note, present, attempt } from "@/lib/measurement/browser";

import { useState, useEffect } from "react";
import type { TripResponse } from "@/types/trip";
import type { Preview } from "@/lib/decision/snapshot";
import { money } from "@/lib/decision/money";
import { range, totalLabel, verdictLabel } from "@/lib/decision/display";
import { labels } from "@/lib/decision/categories";
import { NepalNotice } from "./nepal-notice";
import { ExpenseEditor } from "./expense-editor";
import { unlikely } from "@/lib/decision/display";
import { estimateNotice } from "@/lib/estimate";

const button = "rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60";
function Compare({ trip }: { trip: TripResponse }) {
  const [quote, setQuote] = useState("");
  const [data, setData] = useState<{ preview: Preview; key: string; credit: boolean; canSave: boolean }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const p = data?.preview;
  async function submit(apply?: string) {
    const action = attempt();
    if (!apply) note("alternative_requested", {}, trip.id, action);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/trip/regenerate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, rewriteType: "make_cheaper", quote: quote ? Number(quote) : undefined, apply }),
      });
      const result = await res.json();
      if (!res.ok) setError(result.error);
      else if (result.tripId) {
        note("alternative_applied", {}, trip.id, result.tripId);
        window.location.assign("/trips/" + result.tripId);
      } else {
        if (result.preview) note(result.preview.canApply ? "alternative_previewed" : "alternative_rejected", {}, trip.id, action);
        setData(result);
      }
    } catch {
      setError("Could not confirm the result. Check saved trips before retrying.");
    } finally { setBusy(false); }
  }
  return <details id="compare-stay" className="scroll-mt-36 border-t pt-3">
    <summary className="cursor-pointer font-bold">Make cheaper · preview lodging</summary>
    <p className="my-2">Compare economy lodging or enter a comparable full stay quote for the same rooms, dates, taxes, accessibility needs and services. Your party, dates, bookings, scope, currency, itinerary and other costs stay the same.</p>
    <label className="block">Alternative lodging total ({trip.input.currency})
      <input type="number" min="0" step="any" className="my-2 block w-full rounded-lg border border-slate-500 p-2"
        disabled={busy} value={quote} placeholder="Optional" onChange={e => { setData(undefined); setQuote(e.target.value); }} />
    </label>
    <button type="button" disabled={busy} className={button} onClick={() => submit()}>Preview change</button>
    {error && <p role="alert">{error}</p>}
    <div aria-live="polite">{p && <div className="mt-3 space-y-2">
      <p>{p.change}. {p.reason}</p>
      {!trip.decision?.comparable && <p>Original · {totalLabel(trip.decision)}</p>}
      {trip.decision?.comparable && p.original && p.revised && <>
        <p>Original in scope · {trip.decision.incomplete && "Partial · "}{range(p.original, p.currency)}</p>
        <p>Revised in scope · {trip.decision.incomplete && "Partial · "}{range(p.revised, p.currency)}</p>
      </>}
      {p.savings && <p>{p.outcome === "guaranteed" ? "Estimated savings across all scenarios" :
        p.outcome === "more_expensive" ? "Extra cost" : p.outcome === "equivalent" ? "Equivalent" : p.outcome === "no_saving" ? "No saving" : "Possible savings (negative means more expensive)"} · {range(p.outcome === "more_expensive" ? {low:-p.savings.high,high:-p.savings.low} : p.savings, p.currency)}</p>}
      <p>{p.uncertainty}. Your original is unchanged.</p>
      {p.canApply && !data.canSave && <p>Saving requires a trip credit or active membership.</p>}
      {p.canApply && data.canSave && <button type="button" className={button} disabled={busy} onClick={() => submit(data.key)}>
        Save as a new trip{data.credit && " · 1 credit"}
      </button>}
    </div>}</div>
  </details>;
}

export function showComparison() {
  const el = document.querySelector<HTMLDetailsElement>("#compare-stay");
  if (el) el.open = true;
  (el ?? document.getElementById("trip-costs"))?.scrollIntoView({ block: "center" });
  el?.querySelector("input")?.focus({ preventScroll: true });
}

export function BudgetBreakdown({ trip }: { trip: TripResponse }) {
  useEffect(() => {
    present(trip);
    if (window.location.hash === "#compare-stay") showComparison();
  }, [trip]);
  const d = trip.decision;
  if (!d) return <><NepalNotice trip={trip}/><p id="trip-costs" className="rounded-xl bg-amber-50 p-4 text-amber-950">Incomplete · {estimateNotice(trip)} {trip.role === "owner" ? "Create a new estimate to check current inputs." : "Detailed costs are private."}</p></>;
  const c = d.currency;
  return <section id="trip-costs" aria-label="Trip costs" className="my-4 min-w-0 space-y-3 rounded-2xl border border-slate-300 bg-white p-4 text-sm text-slate-900 [overflow-wrap:anywhere]">
    <NepalNotice trip={trip}/>
    <div>
      <p className="text-sm font-semibold text-slate-700">Estimate · {trip.createdAt?.slice(0,10)} · {d.party.travelers} {d.party.travelers === 1 ? "traveler" : "travelers"} · {d.days} {d.days === 1 ? "day" : "days"} · {d.nights} lodging {d.nights === 1 ? "night" : "nights"}</p>
      <h2 className="my-1 text-xl font-bold">{unlikely(d) ? "Unlikely to fit · estimated minimum exceeds budget, costs still missing" : verdictLabel[d.state]}{d.state === "OVER_BUDGET" && d.incomplete && " · costs still missing"}</h2>
      <p className="text-lg font-semibold">{totalLabel(d)}</p>
      {d.native.filter(n => n.currency !== c && d.lines.some(l => l.included && l.currency === n.currency && !l.converted)).map(n => <p key={n.currency}>Before conversion · {range(n.total,n.currency)}</p>)}
      <p>{d.scope === "remaining" ? "Remaining budget" : d.scope === "land" ? "Land budget" : "Party budget"} · {money(d.budget, c)}</p>
    </div>
    <p className="rounded-lg bg-amber-50 p-3 text-amber-950">{d.uncertainty}. {d.nextAction !== d.uncertainty && d.nextAction + "."} {d.incomplete && "Check the missing costs below."}</p>
    {d.comparable && d.remaining && d.paid != null && <div>
      <p>Paid in scope · {money(d.paid, c)}</p>
      <p>Still to pay · {d.incomplete && "Partial · "}{range(d.remaining, c)}</p>
      {d.difference && <p>Cost minus budget (+ over, − under){d.incomplete && " for priced items only"} · {range(d.difference, c)}</p>}
    </div>}
    <p>Prices · {d.reliability}. Schedule · {d.feasibility.state}.</p>
    <details>
      <summary className="cursor-pointer font-bold">Calculation and assumptions</summary>
      <div className="mt-3 space-y-2">
        <p>{d.party.adults} adults, {d.party.kids} children, {d.party.infants} infants. {d.party.rooms} rooms planned.</p>
        <p>{d.assumptions.join(" ")}</p>
        {d.lines.some(l => l.category === "flights" && l.included) && <p>{d.flight.origin} → {d.flight.route.join(" → ")} · {d.flight.type} · cabin {d.flight.cabin}</p>}
        <p>{d.feasibility.reasons.join(". ")}</p>
        {d.gaps.map(g => <p key={g}>{g}</p>)}
        {d.native.map(n => <p key={n.currency}>Priced items before conversion · {range(n.total, n.currency)}</p>)}
        {d.allocations.map((a,i) => <p key={i}>{a.name} · {a.days} days · {a.nights} nights · {a.subtotal ? range(a.subtotal,c) : "No separate subtotal"}</p>)}
        {d.shared && <p>Across stops · {range(d.shared,c)}</p>}
        {d.lines.map((l,i) => <div key={i} className="border-t py-2">
          <p className="font-semibold">{labels[l.category]} · {l.status} · {l.source}</p>
          <p>{l.explanation}</p>
          {l.original && l.unitPrice && <p>{l.quantity} × {range(l.unitPrice,l.currency)} per {l.unit} = {range(l.original,l.currency)}{l.paid > 0 && " · paid " + money(l.paid,l.currency)}</p>}
          {l.asOf && <p>As of {l.asOf}</p>}
          {l.rate && l.converted && <p>{range(l.converted,c)} at {l.rate.value} · {l.rate.source} · {l.rate.asOf}</p>}
        </div>)}
        <p>Calculation {d.version}. Verify current prices and availability directly.</p>
      </div>
    </details>
    {trip.role === "owner" && <>
      <Link href="/trips" className="block underline">Open My Trips to recover or save your plan</Link>
      {(!trip.rights || trip.rights.headId === trip.id) && <ExpenseEditor key={trip.id} trip={trip} />}
    </>}
    {trip.role === "owner" && (!trip.rights || trip.rights.headId===trip.id) && <Compare trip={trip} key={trip.id} />}
  </section>;
}
