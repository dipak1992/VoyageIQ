import { daysBetween } from "@/travel-intelligence";
import { currentPrice, financialQuestion, type Coverage } from "./financial";
import type { Booking, PriceEvidence, TripPlan, TravelDecision } from "@/travel-intelligence";
import type { Snapshot } from "../decision/snapshot";
import type { Line } from "../decision/engine";
import type { Currency } from "../decision/money";
import type { Category } from "../decision/categories";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual as same } from "node:util";
import { project, type Segment } from "./route";

export type Payment = { id: string; costId: string; bookingId?: string; minor: number; currency: Currency };
type Cost = { id: string; line: Line };
export type Allocation = {
  bookingId: string;
  costId: string;
  minor: number;
  currency: Currency;
  sourceId: string;
  coverage?: Coverage;
};
export type Ledger = {
  enriched?: boolean;
  plan: TripPlan;
  costs: Cost[];
  payments: Payment[];
  prices: PriceEvidence[];
  allocations: Allocation[];
  routes: Record<string, Segment>;
  previous?: { from?: string; to?: string; travelers: number; rooms: number; stops: string[] };
};
const key = (l: Line) => l.category + "/" + (l.stop ?? "trip");
const valid = (n: number) => Number.isSafeInteger(n) && n >= 0;
const unique = (ids: string[]) => ids.every(Boolean) && new Set(ids).size === ids.length;
const allowed: Record<Booking["type"], Category[]> = {
  flight: ["flights", "intercity"],
  stay: ["accommodation"],
  train: ["intercity", "transport"],
  restaurant: ["food"],
  activity: ["activities"],
  transfer: ["transport", "airport_transfer", "intercity"],
  other: [],
};
export const dateReview = "Are the recorded prices still valid for these travel dates?";
const clarify = "Which booking and payment belongs to each cost? Confirm the amounts separately.";

// A cost is one recorded line, not another price to add. Only explicit foreign
// keys can link payments, and two equal installments keep their own identities.
export function reconcile(snapshot: Snapshot, ledger: Ledger, d: TravelDecision, now: string) {
  const { plan, costs, payments, allocations, prices, routes } = ledger;
  const f = d.financial;
  if (!f || d.restriction.state !== "none") return "Confirm the location and review the route restrictions.";
  if (
    f.disputed?.length ||
    f.paidUnmatched ||
    f.paidElsewhere.length ||
    f.state === "UNABLE_TO_COMPARE" ||
    (f.paidRecorded !== undefined && f.paidRecorded !== f.paid) ||
    d.evidence.summary.conflicts.length
  )
    return "Confirm the booking prices, payments and exchange rates before comparing.";
  const all = [
    ...plan.trip.stops,
    ...plan.legs,
    ...plan.stays,
    ...plan.activities,
    ...plan.bookings,
    ...costs,
    ...payments,
    ...prices,
  ];
  if (
    !unique(all.map((x) => x.id)) ||
    !unique(costs.map((c) => key(c.line))) ||
    !same(
      costs.map((c) => c.line),
      snapshot.decision.lines,
    )
  )
    return clarify;
  if (
    !unique(allocations.map((a) => a.costId)) ||
    !unique(allocations.map((a) => a.bookingId)) ||
    !unique(allocations.map((a) => a.sourceId))
  )
    return clarify;
  for (const { id, line: l } of costs) {
    const parts = payments.filter((p) => p.costId === id);
    if (
      !valid(l.paid) ||
      parts.reduce((n, p) => n + p.minor, 0) !== l.paid ||
      parts.some((p) => !valid(p.minor) || p.minor === 0 || p.currency !== l.currency) ||
      (l.paid &&
        (!l.original ||
          l.original.low < l.paid ||
          (!l.included && !snapshot.input.details?.excluded?.includes(l.category))))
    )
      return clarify;
    if (l.included && l.original && (!l.converted || l.paidConverted === null))
      return "What exchange rate should we use for the missing conversion?";
  }
  if (
    payments.some(
      (p) =>
        !costs.some((c) => c.id === p.costId) ||
        (p.bookingId !== undefined &&
          !allocations.some((a) => a.bookingId === p.bookingId && a.costId === p.costId)),
    )
  )
    return clarify;
  // A confirmed service is already an obligation even without a Booking row.
  // This preview cannot split a package, infer its fare or infer a refund.
  const linked = new Set<string>();
  for (const row of [...plan.legs, ...plan.stays, ...plan.activities]) {
    if (row.status === "cancelled") return "Confirm the cancellation cost and any refund separately.";
    const booking = plan.bookings.find((b) => b.id === row.bookingId);
    if (row.bookingId && !booking) return clarify;
    if (row.status === "unconfirmed" || row.status === "suggested") continue;
    if (
      !booking ||
      linked.has(booking.id) ||
      !["customer_confirmed", "provider_confirmed"].includes(booking.status) ||
      !allocations.some((a) => a.bookingId === booking.id)
    )
      return clarify;
    linked.add(booking.id);
    const kind =
      "mode" in row
        ? row.mode === "flight"
          ? "flight"
          : row.mode === "train"
            ? "train"
            : "transfer"
        : "checkIn" in row
          ? "stay"
          : row.kind === "meal"
            ? "restaurant"
            : row.kind === "activity"
              ? "activity"
              : "transfer";
    if (kind !== booking.type || ("stopId" in row && booking.stopId !== row.stopId)) return clarify;
    if (
      "mode" in row &&
      row.mode === "flight" &&
      !prices
        .find((p) => p.id === allocations.find((a) => a.bookingId === booking.id)?.sourceId)
        ?.covers?.includes(row.id)
    )
      return clarify;
  }
  for (const b of plan.bookings) {
    if (b.status === "unconfirmed" && !b.paid) continue;
    if (b.status === "cancelled") return "What cancellation loss and refund can you verify separately?";
    if (!allocations.some((a) => a.bookingId === b.id)) return clarify;
  }
  // Project explicit foreign keys into the same eligibility contract used
  // before the optional worker. No title, recency or amount-only matching.
  const question=financialQuestion(snapshot, plan.bookings.map(b=>{
    const a=allocations.find(x=>x.bookingId===b.id);
    const costIndex=costs.findIndex(c=>c.id===a?.costId);
    const proof=prices.find(p=>p.id===a?.sourceId);
    return {
      id:b.id, status:b.status, type:b.type, paid:b.paid,
      payments:payments.filter(p=>p.bookingId===b.id).map(({id,currency,minor})=>({id,currency,minor})),
      link:a && {costIndex,sourceId:a.sourceId,bookingId:a.bookingId,minor:a.minor,
        category:proof?.category,currency:a.currency,verification:proof?.verification,coverage:a.coverage}
    };
  }));
  if (question) return question;
  for (const a of allocations) {
    const b = plan.bookings.find((b) => b.id === a.bookingId),
      l = costs.find((c) => c.id === a.costId)?.line;
    const proof = prices.find((p) => p.id === a.sourceId);
    if (b && a.coverage) {
      const party = snapshot.decision.party;
      const members = new Set(plan.party.members?.map(m=>m.id));
      if (b.who !== undefined && (members.size!==party.travelers ||
          b.who.length!==party.travelers || !unique(b.who) || b.who.some(id=>!members.has(id)))) return clarify;
      if (b.quantity !== undefined) {
        const expected=b.type==="stay" ? party.rooms : b.type==="flight" || b.type==="train" ? party.travelers : l?.quantity;
        if (b.quantity!==expected) return clarify;
      }
      if (proof?.travelDates && (proof.travelDates.from!==plan.trip.startOn || proof.travelDates.to!==plan.trip.endOn)) return dateReview;
      if (b.type==="stay") {
        const stays=plan.stays.filter(s=>s.bookingId===b.id);
        const stay=stays[0], stop=plan.trip.stops.find(s=>s.id===b.stopId);
        const nights=snapshot.decision.nights;
        if (stays.length!==1 || !linked.has(b.id) || !stop || stay.stopId!==stop.id ||
            stay.checkIn!==(snapshot.input.details?.checkIn ?? stop.arriveOn) ||
            stay.checkOut!==(snapshot.input.details?.checkOut ?? stop.leaveOn) ||
            daysBetween(stay.checkIn,stay.checkOut)!==nights ||
            (stay.nights!==undefined && stay.nights!==nights) ||
            (stay.rooms!==undefined && stay.rooms!==party.rooms) ||
            (stay.maxGuestsPerRoom!==undefined && stay.maxGuestsPerRoom*party.rooms<party.travelers) ||
            (b.start && !b.start.local.startsWith(stay.checkIn+"T")) ||
            (b.end && !b.end.local.startsWith(stay.checkOut+"T"))) return clarify;
      }
    }
    if (
      !b ||
      !l ||
      !proof ||
      !allowed[b.type].includes(l.category) ||
      (b.type === "flight" && !linked.has(b.id)) ||
      (!l.included && !snapshot.input.details?.excluded?.includes(l.category)) ||
      (proof.party && (proof.party.travelers!==snapshot.input.travelers ||
        (proof.party.rooms!==undefined && proof.party.rooms!==snapshot.decision.party.rooms))) ||
      proof.category !== l.category ||
      proof.stop !== l.stop ||
      proof.source !== "customer_booking" ||
      proof.verification !== "verified" ||
      proof.cancellation ||
      !valid(a.minor) ||
      a.currency !== l.currency ||
      proof.currency !== l.currency ||
      proof.amount?.low !== a.minor ||
      proof.amount.high !== a.minor ||
      !l.original ||
      l.original.low !== a.minor ||
      l.original.high !== a.minor ||
      l.source !== "customer" ||
      l.example ||
      l.paid !== (b.paid?.minor ?? 0) ||
      (b.paid && b.paid.currency !== l.currency) ||
      payments.some((p) => p.costId === a.costId && p.bookingId !== b.id)
    )
      return clarify;
  }
  for (const p of prices) {
    if (
      !currentPrice(p,Date.parse(now)) ||
      p.cancellation ||
      p.verification === "conflicting" ||
      (p.source === "customer_booking" && !allocations.some((a) => a.sourceId === p.id)) ||
      (p.amount &&
        !costs.some(
          (c) =>
            c.line.category === p.category &&
            c.line.stop === p.stop &&
            c.line.currency === p.currency &&
            same(c.line.original, p.amount),
        ))
    )
      return "Which price is still valid for these dates? Verify any refund separately.";
  }

  try {
    if (ledger.enriched || Object.keys(routes).length) project(plan, routes);
  } catch {
    return "Confirm the travelers, airports and time zones for each flight.";
  }
  if (
    plan.party.split &&
    plan.legs.some((l) => !plan.bookings.find((b) => b.id === l.bookingId)?.who?.length)
  )
    return "Who travels on each leg?";
  if (
    d.evidence.prices.some((p) => p.included && ["expired", "stale"].includes(p.freshness)) ||
    (ledger.previous &&
      costs.some(
        (c) =>
          c.line.included &&
          c.line.source === "customer" &&
          ["flights", "accommodation", "intercity", "activities", "airport_transfer", "guide"].includes(
            c.line.category,
          ),
      ))
  )
    return dateReview;
}

export function capture(snapshot: Snapshot, plan: TripPlan, prior?: Ledger): Ledger {
  if (prior?.enriched) {
    if (prior.plan.trip.startOn !== plan.trip.startOn) throw Error("Review booked travel dates");
    plan = { ...prior.plan, trip: { ...prior.plan.trip, revision: plan.trip.revision } };
  }
  const ids = new Map<string, string>();
  // Supported corrections do not add, remove, move or reorder reservations.
  // The edit boundary rejects any identity-bearing change before this adapter.
  for (const [items, old] of [
    [plan.trip.stops, prior?.plan.trip.stops],
    [plan.bookings, prior?.plan.bookings],
    [plan.legs, prior?.plan.legs],
    [plan.stays, prior?.plan.stays],
    [plan.activities, prior?.plan.activities],
  ] as const) {
    if (old && items.length !== old.length) throw Error("Review changed reservations");
    items.forEach((x, i) => {
      const id = old?.[i]?.id ?? randomUUID();
      ids.set(x.id, id);
      x.id = id;
    });
  }
  for (const item of [...plan.bookings, ...plan.activities, ...plan.stays])
    if (item.stopId) item.stopId = ids.get(item.stopId) ?? item.stopId;
  for (const l of plan.legs) {
    l.from = ids.get(l.from) ?? l.from;
    l.to = ids.get(l.to) ?? l.to;
  }
  const costs = snapshot.decision.lines.map((line) => ({
    id: prior?.costs.find((c) => key(c.line) === key(line))?.id ?? randomUUID(),
    line,
  }));
  const payments = costs.flatMap(({ id, line }) => {
    const prev = prior?.payments.filter((p) => p.costId === id) ?? [];
    if (!line.paid) return [];
    if (prev.length > 1) return prev;
    return [
      {
        id: prev[0]?.id ?? randomUUID(),
        costId: id,
        minor: line.paid,
        currency: line.currency,
        ...(prev[0]?.bookingId ? { bookingId: prev[0].bookingId } : {}),
      },
    ];
  });
  const trip = prior?.plan.trip;
  const previous =
    prior?.previous ??
    (trip && trip.startOn !== plan.trip.startOn
      ? {
          from: trip.startOn.startsWith("day-") ? undefined : trip.startOn,
          to: trip.endOn.startsWith("day-") ? undefined : trip.endOn,
          travelers: snapshot.input.travelers,
          rooms: snapshot.decision.party.rooms,
          stops: trip.stops.map((s) => s.name),
        }
      : undefined);
  return {
    enriched: prior?.enriched,
    plan,
    costs,
    payments,
    prices: prior?.prices ?? [],
    allocations: prior?.allocations ?? [],
    routes: prior?.routes ?? {},
    previous,
  };
}
