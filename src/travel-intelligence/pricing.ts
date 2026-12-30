// Carries customer estimates as ranges through the existing engine. No second set of cost arithmetic:
// the engine prices the low case and the high case, and this file joins the two answers.
import type { TripInputData } from "@/types/trip";
import type { Category } from "@/lib/decision/categories";
import { calculate, type Decision, type FareLookup, type Line, type Stop } from "@/lib/decision/engine";
import { sumRanges, verdict } from "@/lib/decision/affordability";
import { labels } from "@/lib/decision/categories";
import { convert, minor, type Currency, type Range, type Rate } from "@/lib/decision/money";

/** ST-3C prices a calculator estimate inside the engine, with a new line source and optional parts. Reading it as text works with and without that change. */
export const isCustomerEstimate = (l: Line) => (l.source as string) === "estimate";
/** What this line proves about the cost while other details are open: a firm price, or only what is already paid. */
export function committed(l: Line, unitsConfirmed: boolean): number {
  if (!l.converted) return 0;
  const paid = l.paidConverted ?? 0, parts = (l as { parts?: { price: number; estimateHigh?: number; paid: number }[] }).parts;
  if (isCustomerEstimate(l)) {
    if (!parts) return paid;
    const sum = parts.reduce((n, p) => n + minor(p.estimateHigh === undefined ? p.price : p.paid, l.currency), 0), to = l.rate?.to ?? l.currency;
    return convert({ currency: l.currency, minor: sum }, to, l.rate ? [l.rate] : [])?.minor ?? paid;
  }
  return l.source === "customer" ? l.unit === "trip" || unitsConfirmed ? l.converted.low : 0 : l.source === "provider" && unitsConfirmed ? l.converted.low : 0;
}

/** A whole-category amount the customer thinks is about right. Decimal prices, as in the existing cost input. */
export type CustomerEstimate = { category: Category; low: number; high: number; currency: Currency; paid?: number; example?: true };
export type Priced = {
  input: TripInputData;
  decision: Decision;
  /** Categories priced from customer estimates. The engine alone would call these confirmed. */
  estimated: Category[];
  /** Estimates ignored because the customer already entered an amount. */
  superseded: Category[];
};

export function priceTrip(input: TripInputData, stops: Stop[], estimates: CustomerEstimate[] = [],
  rates: Rate[] = [], lookup?: FareLookup): Priced {
  const details = input.details ?? {};
  if (new Set(estimates.map(e => e.category)).size !== estimates.length) throw Error("Enter one estimate per category");
  const superseded = estimates.filter(e => details.costs?.some(c => c.category === e.category)).map(e => e.category);
  const used = estimates.filter(e => !superseded.includes(e.category));
  if (!used.length) return { input, decision: calculate(input, stops, rates, lookup), estimated: [], superseded };
  if (used.some(e => !(e.low <= e.high))) throw Error("Estimate range is reversed");
  if (used.some(e => (e.paid ?? 0) > e.high)) throw Error("The amount paid is more than the estimate");
  // Money already paid is the least this can cost.
  const price = (e: CustomerEstimate, end: "low" | "high") => end === "low" ? Math.max(e.low, e.paid ?? 0) : e.high;
  const run = (end: "low" | "high") => calculate({ ...input, details: { ...details,
    unknown: details.unknown?.filter(c => !used.some(e => e.category === c)),
    costs: [...(details.costs ?? []), ...used.map(e => ({ category: e.category, price: price(e, end), currency: e.currency,
      unit: "trip" as const, paid: e.paid ?? 0, ...(e.example ? { example: true as const } : {}) }))],
  } }, stops, rates, lookup);
  const low = run("low"), high = run("high");
  const estimated = used.map(e => e.category);
  return { input, estimated, superseded, decision: join(input, low, high, estimated) };
}

const span = (a: Range | null, b: Range | null): Range | null => a && b ? { low: a.low, high: b.high } : null;
function join(input: TripInputData, a: Decision, b: Decision, estimated: Category[]): Decision {
  const lines: Line[] = a.lines.map((l, i) => {
    const h = b.lines[i];
    if (h.category !== l.category || h.stop !== l.stop) throw Error("Estimate runs differ");
    if (!estimated.includes(l.category)) return l;
    return { ...l, unitPrice: span(l.unitPrice, h.unitPrice), original: span(l.original, h.original),
      converted: span(l.converted, h.converted), status: l.included && l.converted ? "estimated" : l.status,
      explanation: l.example ? l.explanation : "Customer estimate for this entire category across all stops" };
  });
  const total = span(a.total, b.total), remaining = span(a.remaining, b.remaining), compared = span(a.compared, b.compared);
  const priced = lines.filter(l => l.included && l.converted);
  const sources = Object.values(input.details?.sources ?? {});
  const unitsConfirmed = !!input.details?.confirmed && sources.every(s => s === "confirmed");
  // Same floor the engine uses, except that an estimate proves only the part already paid.
  const floor = priced.reduce((n, l) => {
    const firm = estimated.includes(l.category) ? l.paidConverted! : committed(l, unitsConfirmed);
    return n + firm - (a.scope === "remaining" && firm ? l.paidConverted! : 0);
  }, 0);
  const state = verdict(a.gaps.length || !compared ? { low: floor, high: floor } : compared,
    a.comparable ? a.budget : null, a.gaps.length > 0);
  const subtotal = (stop?: number) => {
    const group = priced.filter(l => l.stop === stop);
    return group.length ? sumRanges(group.map(l => l.converted!)) : null;
  };
  const widest = priced.slice().sort((x, y) => (y.converted!.high - y.converted!.low) - (x.converted!.high - x.converted!.low))[0];
  return { ...a, state, total, remaining, compared, lines, shared: subtotal(),
    difference: a.difference && b.difference ? { low: a.difference.low, high: b.difference.high } : null,
    native: a.native.map((n, i) => ({ ...n, total: { low: n.total.low, high: b.native[i].total.high } })),
    allocations: a.allocations.map((s, i) => ({ ...s, subtotal: subtotal(i) })),
    uncertainty: a.gaps.length ? a.uncertainty : widest && widest.converted!.low !== widest.converted!.high
      ? labels[widest.category] + " has the widest range" : a.uncertainty,
    nextAction: a.gaps[0] ?? (state === "OVER_BUDGET" ? "Review optional spending before booking" : "Check current prices before booking"),
    reliability: a.gaps.length ? "Limited information" : "Estimated" };
}
