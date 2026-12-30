import type { TripInputData, ItineraryDay } from "@/types/trip";
import { tripInputSchema } from "@/lib/validators/trip-input";
import { COST_PROFILES } from "@/lib/budget/engine";
import { ordinal } from "./calendar";
import { costQuantities, type Unit, type Cost } from "./contract";
import { categories, labels, type Category } from "./categories";
import { feasibility } from "./feasibility";
import { amount, convert, minor, type Currency, type Range, type Rate } from "./money";

// Only server adapters may supply quotes. A quote covers the entire requested party and route.
export type FlightRequest = {
  origin: string; route: string[]; departure?: string; end?: string; travelers: number;
  adults: number; children: number; infants: number; ages: number[]; type: "return" | "one-way"; cabin: string;
};
export type FareLookup = (request: FlightRequest) => {
  range: Range; currency: Currency; provider: string; asOf: string;
} | null;

export const VERSION = "st1b.1";
export type Stop = { name: string; country: string; costIndex?: number; daysAllocated: number; itinerary?: ItineraryDay[] };
export type Line = {
  category: Category; stop?: number; included: boolean; unit: Unit; quantity: number;
  example?:true;
  parts?: Cost["parts"];
  source: "customer" | "estimate" | "reference" | "assumption" | "unknown" | "provider";
  status: "confirmed" | "estimated" | "missing" | "excluded";
  currency: Currency; unitPrice: Range | null; original: Range | null; converted: Range | null;
  paid: number; paidConverted: number | null; explanation: string; asOf?: string; rate?: Rate;
};
import { verdict, sumRanges, type Verdict } from "./affordability";
export { verdict, sumRanges, type Verdict };
const fixed = (value: number) => ({ low: amount(value), high: value });
const extend = (range: Range, q: number) => ({ low: amount(range.low * q), high: amount(range.high * q) });

export function calculate(raw: TripInputData, stops: Stop[], rates: Rate[] = [], lookup?: FareLookup) {
  const input = tripInputSchema.parse(raw);
  const { days, travelers, currency, kids } = input;
  const d = input.details ?? {};
  const infants = d.infants ?? 0;
  const rooms = d.rooms ?? Math.ceil(travelers / 2);
  const adults = travelers - kids - infants;
  const assumptions = ["Undated USD planning profiles. Check prices and opening times before booking."];
  const gaps = new Set<string>();
  const scope = d.scope ?? "total";
  const mode = d.mode ?? "air";
  const overnight = d.overnightAfterDays ?? [];
  const nights = d.checkIn && d.checkOut ? ordinal(d.checkOut) - ordinal(d.checkIn) : days - 1 - overnight.length;
  const needStay = days - 1 - overnight.length > 0;
  const nepal = stops.some(stop => stop.country.toLowerCase() === "nepal");
  if (d.destinations && (stops.length !== d.destinations.length ||
      d.destinations.some((name,i) => name.toLowerCase() !== stops[i].name.toLowerCase())))
    throw Error("Requested destinations do not match the itinerary");
  if (!stops.length || stops.some(stop => !Number.isInteger(stop.daysAllocated) || stop.daysAllocated < 1 ||
    (stop.itinerary && stop.itinerary.length !== stop.daysAllocated)) ||
    stops.reduce((a,b) => a + b.daysAllocated, 0) !== days) throw Error("Stop days must match trip duration");
  if (!d.confirmed) gaps.add("Confirm party, dates, budget and expense scope");
  for (const [key, source] of Object.entries(d.sources ?? {})) if (source !== "confirmed") gaps.add("Confirm " + key);
  if (kids || infants) assumptions.push("Children and infants use the full planning allowance until actual charges are entered.");
  if (!d.rooms && needStay) assumptions.push("Assuming two people per room, rounded up. Confirm occupancy.");
  if (!input.departureDate) assumptions.push("Travel dates are open. No date-specific prices.");
  if ((input.travelerType !== "solo" && travelers === 1) || (input.travelerType === "couple" && travelers !== 2)) gaps.add("Check party size for this travel style");
  const flight: FlightRequest = { adults, children: kids, infants, ages: input.kidAges, origin: input.departureCity, route: stops.map(s => s.name), departure: input.departureDate,
    end: d.returnDate, travelers, type: d.flightType ?? "return", cabin: d.cabin ?? "unspecified" };
  const lines: Line[] = [];
  function line(category: Category, unit: Unit, q: number, price: Range | null, source: Line["source"],
    explanation: string, stop?: number, originalCurrency: Currency = currency, paid = 0, asOf?: string, included = true) {
    const original = price && extend(price, q);
    if (original && (original.low > original.high || paid > original.low || !q)) throw Error("Check cost and amount paid");
    const fx = (n: number) => convert({ currency: originalCurrency, minor: n }, currency, rates);
    const low = original && fx(original.low);
    const high = original && fx(original.high);
    const converted = low && high ? { low: low.minor, high: high.minor } : null;
    if (included && !converted) gaps.add(original ? `Missing ${originalCurrency} to ${currency} exchange rate` : `Add ${labels[category].toLowerCase()} or review scope`);
    lines.push({ category, stop, included, unit, quantity: q, unitPrice: price, original, converted, source,
      status: !included ? "excluded" : !original ? "missing" : source === "customer" ? "confirmed" : "estimated",
      currency: originalCurrency, paid, paidConverted: paid ? fx(paid)?.minor ?? null : 0, explanation, asOf, rate: low?.rate });
  }
  const quantities = costQuantities(input, nights);
  const defaultCategories: Category[] = ["food", "activities", "transport", "taxes", "visa_permits"];
  if (needStay) defaultCategories.push("accommodation");
  if (mode === "air") defaultCategories.push("flights", "airport_transfer");
  if (mode === "ground" || stops.length > 1 || nepal || overnight.length) defaultCategories.push("intercity");
  if (nepal) defaultCategories.push("guide", "insurance");
  const startNight = d.checkIn && input.departureDate ? ordinal(d.checkIn) - ordinal(input.departureDate) : 0;
  let offset = 0;
  const allocations = stops.map(stop => {
    const first = offset;
    offset += stop.daysAllocated;
    let count = 0;
    for (let n = first; n < Math.min(offset, days - 1); n++) {
      if (d.checkIn ? n >= startNight && n < startNight + nights : !overnight.includes(n + 1)) count++;
    }
    return { name: stop.name, country: stop.country, days: stop.daysAllocated, nights: count, costIndex: stop.costIndex };
  });
  for (const category of categories) {
    const cost = d.costs?.find(c => c.category === category);
    const excluded = d.excluded?.includes(category) || (scope === "land" && category === "flights") ||
      (d.included && !d.included.includes(category));
    const active = !!cost || !!d.unknown?.includes(category) || !!d.locked?.includes(category) || (d.included ?? defaultCategories).includes(category);
    if (!active && !excluded) continue;
    if (category === "accommodation" && !excluded && nights + overnight.length < days - 1)
      gaps.add("Confirm uncovered lodging nights");
    if (cost) {
      const q = cost.quantity ?? quantities[cost.unit];
      const estimate = cost.estimateHigh != null;
      const price = {low:minor(cost.price,cost.currency), high:minor(cost.estimateHigh ?? cost.price,cost.currency)};
      line(category, cost.unit, q, price, estimate ? "estimate" : "customer",
        cost.example ? "Fictional example price" : estimate ? "Planning estimate from calculator" :
          "Customer price covers this entire category across all stops", undefined, cost.currency,
        minor(cost.paid, cost.currency), cost.asOf, !excluded);
      if (cost.parts) lines[lines.length-1].parts = cost.parts;
      if (cost.example) lines[lines.length-1].example=true;
      continue;
    }
    if (excluded) {
      line(category, "trip", 1, null, "unknown", "Outside budget scope", undefined, currency, 0, undefined, false);
      continue;
    }
    if (d.unknown?.includes(category)) {
      line(category, "trip", 1, null, "unknown", "Party total unknown. Enter a price to complete this category.");
      continue;
    }
    if (category === "accommodation" && !d.rooms && needStay) gaps.add("Confirm room count and occupancy");
    if (category === "flights" && lookup && flight.departure && (flight.end || flight.type === "one-way") && d.cabin) {
      const quote = lookup(flight);
      if (quote?.provider.trim() && Number.isFinite(Date.parse(quote.asOf)) && quote.range.low > 0) {
        line(category, "trip", 1, quote.range, "provider", quote.provider, undefined, quote.currency, 0, quote.asOf);
        continue;
      }
    }
    if (category === "flights" || !["accommodation", "food", "activities", "transport"].includes(category) ||
        (category === "accommodation" && !nights)) {
      line(category, "trip", 1, null, "unknown", category === "flights"
        ? `${flight.origin} → ${flight.route.join(" → ")} · ${flight.type}, ${flight.cabin}, ${travelers} travelers. No matching fare.`
        : "No price supplied for this trip");
      continue;
    }
    allocations.forEach((stop, i) => {
      const lodging = category === "accommodation";
      const q = lodging ? rooms * stop.nights : travelers * stop.days;
      if (!q) return;
      const p = stop.costIndex ? COST_PROFILES[stop.costIndex] : undefined;
      const profile = p ? p[category === "transport" ? "localTransport" : category as "accommodation" | "food" | "activities"] : null;
      const low = lodging && d.comfort === "comfort" ? profile?.realistic : profile?.min;
      const high = lodging && d.comfort === "economy" ? profile?.realistic : profile?.premium;
      line(category, lodging ? "room-night" : "traveler-day", q, low && high ? { low: low * 100, high: high * 100 } : null,
        profile ? "assumption" : "unknown", `${stop.name} · ${lodging ? rooms + " rooms × " + stop.nights + " nights" : travelers + " travelers × " + stop.days + " days"} · ${profile ? "USD profile " + stop.costIndex : "no reference"}`, i, "USD");
    });
  }
  const included = lines.filter(l => l.included);
  const priced = included.filter(l => l.converted);
  if (!priced.length) gaps.add("No comparable prices in scope");
  const total = sumRanges(priced.map(l => l.converted!));
  const paid = priced.reduce((n,l) => amount(n + l.paidConverted!), 0);
  const remaining = { low: total.low - paid, high: total.high - paid };
  const compared = scope === "remaining" ? remaining : total;
  const budget = minor(input.budget, currency);
  const comparable = priced.length > 0 && (!d.sources?.budget || d.sources.budget === "confirmed") &&
    (!d.sources?.currency || d.sources.currency === "confirmed");
  // A tentative assumption alone must not produce a definitive failure.
  const unitsConfirmed = d.confirmed && Object.values(d.sources ?? {}).every(source => source === "confirmed");
  const unavoidable = priced.filter(l => (l.status === "confirmed" && (l.unit === "trip" || unitsConfirmed)) ||
    (l.source === "provider" && unitsConfirmed));
  // Only paid deposits and confirmed portions of a mixed estimate are
  // unavoidable. Convert the subtotal once, as for the category total.
  const deposits = priced.filter(l => l.source === "estimate").reduce((n, l) => {
    const committed = l.parts?.reduce((sum,p) => sum + minor(p.estimateHigh == null ? p.price : p.paid,l.currency),0) ?? l.paid;
    const converted = convert({currency:l.currency,minor:committed}, currency, rates)!;
    return n + converted.minor - (scope === "remaining" ? l.paidConverted! : 0);
  }, 0);
  const floor = deposits + unavoidable.reduce((n,l) => n + l.converted!.low - (scope === "remaining" ? l.paidConverted! : 0), 0);
  const state = verdict(gaps.size ? fixed(floor) : compared, comparable ? budget : null, gaps.size > 0);
  const subtotal = (stop?: number) => {
    const group = priced.filter(l => l.stop === stop);
    return group.length ? sumRanges(group.map(l => l.converted!)) : null;
  };
  const native = [...new Set(included.filter(l => l.original).map(l => l.currency))].map(currency => ({
    currency, total: sumRanges(included.filter(l => l.currency === currency && l.original).map(l => l.original!)),
  }));
  const widest = priced.slice().sort((a,b) => (b.converted!.high - b.converted!.low) - (a.converted!.high - a.converted!.low))[0];
  const uncertainty = [...gaps].find(g => g.startsWith("Missing ") || g.startsWith("Add flights")) ?? [...gaps][0] ?? (widest && widest.converted!.low !== widest.converted!.high
    ? labels[widest.category] + " has the widest range" : "Check for unlisted charges");
  return { version: VERSION, state, currency, budget, scope, comparable,
    total: priced.length ? total : null, paid: priced.length ? paid : null,
    remaining: priced.length ? remaining : null, compared: priced.length ? compared : null,
    difference: comparable ? { low: compared.low - budget, high: compared.high - budget } : null,
    incomplete: !!gaps.size, gaps: [...gaps], assumptions, uncertainty, lines, flight,
    nextAction: [...gaps][0] ?? (state === "OVER_BUDGET" ? "Review optional spending before booking" : "Check current prices before booking"),
    party: { adults, kids, infants, travelers, rooms }, nights, days, native, shared: subtotal(),
    allocations: allocations.map((a,i) => ({ ...a, subtotal: subtotal(i) })),
    reliability: gaps.size ? "Limited information" : priced.every(l => l.status === "confirmed") ? "Primarily confirmed" : "Estimated",
    feasibility: feasibility(input, stops.flatMap(s => s.itinerary ?? []), stops.length, nights),
  };
}
export type Decision = ReturnType<typeof calculate>;
