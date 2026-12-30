// Which stop is first, last or in between, and which legs join them. Shared by the schedule and continuity checks.
import { HOME, type Leg, type Moment, type TripPlan } from "./contracts";
import { addMinutes, parse, resolve, shiftTo, ZONE_SPREAD } from "./time";

export type StopRole = "only" | "first" | "intermediate" | "final";
export type JourneyStop = {
  stopId: string; name: string; role: StopRole;
  /** The leg that first brings the group here, and the leg that finally leaves. Excursions are neither. */
  arrival?: Leg; departure?: Leg;
  /** What happens on the last day here. Only the final stop can lead home. */
  onward: { type: "next_stop"; stopId: string; name: string } | { type: "home" } | { type: "ends_here" } | { type: "unknown" };
};
/** Only a verified, real source can settle a fact. An example or an unknown source never does. */
export const verifiedBy = (plan: TripPlan, id?: string) => plan.evidence.some(e => e.id === id && e.verification === "verified" && e.source !== "unknown" && e.source !== "fictional_example");
export const isVia = (node: string) => node.startsWith("via:");
export const active = (legs: Leg[]) => legs.filter(l => l.status !== "cancelled");

/** Fills in a zone from the stop, so a supplied zone is used everywhere it applies. */
export function zoned(plan: TripPlan, at: Moment, node: string): Moment {
  if (at.zone || at.offset) return at;
  const zone = node === HOME ? plan.trip.originZone : plan.trip.stops.find(s => s.id === node)?.zone;
  return zone ? { ...at, zone } : at;
}
/** A supplied length gives the end that is missing, once both time zones are known. */
function completed(plan: TripPlan, l: Leg): Leg {
  const { durationMinutes: n } = l, zoneAt = (node: string) => zoned(plan, { local: "" }, node).zone;
  if (!n || !l.depart === !l.arrive) return l;
  const [at, node, by] = l.depart ? [l.depart, l.to, n] : [l.arrive!, l.from, -n], zone = zoneAt(node);
  const end = zone && (shiftTo(at, by, zone) ?? (at.zone === zone ? addMinutes(at, by) : null));
  return !end ? l : l.depart ? { ...l, arrive: end } : { ...l, depart: end };
}
/** Throws one clear error for a plan with a part missing, before any check runs. */
export function requirePlan(plan: TripPlan) {
  const lists = ["legs", "stays", "activities", "bookings", "transfers", "evidence"] as const, lacks: string[] = lists.filter(k => !Array.isArray(plan?.[k]));
  if (!Array.isArray(plan?.trip?.stops)) lacks.push("trip.stops");
  if (!plan?.party?.constraints) lacks.push("party.constraints");
  if (lacks.length) throw Error(`The plan is missing ${lacks.join(", ")}`);
}
/** A leg booked on its own takes any time it lacks from its booking. With several legs on one booking, nothing says which has which time. */
function filled(plan: TripPlan): TripPlan {
  const rides = new Map(plan.bookings.filter(b => ["flight", "train", "transfer"].includes(b.type) && b.status !== "cancelled" && (b.start || b.end) && active(plan.legs).filter(l => l.bookingId === b.id).length === 1).map(b => [b.id, b]));
  const lacks = (l: Leg) => l.status !== "cancelled" && !!l.bookingId && ((!l.depart && !!rides.get(l.bookingId)?.start) || (!l.arrive && !!rides.get(l.bookingId)?.end));
  if (!plan.legs.some(lacks)) return plan;
  return { ...plan, legs: plan.legs.map(l => { if (!lacks(l)) return l; const { start, end } = rides.get(l.bookingId!)!, depart = l.depart ?? start, arrive = l.arrive ?? end; return { ...l, ...(depart ? { depart } : {}), ...(arrive ? { arrive } : {}) }; }) };
}
/** One place has one clock. When a stop gives no zone and everything timed there names the same one, that zone is used for all of it. */
export function clocked(raw: TripPlan): TripPlan {
  const plan = filled(raw), { trip } = plan;
  if (trip.stops.every(s => s.zone) && trip.originZone) return plan;
  const told = (node: string) => { const all = new Set([...active(plan.legs).flatMap(l => [l.from === node ? l.depart?.zone : undefined, l.to === node ? l.arrive?.zone : undefined]),
    ...plan.activities.filter(a => a.status !== "cancelled" && a.stopId === node).flatMap(a => [a.start?.zone, a.end?.zone]), ...plan.bookings.filter(b => b.status !== "cancelled" && b.type !== "flight" && b.stopId === node).flatMap(b => [b.start?.zone, b.end?.zone])].filter(Boolean)); return all.size === 1 ? [...all][0] : undefined; };
  const home = trip.originZone ?? told(HOME);
  return { ...plan, trip: { ...trip, ...(home ? { originZone: home } : {}), stops: trip.stops.map(s => { const zone = s.zone ?? told(s.id); return zone ? { ...s, zone } : s; }) } };
}
/** Who a leg is for, when its booking says so. */
export const riders = (plan: TripPlan, l: { bookingId?: string }) => l.bookingId ? plan.bookings.find(b => b.id === l.bookingId && b.status !== "cancelled")?.who : undefined;
/** The journeys of each part of the group. There is one part unless some transport is booked for only some of the travelers. */
export function parties(plan: TripPlan): { who?: string[]; plan: TripPlan }[] {
  const ids = plan.party.members?.map(m => m.id) ?? [], legs = active(plan.legs), rides = legs.map(l => riders(plan, l));
  if (!ids.length || !rides.some(w => w)) return [{ plan }];
  const parts = new Map<string, string[]>();
  for (const id of ids) { const key = rides.map((w, i) => !w || w.includes(id) || !w.length || w.some(x => !ids.includes(x)) ? i : "").join(); parts.set(key, [...(parts.get(key) ?? []), id]); }
  if (parts.size === 1) return [{ plan }];
  return [...parts].map(([key, who]) => { const own = key.split(","); return { who, plan: { ...plan, legs: legs.filter((_, i) => own[i] !== "") } }; });
}
/** Legs listed out of order are sorted by time when every leg has one, and otherwise by how they connect. */
function inOrder(legs: Leg[]): Leg[] {
  const fromHome = legs.some(l => l.from === HOME);
  if (legs.every((l, i) => i ? legs[i - 1].to === l.from : l.from === HOME || !fromHome)) return legs;
  const first = legs.map(l => l.depart ?? l.arrive), real = first.map(m => m && resolve(m)), wall = first.map(m => m && parse(m));
  const exact = real.every(r => r?.ok);
  // Local clocks alone can put a flight across the date line in the wrong place, so how the legs join counts first.
  const linked = exact ? null : chained(legs, fromHome);
  if (linked) return linked;
  // Local clocks can be a day apart, so a list that never steps back further than that may already be right.
  const days = wall.map(p => p ? p.day * 1440 + p.minute : null);
  if (!exact && wall.every(p => p && p.dated === wall[0]!.dated) && days.every((n, i) => !i || n! >= days[i - 1]! - ZONE_SPREAD)) return legs;
  const key = exact ? real.map(r => r!.ok ? r!.ms : 0) : wall.every(p => p && p.dated === wall[0]!.dated) ? wall.map(p => p!.day * 1440 + p!.minute) : null;
  return key ? legs.map((l, i) => ({ l, at: key[i] })).sort((a, b) => a.at - b.at).map(x => x.l) : legs;
}
/** An order in which each leg starts where the last one ended and no known time runs backwards. */
function chained(legs: Leg[], fromHome: boolean): Leg[] | null {
  let steps = 500;
  const clock = (m?: Moment) => { const p = m && parse(m); return p ? p.day : null; };
  const next = (done: Leg[], left: Leg[], day: number): Leg[] | null => {
    if (!left.length) return done;
    for (const l of left) {
      const on = clock(l.depart ?? l.arrive), to = clock(l.arrive) ?? on;
      // Local dates can step back by one across the date line.
      if (--steps < 0 || (done.length ? done[done.length - 1].to !== l.from : fromHome && l.from !== HOME) || (on !== null && on < day - 1)) continue;
      const found = next([...done, l], left.filter(x => x !== l), Math.max(day, to ?? day));
      if (found) return found;
    }
    return null;
  };
  return next([], legs, -Infinity);
}
/** Active legs in travel order, with their zones. On the way home from the last stop, an earlier stop is only a connection. */
export function route(plan: TripPlan): Leg[] {
  const { stops } = plan.trip, last = stops.at(-1);
  const legs = inOrder(active(plan.legs).map(l => ({ ...l, ...(l.depart ? { depart: zoned(plan, l.depart, l.from) } : {}), ...(l.arrive ? { arrive: zoned(plan, l.arrive, l.to) } : {}) })).map(l => completed(plan, l)));
  const reached = legs.findIndex(l => l.to === last?.id), earlier = (node: string) => stops.slice(0, -1).find(s => s.id === node);
  for (let i = reached + 1; reached >= 0 && i < legs.length; i++) {
    if (!earlier(legs[i].to)) continue;
    let end = i;
    while (legs[end].to !== HOME && legs[end + 1]?.from === legs[end].to) end++;
    if (legs[end].to !== HOME || legs.slice(i, end + 1).some(l => l.to === last!.id)) continue;
    const via = (node: string) => { const s = earlier(node); return s ? "via:" + s.name : node; };
    for (let k = i; k <= end; k++) legs[k] = { ...legs[k], from: k === i ? legs[k].from : via(legs[k].from), to: via(legs[k].to) };
    i = end;
  }
  return legs;
}

export function journey(plan: TripPlan): JourneyStop[] {
  const { stops, returnsHome } = plan.trip, legs = route(plan);
  return stops.map((stop, i) => {
    const next = stops[i + 1];
    // The first leg in and the last leg out frame the time at this stop.
    const into = legs.findIndex(l => l.to === stop.id), out = legs.findLastIndex(l => l.from === stop.id);
    const arrival = into >= 0 && !legs.slice(0, into).some(l => l.from === stop.id) ? legs[into] : undefined;
    const departure = out >= 0 && !legs.slice(out + 1).some(l => l.to === stop.id) ? legs[out] : undefined;
    return { stopId: stop.id, name: stop.name,
      role: stops.length === 1 ? "only" : i === 0 ? "first" : next ? "intermediate" : "final",
      ...(arrival ? { arrival } : {}), ...(departure ? { departure } : {}),
      onward: next ? { type: "next_stop", stopId: next.id, name: next.name } : returnsHome === "unknown" ? { type: "unknown" }
        : { type: returnsHome ? "home" : "ends_here" } };
  });
}
export const nodeName = (plan: TripPlan, node: string) => node === HOME ? plan.trip.origin :
  isVia(node) ? node.slice(4) : plan.trip.stops.find(s => s.id === node)?.name ?? node;
