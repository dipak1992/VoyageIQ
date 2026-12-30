// Explains the existing engine's answer. It never recomputes a line, and it keeps money separate from schedule and suitability.
import type { Category } from "@/lib/decision/categories";
import { labels } from "@/lib/decision/categories";
import type { Decision } from "@/lib/decision/engine";
import { sumRanges } from "@/lib/decision/affordability";
import { convert, type Currency, type Range, type Rate } from "@/lib/decision/money";
import type { ClassifiedPrice, EvidenceSummary } from "./evidence";
import { committed } from "./pricing";

export type FinancialState = "FITS_ASSUMPTIONS" | "COULD_EXCEED" | "OVER_BUDGET" | "INCOMPLETE" | "UNABLE_TO_COMPARE";
export const stateLabels: Record<FinancialState, string> = {
  FITS_ASSUMPTIONS: "Fits within the supplied assumptions", COULD_EXCEED: "Could exceed the budget",
  OVER_BUDGET: "Over budget", INCOMPLETE: "Incomplete", UNABLE_TO_COMPARE: "Unable to compare accurately",
};
export type CategoryCost = { category: Category; label: string; amount: Range };
export type Financial = {
  state: FinancialState; stateLabel: string;
  /** "firm" only when every included amount is a customer booking or entered amount that needs no review. */
  basis: "firm" | "estimated" | "example" | "incomplete";
  currency: Currency; scope: Decision["scope"];
  budget: number;
  /** Whole-trip cost. Payments never reduce it. A subtotal while `complete` is false. */
  total: Range | null;
  complete: boolean;
  /** What the engine compared with the budget. Differs from the total only for a remaining-cost budget. */
  compared: Range | null;
  /** max is null while prices are missing: the true ceiling is unknown. */
  shortfall: { min: number; max: number | null } | null;
  budgetLeft: { min: number; max: number } | null;
  paid: number | null;
  /** Payments that cannot be converted, so `paid` and `outstanding` leave them out. */
  paidElsewhere: { minor: number; currency: Currency }[];
  /** All the payments the customer recorded, when that is more than `paid` counts. */
  paidRecorded?: number;
  /** Paid on bookings that do not say which cost they belong to. It may already be in `paid`, or in `paidRecorded` when that is present. */
  paidUnmatched?: number;
  /** Payments for costs outside this budget's scope. */
  paidOutside: { category: Category; label: string; minor: number; currency: Currency }[];
  /** Cash still to pay. Separate from whether the whole trip fits. */
  outstanding: Range | null;
  confirmedCost: number; estimatedCost: Range;
  categories: CategoryCost[];
  /** Tenths of a percent of the total. Null when the total is a range or incomplete. */
  /** `certain` is false when another category could turn out higher. */
  largest: (CategoryCost & { sharePermille: number | null; certain: boolean }) | null;
  uncertainties: ({ type: "missing"; category: Category; label: string } |
    { type: "range"; category: Category; label: string; spread: number })[];
  /** Price ids, or categories the total does not list, where the customer's own booking or payment disagrees with the total. "paid" means a payment that could belong to several costs. While one could change the answer, the state is UNABLE_TO_COMPARE. */
  disputed?: string[];
  /** Every open item reported by the engine, unedited. */
  gaps: string[];
  engineVersion: string;
};

export function explainAffordability(decision: Decision, prices: ClassifiedPrice[], summary: EvidenceSummary, extraRates: Rate[] = []): Financial {
  const included = prices.filter(p => p.included), priced = included.filter(p => p.amount);
  const fxMissing = included.some(p => p.original && !p.amount);
  // While something is missing, only firm amounts can prove a failure. The engine calls every entered amount confirmed,
  // but evidence may show one is a guess, which proves only what is already paid. A price per person or per night
  // counts only once the group and dates are confirmed, as in the engine.
  const unitsConfirmed = !decision.gaps.some(g => g === "Confirm party, dates, budget and expense scope" || /^Confirm \w+$/.test(g));
  const proven = decision.lines.reduce((n, l, i) => {
    const p = prices[i];
    if (!p.included || !p.amount) return n;
    const guess = l.source === "customer" && ["planning_estimate", "historical_reference", "customer_estimate"].includes(p.kind);
    const floor = guess ? p.paidConverted ?? 0 : committed(l, unitsConfirmed);
    return n + floor - (decision.scope === "remaining" ? Math.min(floor, p.paidConverted ?? 0) : 0);
  }, 0);
  const unproven = decision.incomplete && proven <= decision.budget;
  const claimed: FinancialState = decision.state === "OVER_BUDGET" && !unproven ? "OVER_BUDGET"
    : !decision.comparable || !decision.compared || (decision.incomplete && fxMissing) ? "UNABLE_TO_COMPARE"
    : decision.incomplete || decision.state === "INCOMPLETE" ? "INCOMPLETE" : decision.state === "TIGHT" ? "COULD_EXCEED" : "FITS_ASSUMPTIONS";
  const { compared, budget, incomplete } = decision;
  /* A booking or payment that disagrees with the total is a second possible cost. The total stays as entered, and the answer must hold for both. */
  const rates = [...decision.lines.flatMap(l => l.rate ? [l.rate] : []), ...extraRates];
  const inTrip = (r: Range | null, currency: Currency): Range | null => { const [low, high] = [r?.low, r?.high].map(n => n === undefined ? undefined : convert({ currency, minor: n }, decision.currency, rates)?.minor); return low === undefined || high === undefined ? null : { low, high }; };
  const disputed = prices.flatMap((p, i) => {
    if (!p.included || !p.amount || !p.disputedBy?.length) return [];
    const own = p.amount, base = decision.lines[i].currency;
    const others = p.disputedBy.map(d => { const o = inTrip(d.amount, d.currency), now = d.uses ? inTrip(d.uses, base) : own;
      // Part of the stops says nothing about the rest, which may cost as much as the total holds for all of them.
      return o && now && (d.atLeast ? { less: 0, more: Math.max(0, o.high) } : { less: o.low - now.low, more: o.high - now.high }); });
    return [{ id: p.id, known: others.every(o => o), less: Math.min(0, ...others.map(o => o ? o.less : 0)), more: Math.max(0, ...others.map(o => o ? o.more : 0)) }];
  });
  // A booking for something the total does not list comes on top of it.
  for (const u of summary.unlisted ?? []) { const all = u.amounts.map(a => a.currency && inTrip(a.amount, a.currency)); disputed.push({ id: u.category, known: all.every(o => o), less: 0, more: sumRanges(all.filter((o): o is Range => !!o)).high }); }
  // A budget for what is left to pay is lower when the customer has recorded more payments than it counts.
  const extra = summary.paidMore;
  if (extra && decision.scope === "remaining") disputed.push({ id: extra.ids[0] ?? "paid", known: true, less: extra.counted - extra.upTo, more: 0 });
  const doubt = disputed.some(d => !d.known), less = disputed.reduce((n, d) => n + d.less, 0), more = disputed.reduce((n, d) => n + d.more, 0);
  const holds = !disputed.length || claimed === "INCOMPLETE" || claimed === "UNABLE_TO_COMPARE" || (!doubt && (claimed === "OVER_BUDGET" ? (incomplete ? proven : compared!.low) + less > budget : claimed === "COULD_EXCEED" || compared!.high + more <= budget));
  const state: FinancialState = holds ? claimed : "UNABLE_TO_COMPARE", shown = compared && { low: Math.max(0, compared.low + less), high: compared.high + more }, open = !holds || doubt;
  const over = (n: number) => Math.max(0, n - budget), left = (n: number) => Math.max(0, budget - n);
  const byCategory = new Map<Category, Range[]>();
  for (const p of priced) byCategory.set(p.category, [...(byCategory.get(p.category) ?? []), p.amount!]);
  const categories = [...byCategory].map(([category, list]) => ({ category, label: labels[category], amount: sumRanges(list) }));
  const top = categories.reduce<CategoryCost | null>((a, b) => !a || b.amount.high > a.amount.high ? b : a, null);
  const total = decision.total;
  const exact = !!total && !incomplete && !disputed.length && total.low === total.high && total.low > 0;
  const firm = (p: ClassifiedPrice) => p.kind === "customer_booking" || p.kind === "customer_actual";
  const missing = [...new Set(included.filter(p => !p.amount).map(p => p.category))];
  const spreads = categories.filter(c => c.amount.high > c.amount.low && !missing.includes(c.category))
    .sort((a, b) => (b.amount.high - b.amount.low) - (a.amount.high - a.amount.low));
  return {
    state, stateLabel: stateLabels[state],
    basis: summary.examples.length ? "example" : incomplete ? "incomplete" : included.every(firm) && !summary.needsReview ? "firm" : "estimated",
    currency: decision.currency, scope: decision.scope, budget, total: total && { ...total }, complete: !incomplete,
    compared: compared && { ...compared },
    shortfall: decision.comparable && shown && !open ? { min: over(shown.low), max: incomplete ? null : over(shown.high) } : null,
    budgetLeft: decision.comparable && shown && !open && !incomplete ? { min: left(shown.high), max: left(shown.low) } : null,
    paid: decision.paid, ...(summary.paidMore && summary.paidMore.recorded > summary.paidMore.counted ? { paidRecorded: summary.paidMore.recorded, ...(summary.paidMore.upTo > summary.paidMore.recorded ? { paidUnmatched: summary.paidMore.upTo - summary.paidMore.recorded } : {}) } : summary.paidMore ? { paidUnmatched: summary.paidMore.upTo - summary.paidMore.counted } : {}), paidElsewhere: [...included.filter(p => p.paid?.minor && p.paidConverted === null && !summary.paidForeign?.some(x => x.currency === p.paid!.currency)).map(p => ({ ...p.paid! })), ...(summary.paidForeign ?? []).map(p => ({ ...p }))],
    paidOutside: [...(summary.paidOutside ?? []), ...prices.filter(p => !p.included && p.paid?.minor && !summary.paidOutside?.some(x => x.category === p.category)).map(p => ({ category: p.category, label: p.label, ...p.paid! }))],
    outstanding: decision.remaining && { ...decision.remaining },
    confirmedCost: priced.filter(firm).reduce((n, p) => n + p.amount!.low, 0),
    estimatedCost: sumRanges(priced.filter(p => !firm(p)).map(p => p.amount!)),
    categories, largest: top && top.amount.high > 0
      ? { ...top, sharePermille: exact ? Math.round(top.amount.low * 1000 / total!.low) : null, certain: !disputed.length && categories.every(c => c.category === top.category || c.amount.high <= top.amount.low) } : null,
    uncertainties: [...missing.map(category => ({ type: "missing" as const, category, label: labels[category] })),
      ...spreads.map(c => ({ type: "range" as const, category: c.category, label: c.label, spread: c.amount.high - c.amount.low }))],
    ...(disputed.length ? { disputed: disputed.map(d => d.id) } : {}), gaps: [...decision.gaps], engineVersion: decision.version,
  };
}
