import type { TripInputData } from "@/types/trip";
import { tripInputSchema } from "../validators/trip-input";
import { minor } from "./money";
import { calculate, sumRanges, verdict, VERSION, type Decision } from "./engine";

export type Snapshot = { input: TripInputData; decision: Decision };

// Only read server-written envelopes. No implicit refresh of historical prices.
export function snapshot(value: unknown, seriesId?:string|null): Snapshot | null {
  const saved = value as Snapshot | null;
  const d = saved?.decision;
  if (!saved || !d || d.version !== VERSION || !tripInputSchema.safeParse(saved.input).success ||
      d.currency !== saved.input.currency || d.party?.travelers !== saved.input.travelers ||
      d.budget !== minor(saved.input.budget, d.currency) || d.days !== saved.input.days ||
      !Array.isArray(d.lines) || !Array.isArray(d.allocations) || !d.allocations.length ||
      !Array.isArray(d.assumptions) || !Array.isArray(d.native) || !d.flight ||
      !Array.isArray(d.feasibility?.reasons) || !Array.isArray(d.gaps) ||
      d.incomplete !== !!d.gaps.length) return null;
  if (d.comparable && (!d.total || !d.compared || !d.remaining || d.paid == null)) return null;
  if (!d.incomplete && (!d.comparable || !d.compared ||
      d.lines.some(l => l.included && !l.converted) || verdict(d.compared,d.budget,false) !== d.state)) return null;
  if (d.incomplete && !["OVER_BUDGET","INCOMPLETE"].includes(d.state)) return null;
  // Before item-level attribution, a check only carried the series marker.
  if(seriesId?.startsWith("check-example-") && saved.input.details?.attributed!==true){
    const input=structuredClone(saved.input), decision=structuredClone(d);
    if(input.details){
      input.details.attributed=true;
      for(const c of input.details.costs??[])c.example=true;
    }
    for(const l of decision.lines) if(l.source==="customer"){l.example=true;l.explanation="Older example. Verify the source of each price.";}
    return {input,decision};
  }
  return saved;
}

export function alternative(saved: Snapshot, quote?: number) {
  const { input, decision: before } = saved;
  const details = input.details ?? {};
  const protectedStay = !!details.constraints?.length || (!!input.accessibility?.length && quote === undefined) ||
    details.locked?.includes("accommodation") ||
    !before.lines.some(l => l.included && l.category === "accommodation" && l.source === "assumption");
  if (quote !== undefined && (!Number.isFinite(quote) || quote <= 0)) throw Error("Invalid quote");
  const revised = protectedStay ? input : {
    ...input, details: quote === undefined ? { ...details, comfort: "economy" as const } :
      { ...details, costs: [...(details.costs ?? []), { category: "accommodation" as const, unit: "trip" as const,
        currency: before.currency, price: quote, paid: 0 }] },
  };
  // Reuse the original dated rates and fare evidence. Do not reprice protected categories.
  const rates = before.lines.flatMap(l => l.rate ? [l.rate] : []);
  const fare = before.lines.find(l => l.source === "provider" && l.category === "flights");
  const decision = calculate(revised, before.allocations.map(a => ({ ...a, daysAllocated: a.days })), rates, () =>
    fare?.original && fare.asOf ? { range: fare.original, currency: fare.currency, provider: fare.explanation, asOf: fare.asOf } : null);
  decision.feasibility = before.feasibility; // The complete itinerary is copied unchanged.
  // Only lodging varies. Repricing any shared line would invalidate this comparison.
  const shared = (d: Decision) => d.lines.filter(l => l.category !== "accommodation");
  const lodging = (d: Decision) => sumRanges(d.lines.flatMap(l =>
    l.included && l.category === "accommodation" && l.converted ? [l.converted] : []));
  const originalStay = lodging(before), replacement = lodging(decision);
  const changed = !protectedStay && (replacement.low !== originalStay.low || replacement.high !== originalStay.high);
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  // Compare named primitives. PostgreSQL JSONB does not preserve object key order.
  const sharedKey = (d: Decision) => shared(d).map(l => [l.category, l.stop, l.included, l.currency,
    l.unit, l.quantity, l.status, l.paid, l.paidConverted, l.original?.low, l.original?.high,
    l.converted?.low, l.converted?.high, l.source, l.asOf, l.rate?.value]);
  const comparable = !protectedStay && !before.incomplete && !decision.incomplete &&
    before.comparable && decision.comparable && before.currency === decision.currency &&
    before.scope === decision.scope && before.nights === decision.nights &&
    before.party.rooms === decision.party.rooms && before.party.travelers === decision.party.travelers &&
    before.flight.departure === decision.flight.departure && before.flight.end === decision.flight.end &&
    same(sharedKey(before), sharedKey(decision));
  const savings = comparable ? changed
    ? { low: originalStay.low - replacement.high, high: originalStay.high - replacement.low }
    : { low: 0, high: 0 } : null;
  const outcome = !savings ? "insufficient" : savings.low > 0 ? "guaranteed" :
    savings.high < 0 ? "more_expensive" : savings.high === 0 && savings.low === 0 ? "equivalent" :
    savings.high > 0 ? "possible" : "no_saving";
  const reason = {
    insufficient: "No reliable savings. Incomplete prices, protected lodging or different assumptions.",
    guaranteed: "Lower across the full estimated range.",
    equivalent: "Equivalent lodging cost.",
    more_expensive: "More expensive across the full range. Keep your original stay.",
    no_saving: "No savings at this price.",
    possible: "Ranges overlap. Savings are uncertain.",
  }[outcome];
  return { snapshot: { input: revised, decision }, preview: {
    original: originalStay, revised: replacement, currency: decision.currency, savings, reason, outcome,
    change: !changed ? "No change" : quote ? "Use your lodging quote for the full stay" : "Use the economy lodging range",
    uncertainty: decision.uncertainty, canApply: !!savings && savings.high > 0,
  } };
}
export type Preview = ReturnType<typeof import("./preview").compareStay>["preview"];
