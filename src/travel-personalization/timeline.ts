// Turns plans, bookings and journeys into local time at the place itself. Missing times and lengths stay missing: nothing becomes zero.
import { addMinutes, HOME, isProtected, resolve, type Activity, type Booking, type DateLabel, type Leg, type Moment, type SuppliedMinutes, type TripPlan } from "@/travel-intelligence";
import { DAY, dayOf, labelOf, minutesBetween, moved, wall, type Wall } from "./clock";
import type { Crowd, Who } from "./people";
import type { RouteAssessment } from "@/travel-routing";
import { live, proofOf } from "./read";

/** Three hours. Beyond this, a missing length or transfer is not worth a question. The result then says "met_if", never "met". The routing module uses the same limit for its questions. */
export const NEAR = 180;
export type Point = { at: Moment; wall: Wall };
/** One reading of when something happens, on the clock of its place. */
export type Slot = { start: Point; end: Point | null };
export type Item = {
  /** `ids` also holds the booking an entry belongs to. */
  id: string; ids: string[]; kind: "activity" | "meal" | "rest" | "transport" | "other"; node: string; who: Who;
  /** Several readings when the plan's own clocks disagree. Empty when the time is missing or impossible. */
  slots: Slot[]; day: number | null;
  /** The fact that is missing. "span": nobody said whether a long booking takes all of its time. */
  lacks?: "time" | "start" | "end" | "span"; ends: boolean;
  /** Two records disagree about this item, so nothing about it is certain. "gone": its booking is missing or cancelled. */
  doubt?: "time" | "span" | "gone";
  /** An unbooked idea with no time yet. It can still go anywhere, so it is neither a clash nor a question. */
  loose: boolean;
  /** The group said it takes part all the time, for a day or more. */
  whole: boolean;
  fixed: boolean; activity?: Activity; counts: boolean; noun: string; place?: string;
};
/** It has a clear start and end, and goes on past 4 AM of a later day. A shorter night out belongs to the evening it began. */
export const over = (i: Item) => { const s = i.slots[0]; return !i.doubt && !i.lacks && !i.ends && i.slots.length === 1 && !!s.end && s.end.wall.day > s.start.wall.day && s.end.wall.minute > 240; };
export type Need = { hard: number; soft: number; known: boolean };
export type Ride = { id: string; ids: string[]; mode: string; who: Who; from: string; to: string; dep: Point | null; arr: Point | null; /** Arrival on the departure clock, and departure on the arrival clock. */ arrThere: Wall | null; depThere: Wall | null; lead: Need; tail: Need; minutes: { min: number; max: number } | null; doubt: boolean; fixed: boolean; noun: string };

const minutes = (known: boolean, solid: (s: SuppliedMinutes) => boolean, ...all: (SuppliedMinutes | undefined)[]): Need => ({ hard: all.reduce((n, s) => n + (s && solid(s) ? s.minutes : 0), 0), soft: all.reduce((n, s) => n + (s?.minutes ?? 0), 0), known });
/** The customer said it, or a source for this day and these towns still says it. Anything else is an estimate. */
export const solid = (plan: TripPlan, now: string, nodes: string[], day: number | null, dated: boolean) => (s: SuppliedMinutes) => s.basis === "customer" || (s.basis === "verified" && proofOf(plan, s.evidenceId, now, { names: namesOf(plan, nodes), ...(day === null ? {} : { dates: { from: labelOf(day, dated), to: labelOf(day, dated) } }) }).state === "current");
/** Every name a source can use for these places. */
export const namesOf = (plan: TripPlan, nodes: (string | undefined)[], place?: { name: string; city?: string }) => [...nodes.flatMap(n => { const s = plan.trip.stops.find(x => x.id === n); return s ? [s.name, s.country] : n === HOME ? [plan.trip.origin] : n && isVia(n) ? [n.slice(4)] : []; }), ...(place ? [place.name, ...(place.city ? [place.city] : [])] : [])];
export const isVia = (node: string) => node.startsWith("via:");
export const zoneOf = (plan: TripPlan, node: string | undefined) => node === HOME ? plan.trip.originZone : plan.trip.stops.find(s => s.id === node)?.zone;
/** Short, with no control characters. The caller still escapes it. */
export const townOf = (plan: TripPlan, node: string | undefined) => node === HOME ? "home" : node !== undefined && isVia(node) ? tidy(node.slice(4)) : tidy(plan.trip.stops.find(s => s.id === node)?.name ?? "");
const tidy = (s: string) => s.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 80);
/** The only words taken from a customer's own category. Anything else is called an activity. */
const sights = ["museum", "garden", "temple", "castle", "zoo", "aquarium", "beach", "park", "market", "show", "concert", "class", "tour", "gallery"];
const rides: Record<string, string> = { flight: "flight", train: "train", bus: "coach", car: "drive", ferry: "ferry", local: "local transport" };

/** Every way one time can be read at its place, or none. */
function read(m: Moment | undefined, zone: string | undefined, dated: boolean): Point[] {
  const own = m && wall(m);
  if (!m || !own || own.dated !== dated) return [];
  const stated = m.zone !== undefined || m.offset !== undefined, at: Moment = stated || !zone ? m : { ...m, zone };
  if (dated && (at.zone || at.offset)) { const r = resolve(at); if (!r.ok && r.reason !== "ambiguous") return []; }
  if (!stated || !zone || m.zone === zone) return [{ at, wall: own }];
  const there = moved(m, zone), w = there && wall(there);
  if (!there || !w) return [{ at, wall: own }];
  // The time is written on another clock than the place has. Either could be what the customer meant.
  return w.at === own.at ? [{ at: there, wall: w }] : [{ at: there, wall: w }, { at: { local: m.local, zone }, wall: own }];
}
/** Start and end together. An end at or before the start is a contradiction, not a very short plan. */
function span(start: Moment | undefined, end: Moment | undefined, length: number | undefined, zone: string | undefined, dated: boolean): { slots: Slot[]; lacks?: Item["lacks"]; doubt?: boolean } {
  const from = read(start, zone, dated), to = read(end, zone, dated), n = Number.isFinite(length) && length! > 0 ? length! : undefined;
  if (start && !from.length) return { slots: [], lacks: "time" };
  if (from.length && end && to.length) {
    const slots = from.flatMap((a, i) => { const b = to[Math.min(i, to.length - 1)], g = minutesBetween(a.at, b.at); return g && g.max <= 0 ? [] : [{ start: a, end: b }]; });
    if (!slots.length) return { slots: [], lacks: "time" };
    // A stated length that does not match the times leaves both open.
    const g = minutesBetween(slots[0].start.at, slots[0].end!.at);
    return { slots, ...(n !== undefined && g && (n < g.min || n > g.max) && Math.abs(n - g.min) > 1 ? { doubt: true } : {}) };
  }
  if (from.length && n !== undefined) return { slots: from.map(a => { const e = addMinutes(a.at, n), w = e && wall(e); return { start: a, end: w ? { at: e, wall: w } : null }; }) };
  if (from.length) return { slots: from.map(a => ({ start: a, end: null })), lacks: "end" };
  if (to.length && n !== undefined) return { slots: to.flatMap(b => { const s = addMinutes(b.at, -n), w = s && wall(s); return w ? [{ start: { at: s, wall: w }, end: b }] : []; }) };
  if (to.length) return { slots: to.map(b => ({ start: b, end: b })), lacks: "start" };
  return { slots: [], lacks: "time" };
}
const firm = (s: string) => s === "customer_confirmed" || s === "provider_confirmed";
function noun(kind: Item["kind"], held: boolean, category?: string) {
  const sight = sights.find(s => category?.trim().toLowerCase() === s);
  if (sight) return `${sight} ${held ? "booking" : "visit"}`;
  return kind === "rest" ? "planned rest" : held ? kind === "transport" ? "booked transfer" : kind === "other" ? "booking" : "reservation" : kind === "meal" ? "meal" : kind === "transport" ? "transfer" : "activity";
}

export function build(plan: TripPlan, crowd: Crowd, route: RouteAssessment, now: string): { items: Item[]; rides: Ride[]; dated: boolean } {
  const dated = !!dayOf(plan.trip.startOn)?.dated, bookings = live(plan.bookings), gone = new Set(plan.bookings.filter(b => b.status === "cancelled").map(b => b.id)), legs = live(plan.legs), carried = new Set(legs.map(l => l.bookingId));
  const entries = live(plan.activities), byBooking = new Map<string, Activity[]>(), items: Item[] = [];
  for (const a of entries) if (a.bookingId) byBooking.set(a.bookingId, [...(byBooking.get(a.bookingId) ?? []), a]);
  const long = (s: Slot) => { const g = s.end && minutesBetween(s.start.at, s.end.at); return !!g && g.min >= DAY; };
  const finish = (base: Omit<Item, "slots" | "lacks" | "ends" | "day" | "whole">, time: ReturnType<typeof span>, on: DateLabel | undefined, open: boolean, attendance: Booking["attendance"]) => {
    // A rental, or anything of a day or more, may matter only at its ends. A stated length of stay never fills the days by itself.
    const vague = !attendance && (open || time.slots.some(long)), d = on === undefined ? null : dayOf(on), first = time.slots[0]?.start.wall;
    items.push({ ...base, ...(!base.doubt && (time.doubt || (d?.dated === dated && time.slots.length > 0 && time.slots.every(s => s.start.wall.day !== d.day))) ? { doubt: "time" as const } : {}), slots: time.slots, whole: attendance === "whole" && time.slots.some(long), day: first ? first.day : d?.dated === dated ? d.day : null, ends: attendance === "ends", ...(time.lacks ? { lacks: time.lacks } : vague ? { lacks: "span" } : {}) });
  };
  for (const a of entries) {
    const b = bookings.find(x => x.id === a.bookingId), mates = a.bookingId ? byBooking.get(a.bookingId)! : [], alone = mates.length === 1;
    // The journey itself already takes this time.
    if (a.kind === "transport" && b && carried.has(b.id)) continue;
    const timed = !!(a.start || a.end), use = !timed && alone && b && b.type !== "stay" ? b : undefined, zone = zoneOf(plan, a.stopId), time = span(a.start ?? use?.start, a.end ?? use?.end, a.durationMinutes, zone, dated);
    const same = !b || !timed || b.type === "stay" || carried.has(b.id) || (!b.start && !b.end), whole = b?.attendance === "whole", attendance = use ? b?.attendance : undefined;
    // An entry that has its own times on a booking whose ends alone matter, or on one of several entries, may not take up what it seems to. ST-4C calls this F2.
    const unsure = !!b && timed && !whole && (b.attendance === "ends" || b.type === "other"), other = !same && alone && differs(b!, a, zone, dated);
    const held = firm(a.status) || (!!b && isProtected(b)), kind = a.kind;
    finish({ id: a.id, ids: [a.id, ...(b ? [b.id] : [])], kind, node: a.stopId, who: crowd.who(a.who, b?.who), ...(!!a.bookingId && (!b || gone.has(a.bookingId)) ? { doubt: "gone" as const } : unsure ? { doubt: "span" as const } : other ? { doubt: "time" as const } : {}), fixed: held || !!a.bookingId, loose: !timed && !use && !held && !a.bookingId, activity: a, counts: kind === "activity", noun: noun(kind, held, a.category), place: spot(a.place) }, time, a.on ?? undefined, use?.type === "other", attendance);
  }
  for (const b of bookings) {
    if (b.type === "stay" || carried.has(b.id) || ((b.type === "flight" || b.type === "train") && !b.start && !b.end)) continue;
    const mates = byBooking.get(b.id) ?? [], zone = zoneOf(plan, b.stopId), kind: Item["kind"] = b.type === "restaurant" ? "meal" : b.type === "activity" ? "activity" : b.type === "other" ? "other" : "transport";
    // Its itinerary entries speak for it, unless none of them has the booking's own time.
    if (mates.length && (mates.length === 1 || (!b.start && !b.end) || mates.some(a => !differs(b, a, zone, dated)))) continue;
    // A restaurant clock can establish a local meal window if the itinerary
    // actually puts that clock in scope. Never assign a guessed town.
    const day = b.start?.local.slice(0,10);
    const localMeal = !b.stopId && kind === "meal" && day && b.start?.zone && b.start.zone === b.end?.zone &&
      plan.trip.stops.some(stop => stop.zone === b.start!.zone && stop.arriveOn && stop.leaveOn &&
        stop.arriveOn <= day && day <= stop.leaveOn);
    finish({ id: b.id, ids: [b.id], kind, node: b.stopId ?? "", who: crowd.who(b.who), ...(mates.length ? { doubt: "time" as const } : {}), loose: false, fixed: isProtected(b) || !b.flexibility || b.flexibility === "fixed", counts: kind === "activity" && !mates.length, noun: noun(kind, isProtected(b)), place: spot(b.place) }, !localMeal && (!b.stopId || (!zone && (b.start?.zone || b.end?.zone))) ? { slots: [], lacks: "time" } : span(b.start, b.end, undefined, zone, dated), undefined, b.type === "other", b.attendance);
  }
  return { items: items.sort((a, b) => a.id < b.id ? -1 : 1), rides: legs.map(l => ride(plan, l, crowd, bookings, legs, dated, route, now)).sort((a, b) => a.id < b.id ? -1 : 1), dated };
}
const spot = (p?: { id?: string; name: string; city?: string; precision: string }) => !p ? undefined : p.id ? "id:" + p.id : p.precision === "venue" ? `name:${p.name.trim().toLowerCase()}|${(p.city ?? "").trim().toLowerCase()}` : undefined;
/** The entry states another time than its booking. */
function differs(b: Booking, a: Activity, zone: string | undefined, dated: boolean) {
  const one = (x?: Moment, y?: Moment) => { const p = read(x, zone, dated)[0], q = read(y, zone, dated)[0]; return !!x && !!y && p?.wall.at !== q?.wall.at; };
  return one(b.start, a.start) || one(b.end, a.end);
}
function ride(plan: TripPlan, l: Leg, crowd: Crowd, bookings: Booking[], legs: Leg[], dated: boolean, route: RouteAssessment, now: string): Ride {
  const b = bookings.find(x => x.id === l.bookingId), sole = !!b && legs.filter(x => x.bookingId === b.id).length === 1, one = (m: Moment | undefined, zone?: string) => read(m, zone, dated);
  const fromZone = zoneOf(plan, l.from), toZone = zoneOf(plan, l.to), n = l.durationMinutes, deps = one(l.depart ?? (sole ? b!.start : undefined), fromZone), arrs = one(l.arrive ?? (sole ? b!.end : undefined), toZone);
  let dep: Point | null = deps[0] ?? null, arr: Point | null = arrs[0] ?? null;
  const shift = (p: Point, by: number, zone?: string): Point | null => { const e = addMinutes(p.at, by), t = e && zone && e.zone !== zone ? moved(e, zone) : e, w = t && wall(t); return t && w && (!zone || t.zone === zone) ? { at: t, wall: w } : null; };
  if (n && dep && !arr && !l.arrive) arr = shift(dep, n, toZone);
  if (n && arr && !dep && !l.depart) dep = shift(arr, -n, fromZone);
  const g = dep && arr ? minutesBetween(dep.at, arr.at, l.from, l.to) : null, there = (p: Point | null, zone?: string) => { const m = p && zone ? moved(p.at, zone) : null; return m && wall(m); }, wrong = !!g && g.max <= 0;
  const flight = l.mode === "flight", // Each end needs a source for its own town and day.
    leaving = solid(plan, now, [l.from], dep?.wall.day ?? null, dated), landing = solid(plan, now, [l.to], arr?.wall.day ?? null, dated);
  // Two records of one journey that disagree leave its times open.
  const apart = (x?: Moment, y?: Moment, zone?: string) => { const p = one(x, zone)[0], q = one(y, zone)[0]; return !!p && !!q && p.wall.at !== q.wall.at; }, torn = (sole && (apart(l.depart, b!.start, fromZone) || apart(l.arrive, b!.end, toZone))) || (!!n && !!g && g.bounded && !wrong && (n < g.min - 1 || n > g.max + 1)) || route.legs.find(x => x.id === l.id)?.evidenceState === "contradictory";
  return { id: l.id, ids: [l.id, ...(b ? [b.id] : [])], mode: l.mode, who: crowd.riders(l), from: l.from, to: l.to, dep: wrong ? null : dep, arr: wrong ? null : arr,
    arrThere: wrong ? null : there(arr, dep?.at.zone ?? fromZone) ?? (l.from === l.to ? arr?.wall ?? null : null), depThere: wrong ? null : there(dep, arr?.at.zone ?? toZone) ?? (l.from === l.to ? dep?.wall ?? null : null),
    // At a connection nobody is on the way from a hotel, so a missing transfer there is not a missing fact.
    lead: minutes(isVia(l.from) || (!!l.before && (!flight || !!l.checkIn)), leaving, l.before, l.checkIn), tail: minutes(isVia(l.to) || !!l.after, landing, l.after),
    minutes: g && !wrong && g.bounded ? { min: Math.max(0, g.min), max: g.max } : null, doubt: deps.length > 1 || arrs.length > 1 || torn, fixed: firm(l.status) || (!!b && isProtected(b)), noun: rides[l.mode] ?? "journey" };
}
export const shown = (day: number, dated: boolean) => labelOf(day, dated);
