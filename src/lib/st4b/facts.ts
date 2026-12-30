import { HOME, type TripPlan } from "@/travel-intelligence";
import type { Category } from "@/lib/decision/categories";
import { project } from "./route";
import type { Allocation, Ledger, Payment } from "./ledger";

// Supplied by the private runner, never by a request. Each entry is bound to
// a complete immutable calculation. Explicit IDs do not depend on array order.
export type Facts = {
  stops: { id: string; name: string; country: string; zone?: string }[];
  originZone?: string;
  members: NonNullable<TripPlan["party"]["members"]>;
  split?: boolean;
  evidence?: TripPlan["evidence"];
  transfers?: TripPlan["transfers"];
  legs: TripPlan["legs"];
  bookings: TripPlan["bookings"];
  stays: TripPlan["stays"];
  activities: TripPlan["activities"];
  prices: Ledger["prices"];
  routes: Ledger["routes"];
  payments?: (Omit<Payment, "costId"> & { category: Category; stop?: number })[];
  allocations?: (Omit<Allocation, "costId"> & { category: Category; stop?: number })[];
};
export function enrich(base: Ledger, facts: Facts) {
  const { plan } = base;
  if (plan.bookings.length || plan.stays.length || plan.legs.length || plan.activities.length)
    throw Error("Resolve overlapping sources");
  if (facts.stops.length !== plan.trip.stops.length) throw Error("Check the stops");
  const stops = plan.trip.stops.map((s, i) => {
    const f = facts.stops[i];
    if (f.name !== s.name || f.country !== s.country || !/^[A-Za-z0-9][\w.-]{0,79}$/.test(f.id)) throw Error("Check the route");
    if (f.zone) new Intl.DateTimeFormat("en", { timeZone: f.zone });
    return { ...s, id: f.id, ...(f.zone ? { zone: f.zone } : {}) };
  });
  const ids = facts.members.map((m) => m.id);
  if (
    new Set(ids).size !== ids.length ||
    ids.some((id) => !/^[A-Za-z0-9][\w:.-]{0,79}$/.test(id)) ||
    facts.members.filter((x) => x.kind === "adult").length !== plan.party.adults ||
    facts.members.filter((x) => x.kind === "child").length !== plan.party.children ||
    facts.members.filter((x) => x.kind === "infant").length !== plan.party.infants
  )
    throw Error("Check party");
  const point = (id: string) =>
    id === HOME || stops.some((s) => s.id === id) || /^via:[A-Za-z0-9_-]+$/.test(id);
  for (const leg of facts.legs) {
    if (
      "who" in leg ||
      !point(leg.from) ||
      !point(leg.to) ||
      (leg.mode === "flight" && !facts.routes[leg.id])
    )
      throw Error("Check flight endpoints");
  }
  for (const item of [...facts.bookings, ...facts.activities, ...facts.stays]) {
    if (
      (item.stopId && !stops.some((s) => s.id === item.stopId)) ||
      ("who" in item && item.who?.some((id) => !ids.includes(id)))
    )
      throw Error("Unknown participant or stop");
  }
  Object.assign(plan, {
    legs: facts.legs,
    evidence: facts.evidence ?? [],
    transfers: facts.transfers ?? [],
    bookings: facts.bookings,
    stays: facts.stays,
    activities: facts.activities,
  });
  plan.trip.stops = stops;
  if (facts.originZone) plan.trip.originZone = facts.originZone;
  plan.party.members = facts.members;
  if (facts.split) plan.party.split = true;
  const allocate = <T extends { category: Category; stop?: number }>(x: T) => {
    const { category, stop, ...fields } = x;
    const rows = base.costs.filter((c) => c.line.category === category && c.line.stop === stop);
    if (rows.length !== 1) throw Error("Expected exactly one cost");
    return { ...fields, costId: rows[0].id };
  };
  base.allocations = (facts.allocations ?? []).map(allocate);
  if (facts.payments) base.payments = facts.payments.map(allocate);
  base.prices = facts.prices;
  base.routes = facts.routes;
  project(plan, base.routes);
  base.enriched = true;
  return base;
}
