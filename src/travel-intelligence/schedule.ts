// Checks times that were supplied. It never estimates a travel time, a check-in rule or an opening hour.
import type { Activity, Booking, Coordinates, Leg, Moment, Stay, SuppliedMinutes, TripPlan } from "./contracts";
import { geographicDistance, isStop, localNames, plain, sameTown } from "./geography";
import { issue, tidy, type Issue, type IssueClass, type IssueCode } from "./issues";
import { active, clocked, isVia, journey, nodeName, parties, riders, route, verifiedBy, zoned } from "./journey";
import { together, type Company } from "./group";
import { addMinutes, clockText, daysBetween, gap, labelOf, parse, parseLabel, periods, position, readings, resolve, shiftLabel, type Gap, type Point } from "./time";

export type Block = {
  id: string; kind: "activity" | "rest" | "leg" | "booking"; name: string;
  start: Point; end: Point; stopId?: string; leg?: Leg;
  /** Same key means the same known spot. Undefined means only the town, or nothing, is known. */
  spot?: string; coordinates?: Coordinates; booked: boolean;
  /** Length in minutes when only one end was supplied, counted from that end. */
  lasts?: { minutes: number; from: "start" | "end" }; evidence: string[];
  /** Which end is unknown. Both ends then hold the one time that is known. */
  open?: "start" | "end";
  /** Booking id. Two blocks with the same event never clash with each other. */
  event?: string;
  /** Nobody said whether it keeps the group busy the whole time, so its clashes are only possible. */
  guess?: true;
  /** Several flights with waits between them. Something with no known place may happen during a wait. */
  layover?: true;
  /** A journey this unlinked booking may simply repeat. */
  twin?: string;
  /** Traveler ids, when the plan says who takes part. */
  who?: string[];
};
export const confirmed = (s: string) => s === "customer_confirmed" || s === "provider_confirmed";
const spotOf = (p?: { id?: string; name: string; precision: string }) => p?.precision === "venue" ? (p.id ?? p.name).trim().toLowerCase() : undefined;

/** Two branches can share a name, so coordinates that are apart win over it. */
const sameSpot = (a: Block, b: Block) => !!a.spot && a.spot === b.spot && !(a.coordinates && b.coordinates && (geographicDistance(a.coordinates, b.coordinates)?.meters ?? 0) > 250);

/** Money already paid commits the customer as much as a confirmation does. */
export const heldBooking = (b: Booking) => b.locked || confirmed(b.status) || (b.paid?.minor ?? 0) > 0;
export function span(start?: Moment, end?: Moment, minutes?: number): { start: Moment; end: Moment } | null {
  if (start && end) return { start, end };
  if (start && minutes) { const e = addMinutes(start, minutes); return e && { start, end: e }; }
  if (end && minutes) { const s = addMinutes(end, -minutes); return s && { start: s, end }; }
  return null;
}
const moves: IssueCode[] = ["ACTIVITY_BEFORE_ARRIVAL", "ACTIVITY_AFTER_DEPARTURE", "OUTSIDE_OPENING_HOURS", "REST_OVERLAP", "ACTIVITY_TOO_LONG", "OUTSIDE_TRIP_DATES", "MEAL_WINDOW_BUSY"];
/** The usual advice is to move the item. A booking can only be moved by its provider, so the advice says that instead. */
export function askProvider(list: Issue[], plan: TripPlan): Issue[] {
  const fixed = new Set([...plan.bookings.filter(heldBooking), ...plan.activities.filter(a => confirmed(a.status))].map(x => x.id));
  for (const a of plan.activities) if (a.bookingId && fixed.has(a.bookingId)) fixed.add(a.id);
  const legs = new Set(plan.legs.filter(l => confirmed(l.status)).map(l => l.id));
  return list.map(i => moves.includes(i.code) && i.affected.some(id => fixed.has(id) || (i.code === "REST_OVERLAP" && legs.has(id)))
    ? { ...i, suggestion: "This is booked. Check the times, then ask the provider about a change." } : i);
}
/** Times of an activity in its stop's zone, so a length is counted in real minutes across a clock change. */
export const timed = (plan: TripPlan, a: Pick<Activity, "start" | "end" | "durationMinutes" | "stopId">) => known(a.start && zoned(plan, a.start, a.stopId), a.end && zoned(plan, a.end, a.stopId), a.durationMinutes);
type Known = { start: Moment; end: Moment; open?: Block["open"] };
const known = (start?: Moment, end?: Moment, minutes?: number): Known | null =>
  span(start, end, minutes) ?? (start ? { start, end: start, open: "end" } : end ? { start: end, end, open: "start" } : null);
export { zoned };

/** An itinerary line such as "Train to Porto" that repeats a leg. It is the same event, not a clash with it. */
export function describesLeg(a: Activity, l: Leg) {
  if (a.kind !== "transport") return false;
  const same = !!a.bookingId && a.bookingId === l.bookingId;
  if (!same && a.stopId !== l.from && a.stopId !== l.to) return false;
  const s = span(a.start, a.end, a.durationMinutes), on = a.on ?? (a.start && labelOf(a.start));
  // One known time must agree with the leg. With no time at all, the day is enough.
  if (!s) return (!a.start || !l.depart || a.start.local === l.depart.local) && (!a.end || !l.arrive || a.end.local === l.arrive.local) && (same || (!!on && [l.depart, l.arrive].some(m => m && labelOf(m) === on)));
  return s.start.local === l.depart?.local && s.end.local === l.arrive?.local;
}
/** A line that shares one end with a leg, or plainly runs door to door around it. It never clashes with that leg, but its full length still counts against everything else. */
const touchesLeg = (plan: TripPlan, a: Activity, l: Leg) => {
  const named = (!!a.bookingId && a.bookingId === l.bookingId) || ` ${plain(a.title)} `.includes(` ${plain(nodeName(plan, l.to))} `);
  const s = a.kind === "transport" && (a.stopId === l.from || a.stopId === l.to) ? span(a.start, a.end, a.durationMinutes) : null;
  return !!s && (s.start.local === l.depart?.local || s.end.local === l.arrive?.local || (named && !!l.depart && !!l.arrive && s.start.local <= l.depart.local && s.end.local >= l.arrive.local));
};
// A leg without a booking gets its own kind of key, so a booking with the same id is still a separate event.
const legEvent = (l: Leg) => l.bookingId ?? "leg:" + l.id;
const journeys: Booking["type"][] = ["flight", "train", "transfer"];
/** Connections and side trips that day, with the clock used there. */
function elsewhere(plan: TripPlan, on: string): { node: string; zone?: string }[] {
  const legs = route(plan);
  return legs.flatMap((l, i) => {
    if (!isVia(l.to) && !isVia(l.from)) return [];
    const next = isVia(l.to) ? legs.slice(i + 1).find(x => x.from === l.to) : undefined, near = (m?: Moment) => m ? daysBetween(labelOf(m), on) : null;
    // A leg with no times happens between the ones around it.
    const before = legs.slice(0, i).reverse().map(x => x.arrive ?? x.depart).find(m => m), after = next && legs.slice(legs.indexOf(next) + 1).map(x => x.depart ?? x.arrive).find(m => m);
    const from = near(l.arrive ?? l.depart ?? before), to = near(next?.depart ?? next?.arrive ?? after), node = isVia(l.to) ? l.to : l.from;
    // The place is reached on one of these days and left on another. It counts for every day between.
    const there = isVia(l.to) ? (from !== null && from >= 0 && (next ? to === null || to <= 0 : from === 0)) : near(l.depart) === 0;
    return there ? [{ node, zone: (isVia(l.to) ? l.arrive?.zone ?? next?.depart?.zone : l.depart?.zone) }] : [];
  });
}
/** At home until the group sets off, and again once it is back. With no journey time, the first and last day count. */
export function atHome(plan: TripPlan, m: Moment) {
  const { trip } = plan, on = labelOf(m), minute = parse(m)?.minute ?? 0, legs = route(plan), out = legs.filter(l => l.from === "home"), back = legs.filter(l => l.to === "home");
  if (trip.local) return false;
  const side = (list: { at?: Moment; exact: boolean }[], day: string, sign: 1 | -1) => (list.some(x => x.at && parse(x.at)) ? list.filter(x => x.at && parse(x.at)) : [{ at: undefined, exact: false }]).some(x => {
    const n = sign * (daysBetween(on, x.at ? labelOf(x.at) : day) ?? -1);
    return n > 0 || (n === 0 && (!x.exact || sign * (parse(x.at!)!.minute - minute) >= 0));
  });
  return side(out.map(l => ({ at: l.depart ?? l.arrive, exact: !!l.depart })), trip.startOn, 1) || side(back.map(l => ({ at: l.arrive ?? l.depart, exact: !!l.arrive })), trip.endOn, -1);
}
/** The zones a booking with no stop can be in: every stop the group is at that day, and home around the first and last day. Undefined when one is not known. */
function zonesOn(plan: TripPlan, m: Moment): string[] | undefined {
  const { trip } = plan, on = labelOf(m), here = trip.stops.filter(s => (daysBetween(s.arriveOn, on) ?? -1) >= 0 && (daysBetween(on, s.leaveOn) ?? -1) >= 0).map(s => s.zone);
  // During a connection it may also be at the connecting place.
  const via = elsewhere(plan, on).map(x => x.zone);
  const all = [...here, ...via, ...(atHome(plan, m) ? [trip.originZone] : [])];
  return all.length && all.every(z => z) ? [...new Set(all as string[])] : undefined;
}
/** A train or transfer names one stop, and its other end can be in the next town. These are the zones either end can use. Null when only one is possible. */
function groundZones(plan: TripPlan, b: Booking): { zones?: string[] } | null {
  const days = [b.start, b.end].filter(m => !!m), own = plan.trip.stops.find(s => s.id === b.stopId);
  const near = (zone: string) => { const g = own?.zone && gap({ at: { local: "2027-01-15T12:00", zone }, node: "a" }, { at: { local: "2027-01-15T12:00", zone: own.zone }, node: "b" }); return !g || Math.abs(g.min) <= 240; };
  const all = days.flatMap(m => { const on = labelOf(m); return [
    ...plan.trip.stops.filter(s => (daysBetween(s.arriveOn, on) ?? -1) >= 0 && (daysBetween(on, s.leaveOn) ?? -1) >= 0).map(s => ({ node: s.id, zone: s.zone })),
    ...elsewhere(plan, on), ...(atHome(plan, m) ? [{ node: "home", zone: plan.trip.originZone }] : [])]; })
    // No road or railway journey ends that many zones away.
    .filter(x => x.node !== b.stopId && (!x.zone || near(x.zone)) && !(x.node === "home" && !x.zone));
  if (!own || all.every(x => x.zone && x.zone === own.zone)) return null;
  const zones = [own.zone, ...all.map(x => x.zone)];
  return zones.every(z => z) ? { zones: [...new Set(zones as string[])] } : {};
}
/** A flight can be filed under the stop it leaves or the stop it reaches. These are the zones its departure can use. Null when only its own stop fits. */
function flightZones(plan: TripPlan, b: Booking): { from?: string[] } | null {
  const { stops } = plan.trip, i = stops.findIndex(s => s.id === b.stopId), own = stops[i], before = stops[i - 1], on = b.start && labelOf(b.start);
  if (!own || !on || plan.trip.local) return null;
  const until = (a: string, z: string) => (daysBetween(a, z) ?? -1) >= 0, all: (string | undefined)[] = [];
  if (until(own.arriveOn, on)) all.push(own.zone);
  if (before ? until(before.arriveOn, on) && until(on, before.leaveOn) : until(on, own.arriveOn)) all.push(before ? before.zone : plan.trip.originZone);
  all.push(...elsewhere(plan, on).map(x => x.zone));
  if (!all.length || all.every(z => z && z === own.zone)) return null;
  return all.every(z => z) ? { from: [...new Set(all as string[])] } : {};
}
/** The part of the route a flight is for, judged by the day it leaves, or by the day it lands when nothing says when it leaves. `a` and `b` are the places at each end. */
type Hop = { id: string; a: string; b: string };
function hopsOf(plan: TripPlan, b: Booking): Hop[] {
  const { stops } = plan.trip, only = !b.start && !!b.end, on = only ? labelOf(b.end!) : b.start && labelOf(b.start), since = (day: string) => on ? daysBetween(day, on) ?? NaN : NaN;
  if (!on || plan.trip.local || !stops.length) return [];
  // Across the date line it can land on the day before it leaves, so it brings the group to a stop by whichever date is earlier. With no landing time, the clocks at both ends say whether it can.
  const early = (from: string | undefined, to: string | undefined) => { const at = { local: b.start!.local }, n = b.start && !b.end && from && to && gap({ at: { ...at, zone: from }, node: "a" }, { at: { ...at, zone: to }, node: "b" }); return n && n.exact && n.min > parse(b.start!)!.minute ? 1 : 0; };
  const landed = b.end ? labelOf(b.end) : on, reach = (day: string, i = 0) => Math.min(since(day) - (only ? 0 : early(i ? stops[i - 1].zone : plan.trip.originZone, stops[i].zone)), daysBetween(day, landed) ?? since(day));
  const last = stops[stops.length - 1], all = [{ id: "out", a: "home", b: stops[0].id, fits: reach(stops[0].arriveOn) <= 0 },
    ...stops.slice(1).map((s, i) => ({ id: s.id, a: stops[i].id, b: s.id, fits: (since(stops[i].leaveOn) >= 0 && reach(s.arriveOn, i + 1) <= 0) || (!only && (since(stops[i].leaveOn) === 0 || since(s.arriveOn) === 0)) })),
    { id: "back", a: b.stopId && stops.some(s => s.id === b.stopId) ? b.stopId : last.id, b: "home", fits: since(last.leaveOn) >= 0 }];
  // A round trip can fly home from an earlier stop, once the last one is over.
  return all.filter(h => h.fits && (h.id === "back" || !b.stopId || b.stopId === h.a || b.stopId === h.b)).map(({ id, a, b }) => ({ id, a, b }));
}
/** The zones a flight with no clear place can leave from: anywhere the group can be that day, and the start of every part of the route it fits. */
function takeoffZones(plan: TripPlan, b: Booking): string[] | undefined {
  const here = zonesOn(plan, b.start!), from = hopsOf(plan, b).map(h => h.a === "home" ? plan.trip.originZone : plan.trip.stops.find(s => s.id === h.a)?.zone);
  return here && from.every(z => z) ? [...new Set([...here, ...from as string[]])] : undefined;
}
/** The two stops a train with no leg joins, when it is the only journey booked for the day the group moves between them. */
function between(plan: TripPlan, b: Booking): { from?: string; to?: string } {
  const { stops } = plan.trip, fits = (x: Booking) => { const m = x.start ?? x.end, on = m && labelOf(m); return stops.slice(1).flatMap((s, i) => on && (daysBetween(stops[i].leaveOn, on) ?? -1) >= 0 && (daysBetween(on, s.arriveOn) ?? -1) >= 0 && (!x.stopId || [stops[i].id, s.id].includes(x.stopId)) ? [i] : []); };
  const [i, ...more] = fits(b);
  if (i === undefined || more.length || plan.legs.some(l => l.status !== "cancelled" && (l.from === stops[i].id || l.to === stops[i + 1].id)) || plan.bookings.some(x => x !== b && x.status !== "cancelled" && ["flight", "train"].includes(x.type) && fits(x).includes(i))) return {};
  return { from: stops[i].id, to: stops[i + 1].id };
}
const wallOf = (m: Moment) => { const p = parse(m)!; return p.day * 1440 + p.minute; };
/** Everyone on a flight, as far as the plan says. */
const crew = (plan: TripPlan, b: Booking) => new Set(b.who?.length ? b.who : plan.party.members?.map(m => m.id) ?? []);
/** Minutes from one flight's landing to another's takeoff by the clocks shown, when that is under a day. */
const waitFor = (x: Booking, y: Booking) => { const n = x !== y && x.end && y.start && parse(x.end) && parse(y.start) ? wallOf(y.start) - wallOf(x.end) : -1; return n >= 0 && n < 1440 ? n : null; };
/** Another flight of the plan with some of the same people, and no leg of its own. */
const fellows = (plan: TripPlan, b: Booking) => plan.bookings.filter(x => x !== b && x.id !== b.id && x.type === "flight" && x.status !== "cancelled" && !plan.legs.some(l => l.bookingId === x.id && l.status !== "cancelled") && together(plan.party, x.who, b.who) === "same");
/** Beside a flight with other people on it, a landing can be a connection for some and the end of the way for others. Nothing says which, so a clash with it is only possible. */
const partyDiffers = (plan: TripPlan, b: Booking) => { const mine = crew(plan, b); return fellows(plan, b).some(x => (waitFor(x, b) !== null || waitFor(b, x) !== null) && (all => all.size !== mine.size || [...mine].some(id => !all.has(id)))(crew(plan, x))); };
/** The flights that go with this one on the same part of the route, in order, when each leaves within a day of the last one landing. `sure` is false when a flight could belong to more than one part, and `across` is the flight it could come before or after. */
function flightsWith(plan: TripPlan, b: Booking): { list: Booking[]; sure: boolean; across?: Booking } {
  const all = plan.bookings.filter(x => x.type === "flight" && x.status !== "cancelled" && x.start && parse(x.start) && !(x.end && (!parse(x.end) || wallOf(x.end) - wallOf(x.start) >= 2160)) && !plan.legs.some(l => l.bookingId === x.id && l.status !== "cancelled"));
  if (all.length < 2 || !all.includes(b)) return { list: [b], sure: true };
  const hops = new Map(all.map(x => [x, hopsOf(plan, x)])), one = (x: Booking) => hops.get(x)!.length === 1;
  const after = (x: Booking, y: Booking) => { const real = x.end && (x.end.zone || x.end.offset) && gap({ at: x.end, node: "a" }, { at: y.start!, node: "b" }), n = real && real.exact ? real.min : wallOf(y.start!) - wallOf(x.end ?? x.start!); return x !== y && parse(x.start!)!.dated === parse(y.start!)!.dated && (x.end ? n >= 0 : n > 0) && n < 1440 && heldBooking(x) === heldBooking(y) && together(plan.party, x.who, y.who) === "same" && hops.get(x)!.some(h => hops.get(y)!.some(o => o.id === h.id)) ? n : Infinity; };
  // Across the date line a flight lands before it left by the clock, so without time zones two flights can seem to follow each other both ways.
  // Either order leaves by the later takeoff and lands by no sooner than the earlier landing. That is the flight across the line on its own, so only it is placed.
  // With no landing time, the clocks at both ends of the route say whether it crosses.
  const turns = (x: Booking) => { const [h] = hops.get(x)!, at = { local: x.start!.local }, n = h && gap({ at: zoned(plan, at, h.a), node: h.a }, { at: zoned(plan, at, h.b), node: h.b }); return !!n && n.exact && n.min >= 720; };
  const over = all.filter(x => !x.end ? turns(x) && all.some(y => wallOf(y.start!) < wallOf(x.start!) && after(y, x) < Infinity) : all.some(y => wallOf(y.start!) <= wallOf(x.start!) && wallOf(x.end!) < wallOf(x.start!) && after(x, y) < Infinity && after(y, x) < Infinity));
  if (over.includes(b)) return { list: [b], sure: one(b) };
  const across = over.find(x => after(x, b) < Infinity || after(b, x) < Infinity);
  if (across) return { list: [across, b], sure: false, across };
  const best = (list: Booking[], n: (x: Booking) => number) => list.reduce<Booking | undefined>((a, x) => n(x) < (a ? n(a) : Infinity) ? x : a, undefined);
  const next = (x: Booking) => { const y = best(all, o => after(x, o)); return y && best(all, o => after(o, y)) === x ? y : undefined; }, prev = (y: Booking) => { const x = best(all, o => after(o, y)); return x && next(x) === y ? x : undefined; };
  const list = [b];
  for (let x = prev(b); x && !list.includes(x); x = prev(x)) list.unshift(x);
  for (let x = next(b); x && !list.includes(x); x = next(x)) list.push(x);
  return { list, sure: list.every(one) };
}
/** Where a flight leaves from and lands, when its day says so. An end that is not clear, such as a stop on the way, is left out. */
export function flightEnds(plan: TripPlan, b: Booking): { from?: string; to?: string; with: Booking[]; across?: Booking } {
  if (!b.start) {
    // With only a landing time, another flight on the same part of the route could be the one that arrives.
    const [hop, ...more] = b.end && parse(b.end) ? hopsOf(plan, b) : [], shared = plan.bookings.filter(x => x !== b && x.id !== b.id && x.type === "flight" && x.status !== "cancelled" && hopsOf(plan, x).some(h => h.id === hop?.id));
    if (!hop || more.length || elsewhere(plan, labelOf(b.end!)).length || shared.some(x => x.start || hopsOf(plan, x).length > 1 || together(plan.party, x.who, b.who) !== "same" || plan.legs.some(l => l.bookingId === x.id && l.status !== "cancelled"))) return { with: [b] };
    // When every one has only its landing time, the last to land is the one that arrives.
    const list = [b, ...shared].sort((x, y) => wallOf(x.end!) - wallOf(y.end!) || (x.id < y.id ? -1 : 1));
    return { ...(list[0] === b ? { from: hop.a } : {}), ...(list[list.length - 1] === b ? { to: hop.b } : {}), with: list };
  }
  const { list, sure, across } = flightsWith(plan, b);
  if (across) return { with: list, across };
  const hops = hopsOf(plan, list[0]), hop = hops.length === 1 && sure ? hops[0] : undefined, first = list[0], last = list[list.length - 1];
  if (!hop || [first.start!, ...(last.end ? [last.end] : [])].some(m => elsewhere(plan, labelOf(m)).length)) return { with: list };
  // Landing before takeoff, or a day later, means this reading is wrong.
  const length = last.end && gap({ at: zoned(plan, first.start!, hop.a), node: hop.a }, { at: zoned(plan, last.end, hop.b), node: hop.b });
  if (length && (length.max <= 0 || length.min >= 1440 * list.length || (list.length === 1 && !length.bounded && wallOf(last.end!) - wallOf(first.start!) >= 1440))) return { with: list };
  return { ...(b === first ? { from: hop.a } : {}), ...(b === last ? { to: hop.b } : {}), with: list };
}
/** With one more flight that fits no part of the route, what looks like a connection may be a landing in town and a day trip from it. */
const sideTrip = (plan: TripPlan, list: Booking[]) => list.length > 1 && fellows(plan, list[0]).some(x => !list.includes(x) && !hopsOf(plan, x).length);
/** Whether a flight may be part of a connection that its times do not settle. Then one of them could be on the clock of an airport nobody entered. */
function maybeConnects(plan: TripPlan, b: Booking): boolean {
  const at = b.start ?? b.end, side = b.start ? "from" as const : "to" as const;
  if (b.type !== "flight" || !at) return false;
  // Beside a flight that has only one time, it is not clear which of the two reaches the town.
  if (b.start && b.end) return !(b.start.zone && b.end.zone) && fellows(plan, b).some(o => !(o.start && o.end) && [o.start, o.end].some(x => x && parse(x) && [b.start!, b.end!].some(y => parse(y) && Math.abs(wallOf(x) - wallOf(y)) <= 2880)));
  if (at.zone || at.offset) return false;
  const mine = flightEnds(plan, b), node = mine[side];
  return !node || plan.bookings.some(o => {
    if (o.id === b.id || o.type !== "flight" || o.status === "cancelled" || !(o.start || o.end) || mine.with.includes(o) || together(plan.party, o.who, b.who) === "apart") return false;
    const days = b.start ? daysBetween(labelOf((o.end ?? o.start)!), labelOf(at)) : daysBetween(labelOf(at), labelOf((o.start ?? o.end)!)), other = flightEnds(plan, o)[side];
    return days !== null && days >= 0 && days <= 3 && (!other || other === node);
  });
}
/** The same plan with each stop's time zone filled in where only a flight or train that leaves or arrives there gives it. */
export function withClocks(raw: TripPlan): TripPlan {
  const plan = clocked(raw), { trip } = plan, told = new Map<string, Set<string>>();
  if (trip.stops.every(s => s.zone) && trip.originZone) return plan;
  const add = (node: string | undefined, zone: string | undefined) => { if (node && zone) told.set(node, (told.get(node) ?? new Set()).add(zone)); };
  for (const b of plan.bookings) if (["flight", "train"].includes(b.type) && b.status !== "cancelled" && (b.start?.zone || b.end?.zone)) { const { from, to } = b.type === "train" ? between(plan, b) : flightEnds(plan, b); add(from, b.start?.zone); add(to, b.end?.zone); }
  const only = (node: string) => { const all = told.get(node); return all?.size === 1 ? [...all][0] : undefined; };
  const home = trip.originZone ?? only("home");
  return { ...plan, trip: { ...trip, ...(home ? { originZone: home } : {}), stops: trip.stops.map(s => { const zone = s.zone ?? only(s.id); return zone ? { ...s, zone } : s; }) } };
}
/** The stop for a booking that does not name one: the only stop the group is at that day. `from` lists the zones of its start, `zones` those of its end. */
function placeOf(plan: TripPlan, b: Booking): { stopId?: string; node: string; end?: string; zones?: string[]; from?: string[] } {
  const lost = "unplaced:" + b.id, moves = journeys.includes(b.type), s = b.start && parse(b.start), e = b.end && parse(b.end);
  // A journey can end in another time zone, so its two clocks are not compared unless zones are given.
  const far = moves && (b.type === "flight" || (!!s && !!e && (e.day < s.day || (e.day === s.day && e.minute <= s.minute))));
  const ground = b.stopId && moves && !far ? groundZones(plan, b) : null;
  if (b.stopId && ground) return { stopId: b.stopId, node: lost, end: lost + ":end", ...ground, ...(ground.zones ? { from: ground.zones } : {}) };
  if (b.type === "flight" && b.start) {
    const ends = flightEnds(plan, b), flown = b.stopId ? flightZones(plan, b) : null, later = ends.with[0] !== b, own = !!b.stopId && !flown && !later;
    // Soon after another landing it can leave from a connection nobody entered, on any clock.
    const hub = !ends.from && fellows(plan, b).some(x => waitFor(x, b) !== null), from = ends.from || later || hub ? undefined : flown?.from ?? (b.stopId ? undefined : takeoffZones(plan, b));
    return { ...(b.stopId ? { stopId: b.stopId } : {}), node: ends.from ?? (own && !hub ? b.stopId! : later || hub ? lost + ":start" : lost), end: ends.to ?? lost + ":end", ...(from ? { from } : {}) };
  }
  if (b.type === "flight" && b.end) { const { from, to } = flightEnds(plan, b); return { ...(b.stopId ? { stopId: b.stopId } : {}), node: from ?? b.stopId ?? lost, end: to ?? lost + ":end" }; }
  if (b.stopId) return { stopId: b.stopId, node: b.stopId, ...(far ? { end: lost + ":end" } : {}) };
  if (moves) return { node: lost, ...(far ? { end: lost + ":end" } : {}) };
  const on = b.start ?? b.end, here = on ? plan.trip.stops.filter(s => (daysBetween(s.arriveOn, labelOf(on)) ?? -1) >= 0 && (daysBetween(labelOf(on), s.leaveOn) ?? -1) >= 0) : [];
  // On the first and last day it may still be at home, such as airport parking.
  if (on && atHome(plan, on)) return { node: lost };
  // During a connection or a side trip it may be there instead, unless its own town says which.
  const away = on ? elsewhere(plan, labelOf(on)) : [], named = b.place?.city && here.length === 1 && isStop(plan, b.place.city, here[0], b.place.country);
  if (here.length === 1 && (!away.length || named)) return { stopId: here[0].id, node: here[0].id };
  if (away.length) return { node: lost };
  // On a travel day the clock is still known when both stops share a time zone.
  return { node: here.length && here[0].zone && here.every(s => s.zone === here[0].zone) ? here[0].id : lost };
}

/** How a booking relates to the legs linked to it. `shows` means its own time still has to be kept free, `differs` that the two disagree. */
function linkedLegs(plan: TripPlan, b: Booking, legs: Leg[]): { shows: boolean; differs: boolean } | null {
  const mine = legs.filter(l => l.bookingId === b.id), first = mine[0], last = mine[mine.length - 1];
  if (!first) return null;
  const late = (x: Moment | undefined, y: Moment | undefined, node: string) => { const g = x && y ? gap({ at: zoned(plan, x, node), node }, { at: zoned(plan, y, node), node }) : null; return g?.exact ? g.min : null; };
  const from = b.start && parse(b.start), to = b.end && parse(b.end), long = !!from && !!to && (to.day - from.day) * 1440 + to.minute - from.minute > 1440;
  const head = late(b.start, first.depart, first.from), tail = late(last.arrive, b.end, last.to), fills = (h: number | null, t: number | null) => (!b.start || (h !== null && h <= 0)) && (!b.end || (t !== null && t <= 0));
  // The booking may give the times of one journey only, such as the outbound half of a return ticket.
  const one = mine.some(l => fills(late(b.start, l.depart, l.from), late(l.arrive, b.end, l.to))), covered = one;
  // A return ticket, a car hire or a ticket with connections spans its journeys, and the days between them are free.
  // Anything else, such as a day tour with a bus ride in it, keeps its whole time.
  const spans = b.attendance !== "whole" && !["activity", "restaurant"].includes(b.type) && (mine.length > 1 || long), envelope = !!b.start && !!b.end && (spans || !["flight", "train"].includes(b.type));
  const differs = envelope ? !(one && mine.length > 1) && mine.some(l => (late(b.start, l.depart, l.from) ?? 0) < 0 || (late(l.arrive, b.end, l.to) ?? 0) < 0) : !!head || !!tail;
  return { differs, shows: !covered && !spans };
}
/** A car hire, parking, a city card or a return ticket can run for days without taking up anyone's time. Only the customer knows, so more than a day is not assumed to be busy. */
export const passive = (plan: TripPlan, b: Booking) => {
  const s = b.start && parse(b.start), e = b.end && parse(b.end);
  if (b.type === "stay" || b.attendance === "whole" || !s || !e || s.dated !== e.dated) return false;
  // A flight's two clocks can be a day apart, so only the shortest it can be counts.
  const p = placeOf(plan, b), long = () => gap({ at: zoned(plan, b.start!, p.node), node: p.node }, { at: zoned(plan, b.end!, p.end ?? p.node), node: p.end ?? p.node })!.min;
  return (b.attendance === "ends" || ((e.day - s.day) * 1440 + e.minute - s.minute >= 1440 && (["other", "transfer"].includes(b.type) || (["flight", "train"].includes(b.type) && long() >= 1440)))) &&
    !plan.legs.some(l => l.bookingId === b.id && l.status !== "cancelled");
};
/** An activity of more than a day with nothing said about it. It may be a tour or a city card, so it stays busy and proves no clash. */
export const longVisit = (b: Booking) => { const s = b.start && parse(b.start), e = b.end && parse(b.end); return ["activity", "restaurant"].includes(b.type) && !b.attendance && !!s && !!e && s.dated === e.dated && (e.day - s.day) * 1440 + e.minute - s.minute >= 1440; };
/** Hire, luggage storage and other long or unnamed bookings. Nobody said whether they keep the group busy between the start and the end. */
export const loose = (plan: TripPlan, b: Booking) => {
  const s = b.start && parse(b.start), e = b.end && parse(b.end), long = s && e ? (e.day - s.day) * 1440 + e.minute - s.minute : 0;
  return passive(plan, b) || (!b.attendance && !!s && !!e && s.dated === e.dated && long > 0 && (b.type === "other" || (b.type === "transfer" && long > 240)) && !plan.legs.some(l => l.bookingId === b.id && l.status !== "cancelled"));
};
export function blocks(plan: TripPlan): Block[] {
  const list: Block[] = [], legs = route(plan);
  // Something in one place that runs past midnight has one clock, so it is where the group can be on both days.
  const point = (at: Moment, node: string, other?: Moment, given?: string[]): Point => {
    if (given) return { at, node, zones: given };
    const on = [at, ...(other ? [other] : [])].map(m => node.startsWith("unplaced:") && !/:(start|end)$/.test(node) ? zonesOn(plan, m) : undefined), both = on.every(z => z) ? on[0]!.filter(z => on.every(o => o!.includes(z))) : [];
    const zones = both.length ? both : on.every(z => z) ? [...new Set(on.flatMap(z => z!))] : undefined;
    return { at: zoned(plan, at, node), node, ...(zones ? { zones } : {}) };
  };
  const add = (b: Omit<Block, "start" | "end" | "open">, s: Known | null, from: string, to = from, zones?: string[], ends?: string[]) => {
    if (!s) return;
    const first = s.open === "start" ? to : from, second = s.open === "end" ? from : to;
    list.push({ ...b, ...(s.open ? { open: s.open } : {}), start: point(s.start, first, first === second ? s.end : undefined, s.open === "start" ? ends : zones), end: point(s.end, second, first === second ? s.start : undefined, s.open === "end" ? zones : ends) });
  };
  const live = plan.bookings.filter(b => b.status !== "cancelled");
  for (const l of legs) {
    const name = `${l.mode === "unknown" ? "Travel" : l.mode[0].toUpperCase() + l.mode.slice(1)} from ${nodeName(plan, l.from)} to ${nodeName(plan, l.to)}`;
    add({ id: l.id, kind: "leg", name, leg: l, booked: confirmed(l.status), evidence: l.evidenceId ? [l.evidenceId] : [], event: legEvent(l), ...whom(riders(plan, l)) }, known(l.depart, l.arrive), l.from, l.to);
  }
  // A booking and its itinerary entry, leg or stay are one event. The entry stands in only when it covers the booked time.
  const shown = new Set<string>(live.filter(b => (["stay", "other"].includes(b.type) && plan.stays.some(s => s.bookingId === b.id && s.status !== "cancelled")) || linkedLegs(plan, b, legs)?.shows === false).map(b => b.id));
  for (const a of plan.activities) {
    if (a.status === "cancelled" || legs.some(l => describesLeg(a, l))) continue;
    const booking = live.find(b => b.id === a.bookingId), part = legs.find(l => touchesLeg(plan, a, l)), s = timed(plan, a), t = booking && known(booking.start, booking.end);
    if (booking && t) {
      if (!s || s.open) continue;
      const node = placeOf(plan, booking).node, early = gap({ at: zoned(plan, s.start, a.stopId), node: a.stopId }, { at: zoned(plan, t.start, node), node }), late = gap({ at: zoned(plan, t.end, node), node }, { at: zoned(plan, s.end, a.stopId), node: a.stopId });
      if (early?.exact && late?.exact && early.min >= 0 && late.min >= 0) shown.add(booking.id);
    } else if (booking) shown.add(booking.id);
    add({ id: a.id, kind: a.kind === "rest" ? "rest" : "activity", name: a.title, stopId: a.stopId, spot: spotOf(a.place), ...(a.place?.coordinates ? { coordinates: a.place.coordinates } : {}), ...(a.durationMinutes && !a.start !== !a.end ? { lasts: { minutes: a.durationMinutes, from: a.start ? "start" as const : "end" as const } } : {}), ...whom(a.who ?? booking?.who), ...(booking ? { event: booking.id } : part ? { event: legEvent(part) } : {}),
      booked: confirmed(a.status) || (!!booking && heldBooking(booking)), evidence: booking?.evidenceId ? [booking.evidenceId] : [] }, s, a.stopId);
  }
  for (const b of live) if (!shown.has(b.id) && b.type !== "stay") {
    const l = legs.find(x => x.bookingId === b.id), s = known(b.start, b.end);
    // The same journey entered twice, once as a booking and once as a leg, is a likely copy and not proof of a clash.
    const twin = !l && journeys.includes(b.type) ? legs.find(x => !x.bookingId && (b.start ? x.depart?.local === b.start.local : !!b.end && x.arrive?.local === b.end.local) && (!b.stopId || ((x.from === b.stopId || x.to === b.stopId) && (x.mode === "unknown" || (["flight", "train"].includes(x.mode) ? x.mode : "transfer") === b.type)))) : undefined;
    const p: ReturnType<typeof placeOf> = l ? { node: l.from, end: l.to } : twin && b.end && twin.arrive?.local === b.end.local ? { ...(b.stopId ? { stopId: b.stopId } : {}), node: twin.from, end: twin.to } : placeOf(plan, b);
    const block = { id: b.id, kind: "booking" as const, name: b.label ?? "Your reservation", event: b.id, ...(twin ? { twin: twin.id } : {}), ...(longVisit(b) || (!b.attendance && !["flight", "transfer"].includes(b.type) && loose(plan, b)) || (!l && (maybeConnects(plan, b) || (b.type === "flight" && partyDiffers(plan, b)))) ? { guess: true as const } : {}), ...whom(b.who),
      ...(p.stopId ? { stopId: p.stopId } : {}), spot: spotOf(b.place), ...(b.place?.coordinates ? { coordinates: b.place.coordinates } : {}), booked: heldBooking(b), evidence: b.evidenceId ? [b.evidenceId] : [] };
    // Flights that connect are one journey. The group is away from the first takeoff to the last landing.
    const flight = !l && !twin && b.type === "flight" && b.start ? flightEnds(plan, b).with : [], first = flight[0], last = flight[flight.length - 1];
    if (flight.length > 1 && last.end && flightEnds(plan, first).from && !flight.some(x => legs.some(o => !o.bookingId && !!o.depart && o.depart.local === x.start!.local))) {
      if (b === first) add({ ...block, layover: true, ...(sideTrip(plan, flight) || flight.some(x => partyDiffers(plan, x)) ? { guess: true as const } : {}) }, { start: first.start!, end: last.end }, p.node, placeOf(plan, last).end);
      continue;
    }
    if (!loose(plan, b)) { add(block, s, p.node, p.end, p.from, p.zones); continue; }
    add(block, { start: b.start!, end: b.start!, open: "end" }, p.node, p.node, p.from, p.from);
    add(block, { start: b.end!, end: b.end!, open: "start" }, p.end ?? p.node, p.end ?? p.node, p.zones, p.zones);
  }
  return list;
}
const whom = (who?: string[]) => who ? { who } : {};

/** Whether two blocks are the same thing: a booking and its own entry, or a journey and the line that repeats it. A package or a pass holds several things that can still clash. */
function oneEvent(plan: TripPlan, a: Block, b: Block): boolean {
  if (!a.event || a.event !== b.event) return false;
  if (a.kind === "booking" || b.kind === "booking" || (a.leg && b.leg)) return true;
  const leg = a.leg ? a : b.leg ? b : null, own = leg === a ? b : a, booking = plan.bookings.find(x => x.id === a.event);
  if (!leg) return a.id === b.id || (plain(a.name) === plain(b.name) && a.start.at.local === b.start.at.local);
  if (!booking || journeys.includes(booking.type) || plan.activities.find(x => x.id === own.id)?.kind === "transport") return true;
  // A day tour with a bus ride in it covers the ride.
  const s = gap(own.start, leg.start), e = gap(leg.end, own.end);
  return !!own.open || !!leg.open || !s || !e || (s.max >= 0 && e.max >= 0);
}

/** ab is a.start to b.end, and ba is b.start to a.end. At least one of the two has a single known time. */
function inside(a: Block, b: Block, ab: number, ba: number) {
  if (a.open && b.open) return a.open === "end" && b.open === "end" && ab === 0;
  const [p, before, after] = a.open ? [a, ba, ab] : [b, ab, ba];
  return p.open === "end" ? before >= 0 && after > 0 : before > 0 && after >= 0;
}
/** Every stretch of real time an item can mean. A length counted from a repeated hour moves with it. */
const stretches = (b: Block): [number, number][] | null => {
  if (!b.lasts) return periods(b.start, b.end);
  const all = readings(b.lasts.from === "start" ? b.start : b.end), n = b.lasts.minutes * 60_000;
  return all.length ? all.map((t): [number, number] => b.lasts!.from === "start" ? [t, t + n] : [t - n, t]) : null;
};
/** Minutes from one end of an item to a moment, or back, in every reading of a length counted from a repeated hour. */
function fromEnd(b: Block, end: "start" | "end", p: Point): Gap | null {
  const all = b.lasts && stretches(b), at = readings(p);
  if (!all || !at.length) return end === "end" ? gap(b.end, p) : gap(p, b.start);
  const list = all.flatMap(([s, e]) => at.map(t => Math.round((end === "end" ? t - e : s - t) / 60_000))), min = Math.min(...list), max = Math.max(...list);
  return { min, max, exact: min === max, bounded: true };
}
/** Whether two items share any time. `sure` means they do in every reading of the times supplied. Null means they do not, or nothing can be said. */
function clash(a: Block, b: Block): { sure: boolean; minutes?: number } | null {
  const ab = gap(a.start, b.end), ba = gap(b.start, a.end);
  if (!ab || !ba) return null;
  // One known time inside the other item is a clash, but its length is unknown.
  if (a.open || b.open) return inside(a, b, ab.min, ba.min) && (!a.open || !b.open || ab.exact) ? { sure: true } : ab.bounded && ba.bounded && !(a.open && b.open) && inside(a, b, ab.max, ba.max) ? { sure: false } : null;
  const x = stretches(a), y = stretches(b);
  if (x && y) {
    const shared = x.flatMap(([s, e]) => y.map(([t, f]) => Math.min(e, f) - Math.max(s, t))), least = Math.min(...shared), most = Math.max(...shared);
    return most <= 0 ? null : { sure: least > 0, minutes: Math.round((least > 0 ? least : most) / 60_000) };
  }
  if (ab.max <= 0 || ba.max <= 0) return null;
  if (ab.exact && ba.exact) { const own = [a, b].map(z => gap(z.start, z.end)!).filter(g => g.exact).map(g => g.min); return { sure: true, minutes: Math.min(ab.min, ba.min, ...own) }; }
  // An unknown arrival zone does not matter when one known end already falls inside the other item.
  const at = (p: Point, q: Point) => gap(p, q)?.min ?? -1;
  if ((ab.min > 0 && ba.min > 0) || (ba.min > 0 && at(a.start, b.start) >= 0) || (ab.min > 0 && at(b.start, a.start) >= 0) || (ab.min > 0 && at(b.end, a.end) >= 0) || (ba.min > 0 && at(a.end, b.end) >= 0)) return { sure: true };
  if (ab.bounded && ba.bounded) return { sure: false };
  // The zones are unknown, but the clocks alone overlap. That is worth checking and proves nothing.
  const wall = (p: Point, q: Point) => { const s = parse(p.at)!, e = parse(q.at)!; return (e.day - s.day) * 1440 + e.minute - s.minute; };
  return [[a.start, b.end], [b.start, a.end], [a.start, a.end], [b.start, b.end]].every(([p, q]) => wall(p, q) > 0) ? { sure: false } : null;
}
const supplied = (s: SuppliedMinutes | undefined) => s && Number.isFinite(s.minutes) && s.minutes >= 0 ? s : undefined;

/** Still running on a day after the last one. A late night that ends by 6 AM belongs to the evening before. */
export const overruns = (end: Moment | undefined, lastDay: string) => { const e = end && parse(end), over = e && daysBetween(lastDay, e.on); return !!over && (over > 1 || (over === 1 && e.minute > 360)); };

export function checkSchedule(raw: TripPlan): Issue[] {
  const plan = withClocks(raw);
  const issues: Issue[] = [], all = blocks(plan), parts = parties(plan).map(p => ({ ...p, stops: journey(p.plan), path: route(p.plan) }));
  /** Whether an item and a leg are for the same people. */
  const shares = (b: { who?: string[] }, l: Leg, who?: string[]): Company => who && b.who?.length && !b.who.some(id => who.includes(id)) ? "apart" : together(plan.party, b.who, riders(plan, l));
  const say = (...a: Parameters<typeof issue>) => { issues.push(issue(...a)); };
  const { trip } = plan;

  /* Times that cannot exist, or have two meanings. */
  const times: [string, string, Moment | undefined][] = [
    ...active(plan.legs).flatMap(l => [[l.id, l.from, l.depart], [l.id, l.to, l.arrive]] as [string, string, Moment | undefined][]),
    ...plan.activities.filter(a => a.status !== "cancelled").flatMap(a => [[a.id, a.stopId, a.start], [a.id, a.stopId, a.end]] as [string, string, Moment | undefined][]),
    ...plan.bookings.filter(b => b.status !== "cancelled").flatMap(b => {
      // A flight is filed under one stop, and may leave from or land in another place with its own clock changes.
      const { from, to } = b.type === "flight" ? flightEnds(plan, b) : { from: b.stopId, to: b.stopId };
      return [[b.id, from ?? "", b.start], [b.id, to ?? "", b.end]] as [string, string, Moment | undefined][];
    }),
  ];
  for (const [id, node, raw] of times) {
    if (!raw) continue;
    const at = zoned(plan, raw, node), r = resolve(at);
    if (r.ok) continue;
    if (r.reason === "ambiguous") say("TIME_AMBIGUOUS", "missing_information", [id], `${raw.local.slice(11)} happens twice that night because the clocks change.`, { facts: { time: raw.local } });
    else if (["invalid", "nonexistent", "offset_mismatch"].includes(r.reason)) say("TIME_INVALID", "confirmed_conflict", [id], r.reason === "nonexistent"
      ? `${raw.local.slice(11)} does not exist on that date because the clocks change.` : "A date, time or time zone is not valid.", { needsInput: true, facts: { time: raw.local, problem: r.reason } });
  }

  /* Each item on its own. */
  const twice = (p: Point) => { const r = resolve(p.at); return !r.ok && r.reason === "ambiguous"; };
  for (const b of all) {
    if (b.open) continue;
    const g = gap(b.start, b.end);
    if (!g) continue;
    if (b.leg) {
      if (g.max <= 0) say("LEG_ARRIVES_BEFORE_DEPARTURE", "confirmed_conflict", [b.id], `${b.name} arrives before it leaves.`, { evidence: b.evidence, needsInput: true, facts: { minutes: g.max } });
      else if (!g.exact) { if (!twice(b.start) && !twice(b.end)) say("TIMEZONE_UNKNOWN", "missing_information", [b.id], `${b.name} crosses places with unknown time zones.`, { severity: "advisory" }); }
      else if (b.leg.durationMinutes !== undefined && b.leg.durationMinutes !== g.min) say("LEG_DURATION_MISMATCH", "potential_conflict", [b.id],
        `${b.name} is listed as ${b.leg.durationMinutes} minutes, but its times are ${g.min} minutes apart.`, { evidence: b.evidence, needsInput: true, facts: { listed: b.leg.durationMinutes, scheduled: g.min } });
    } else if (g.max <= 0) {
      // With no time zone, an hour that repeats when the clocks go back could explain a small step backwards.
      const dst = !b.start.at.zone && !b.start.at.offset && !b.start.zones && parse(b.start.at)!.dated && g.max > -60 && parse(b.start.at)!.minute < 240;
      say("TIME_RANGE_INVALID", dst ? "potential_conflict" : "confirmed_conflict", [b.id], `${b.name} ends before it starts.`, { needsInput: true });
    } else if (!g.bounded && b.stopId && b.kind === "booking") say("TIMEZONE_UNKNOWN", "missing_information", [b.id], `${b.name} crosses places with unknown time zones.`, { severity: "advisory" });
    else {
      const a = plan.activities.find(x => x.id === b.id);
      if (a?.durationMinutes && g.bounded && a.durationMinutes > g.max) say("DURATION_EXCEEDS_SLOT", "confirmed_conflict", [b.id],
        `${b.name} needs ${a.durationMinutes} minutes but has ${g.max}.`, { severity: "important", facts: { needs: a.durationMinutes, has: g.max } });
    }
  }
  const ok = all.filter(b => { const g = gap(b.start, b.end); return b.open ? !!g : !!g && g.max > 0; });

  /* Times that were never given. Without them a clash can go unseen. */
  for (const l of route(plan)) {
    const what = l.mode === "unknown" ? "transport" : l.mode, stop = (n: string) => trip.stops.some(s => s.id === n);
    if (stop(l.to) && !l.arrive) say("ARRIVAL_TIME_UNKNOWN", "missing_information", [l.id], `We don't know when your ${what} arrives in ${nodeName(plan, l.to)}.`, { severity: "advisory", facts: { what, place: nodeName(plan, l.to) } });
    if (stop(l.from) && !l.depart) say("DEPARTURE_TIME_UNKNOWN", "missing_information", [l.id], `We don't know when your ${what} leaves ${nodeName(plan, l.from)}.`, { severity: "advisory", facts: { what, place: nodeName(plan, l.from) } });
  }
  const described = new Set(plan.activities.filter(a => route(plan).some(l => describesLeg(a, l))).map(a => a.id));
  const liveBookings = plan.bookings.filter(b => b.status !== "cancelled" && b.type !== "stay"), carried = new Set([...plan.legs, ...plan.stays].map(x => x.bookingId));
  const vague = [...plan.activities.filter(a => a.status !== "cancelled" && a.kind !== "rest" && !described.has(a.id) && !liveBookings.some(b => b.id === a.bookingId && b.start && b.end) && !span(a.start, a.end, a.durationMinutes)),
    ...liveBookings.filter(b => !(b.start && b.end) && !carried.has(b.id) && !plan.activities.some(a => a.bookingId === b.id && a.status !== "cancelled"))].map(x => x.id);
  if (vague.length) say("ACTIVITY_TIME_UNKNOWN", "missing_information", vague, "Some plans have no full time, so clashes with them can go unseen.", { severity: "advisory", needsInput: false });
  for (const b of liveBookings) if (!b.stopId && !carried.has(b.id) && (b.start || b.end) && !placeOf(plan, b).stopId)
    say("BOOKING_LOCATION_UNKNOWN", "missing_information", [b.id], `We don't know which stop ${b.label ?? "your reservation"} is in.`, { severity: "advisory", facts: { label: b.label ?? "your reservation" } });

  /* Before arrival and after departure. */
  const frames = new Set<string>();
  const mixed = new Set<string>();
  for (const { who, stops, path } of parts) for (const s of stops) {
    const here = ok.filter(b => !b.leg && b.stopId === s.stopId);
    const dayOnly = plan.activities.filter(a => a.stopId === s.stopId && a.status !== "cancelled" && a.on && !described.has(a.id) && !known(a.start, a.end, a.durationMinutes));
    const { arrival, departure } = s;
    /* When a leg gives only one time, the other still has a limit: it cannot arrive before it leaves. */
    const at = arrival && path.findIndex(l => l.id === arrival.id), to = departure && path.findIndex(l => l.id === departure.id);
    const point = (m: Moment, node: string): Point => ({ at: zoned(plan, m, node), node });
    const reached = (i: number): { p: Point; exact: boolean } | null => { const l = path[i]; if (!l) return null; if (l.arrive) return { p: point(l.arrive, l.to), exact: true }; if (l.depart) return { p: point(l.depart, l.from), exact: false };
      const b = path[i - 1]?.to === l.from ? reached(i - 1) : null; return b && { ...b, exact: false }; };
    const left = (i: number): { p: Point; exact: boolean } | null => { const l = path[i]; if (!l) return null; if (l.depart) return { p: point(l.depart, l.from), exact: true }; if (l.arrive) return { p: point(l.arrive, l.to), exact: false };
      const b = path[i + 1]?.from === l.to ? left(i + 1) : null; return b && { ...b, exact: false }; };
    const verdict = (g: Gap | null, open: boolean, exact: boolean, company: Company): IssueClass | null => {
      const late = (n: number) => n < 0 || ((open || !exact) && !n);
      // In the hour that repeats, one reading can clash and the other not. With an unknown zone, only the widest reading proves anything.
      if (!g || !(g.bounded ? late(g.min) : late(g.max))) return null;
      return late(g.max) && company === "same" ? "confirmed_conflict" : "potential_conflict";
    };
    for (const [leg, bound] of [[arrival, arrival && reached(at!)], [departure, departure && left(to!)]] as const) {
      if (!leg || !bound) continue;
      const into = leg === arrival, what = `${confirmed(leg.status) ? "confirmed " : ""}${leg.mode === "unknown" ? "transport" : leg.mode}`;
      for (const b of here) {
        if (b.twin === leg.id) continue;
        if (b.event === legEvent(leg) && oneEvent(plan, b, ok.find(x => x.leg?.id === leg.id) ?? b)) continue;
        const company = shares(b, leg, who);
        if (company === "apart") continue;
        const kind = verdict(fromEnd(b, into ? "start" : "end", bound.p), b.open === (into ? "start" : "end"), bound.exact, b.guess ? "unknown" : company), clock = bound.p.at.local;
        if (bound.exact || kind) frames.add(leg.id + "|" + b.id);
        if (!kind) continue;
        if (company === "unknown") mixed.add(b.id).add(leg.id);
        if (into) say("ACTIVITY_BEFORE_ARRIVAL", kind, [b.id, leg.id], `${b.name} starts before your ${what} arrives.`, { evidence: [...b.evidence, ...(leg.evidenceId ? [leg.evidenceId] : [])], facts: { [bound.exact ? "arrives" : "leaves"]: clock, starts: b.start.at.local } });
        else say("ACTIVITY_AFTER_DEPARTURE", kind, [b.id, leg.id], `${b.name} ends after your ${what} leaves.`, { evidence: b.evidence, facts: { [bound.exact ? "leaves" : "arrives"]: clock, ends: b.end.at.local } });
      }
    }
    for (const a of dayOnly) {
      if ([arrival, departure].some(l => l && shares(a, l, who) !== "same")) continue;
      const early = arrival?.arrive && daysBetween(labelOf(arrival.arrive), a.on!), late = departure?.depart && daysBetween(a.on!, labelOf(departure.depart));
      if (typeof early === "number" && early < 0) say("ACTIVITY_BEFORE_ARRIVAL", "confirmed_conflict", [a.id, arrival!.id], `${a.title} is on a day before you arrive in ${s.name}.`);
      if (typeof late === "number" && late < 0) say("ACTIVITY_AFTER_DEPARTURE", "confirmed_conflict", [a.id, departure!.id], `${a.title} is on a day after you leave ${s.name}.`);
    }
  }
  if (mixed.size) say("GROUP_ASSIGNMENT_UNKNOWN", "missing_information", [...mixed], "Some plans overlap, and we don't know who is going to each.", {});
  // A flight can leave the evening before, land the morning after, or cross the date line. The trip's days reach as far as its journeys.
  const travelled = (list: (Moment | undefined)[], bound: string, sign: 1 | -1) => [...trip.stops.flatMap(s => [s.arriveOn, s.leaveOn]), ...list.flatMap(m => m ? [labelOf(m)] : [])].reduce((far, on) => sign * (daysBetween(far, on) ?? 0) > 0 ? on : far, bound);
  // Connections on the way there and back count too: across the date line one can leave on a later date than it gets home.
  const out = parts.flatMap(p => { const i = p.stops[0]?.arrival ? p.path.findIndex(l => l.id === p.stops[0].arrival!.id) : -1; return p.path.slice(0, i + 1); }), back = parts.flatMap(p => { const last = p.stops.at(-1)?.departure, i = last ? p.path.findIndex(l => l.id === last.id) : -1; return i < 0 || p.path.at(-1)?.to !== "home" ? [] : p.path.slice(i); });
  const dawn = travelled([...out, ...parts.flatMap(p => p.path.filter(l => l.from === "home"))].flatMap(l => [l.depart, ...(out.includes(l) ? [l.arrive] : [])]), trip.startOn, -1), dusk = travelled([...back.flatMap(l => [l.depart, l.arrive]), ...parts.flatMap(p => p.path.filter(l => l.to === "home").map(l => l.arrive))], trip.endOn, 1);
  /* Transport booked without a leg reaches past the trip days too: a night flight, or the train that meets it. */
  const rides = plan.bookings.filter(b => b.status !== "cancelled" && journeys.includes(b.type) && (b.start || b.end) && [b.start, b.end].every(m => !m || parse(m)));
  const ridesFrom = (bound: string, sign: 1 | -1) => {
    // Seen from the trip: the near end is where a ride starts from it, and the far end is where it leads.
    const near = (b: Booking) => (sign > 0 ? b.start ?? b.end : b.end ?? b.start)!, far = (b: Booking) => (sign > 0 ? b.end ?? b.start : b.start ?? b.end)!, taken = new Set<Booking>();
    // With only its far end known, a night journey may have set off the day before. An evening flight to Australia lands two dates later.
    const slack = (b: Booking) => b.type === "transfer" || (sign > 0 ? b.start : b.end) ? 0 : b.type === "flight" ? 2 : 1;
    let day = bound;
    for (let grew = true; grew;) { grew = false;
      for (const b of rides) if (!taken.has(b) && sign * (daysBetween(day, labelOf(near(b))) ?? 0) <= slack(b) || (!taken.has(b) && [...taken].some(x => { const wait = sign * (wallOf(near(b)) - wallOf(far(x))); return parse(near(b))!.dated === parse(far(x))!.dated && wait >= 0 && wait <= (x.type === "flight" && !(sign > 0 ? x.end : x.start) ? 2880 : 1440); }))) {
        taken.add(b); grew = true;
        if (sign * (daysBetween(day, labelOf(far(b))) ?? 0) > 0) day = labelOf(far(b));
      } }
    return { taken, day };
  };
  const [before, after] = [ridesFrom(dawn, -1), ridesFrom(dusk, 1)];
  // A hotel booking with no stay record has nights nobody else checks.
  for (const b of plan.bookings) if (b.type === "stay" && b.status !== "cancelled" && !plan.stays.some(s => s.bookingId === b.id && s.status !== "cancelled")) {
    const from = b.start && labelOf(b.start), to = b.end && labelOf(b.end), [early, late] = b.stopId ? [dawn, dusk] : [before.day, after.day];
    if ((from && (daysBetween(from, late) ?? 0) < 0) || (to && (daysBetween(early, to) ?? 0) < 0)) say("OUTSIDE_TRIP_DATES", "confirmed_conflict", [b.id], `${b.label ?? "Your reservation"} is outside the trip dates.`, { facts: { on: from ?? to! } });
  }
  for (const a of plan.activities) if (a.status !== "cancelled" && a.on && a.start && daysBetween(a.on, labelOf(a.start)) !== 0)
    say("TIME_RANGE_INVALID", "confirmed_conflict", [a.id], `${a.title} is listed on one day and starts on another.`, { severity: "important", needsInput: true, facts: { on: a.on, starts: a.start.local } });
  for (const [a, on, title] of [...plan.activities.map(a => [a, a.on ?? (timed(plan, a) && labelOf(timed(plan, a)!.start)), a.title] as const), ...liveBookings.map(b => [b, (b.start ?? b.end) && labelOf((b.start ?? b.end)!), b.label ?? "Your reservation"] as const)]) {
    if (!on || a.status === "cancelled") continue;
    if ("type" in a && journeys.includes(a.type) && before.taken.has(a) && after.taken.has(a)) continue;
    // Airport parking or a hotel on the way has no stop, and can be on any day the group travels.
    const [early, late] = "type" in a && !a.stopId ? [before.day, after.day] : [dawn, dusk];
    const from = daysBetween(early, on), to = daysBetween(on, late);
    // After a long wait, the far half of a connection can be days from the trip itself.
    const wait = "type" in a && a.type === "flight" && fellows(plan, a).some(x => [x.start, x.end].some(m => { const n = m && parse(m) ? daysBetween(on, labelOf(m)) : null; return n !== null && (from !== null && from < 0 ? n > 0 && n <= 3 : n < 0 && n >= -3); }));
    if ((from !== null && from < 0) || (to !== null && to < 0)) say("OUTSIDE_TRIP_DATES", wait ? "potential_conflict" : "confirmed_conflict", [a.id], `${title} ${wait ? "may be" : "is"} outside the trip dates.`, { facts: { on } });
    else if ("type" in a ? !journeys.includes(a.type) && !passive(plan, a) && overruns(a.end, late) : overruns(timed(plan, a)?.end, late)) say("OUTSIDE_TRIP_DATES", "type" in a && longVisit(a) ? "potential_conflict" : "confirmed_conflict", [a.id], `${title} runs past the end of the trip.`, { facts: { on } });
  }

  /* A journey cannot go on before the one that leads to it has ended. */
  const backwards = new Set<string>();
  for (const { stops, path } of parts) { const pairs = [...path.slice(1).map((l, i) => [path[i], l] as const).filter(([a, b]) => isVia(b.from) && a.to === b.from), ...stops.flatMap(s => s.arrival && s.departure && s.arrival.id !== s.departure.id ? [[s.arrival, s.departure] as const] : [])];
  for (const [a, b] of pairs) {
    const g = a.arrive && b.depart && gap({ at: a.arrive, node: a.to }, { at: b.depart, node: b.from });
    if (!g || !g.bounded || g.min >= 0) continue;
    backwards.add(a.id + "|" + b.id).add(b.id + "|" + a.id);
    // After two trips to the same place, which arrival goes with which departure is a guess.
    const again = path.filter(l => l.to === b.from).length > 1;
    say("TRANSFER_TOO_SHORT", g.max < 0 && !again ? "confirmed_conflict" : "potential_conflict", [a.id, b.id], `Your ${b.mode === "unknown" ? "transport" : b.mode} leaves ${nodeName(plan, b.from)} before you arrive there.`, { needsInput: true, facts: { arrives: a.arrive!.local, leaves: b.depart!.local } });
  } }
  /* A side trip leaves a stop and comes back, so it has to fit between reaching that stop and leaving it, and between other side trips. */
  for (const { path } of parts) {
    // Two trips to one village can be listed in any order, so each way out goes with the next way back by time.
    const when = path.map(l => { const at = l.depart && resolve(l.depart); return at && at.ok ? at.ms : null; }), listed = when.every(n => n !== null) ? path.map((l, i) => [l, when[i]!] as const).sort((a, b) => a[1] - b[1]).map(x => x[0]) : path, used = new Set<Leg>();
    const trips = listed.flatMap((l, i) => {
      if (isVia(l.from) || l.from === "home" || !isVia(l.to)) return [];
      let end = l, k = i;
      for (const own = new Set<Leg>(); isVia(end.to);) { const free = (x: Leg) => x.from === end.to && !used.has(x) && !own.has(x), n = listed.findIndex((x, j) => j > k && free(x)), next = listed[n < 0 ? listed.findIndex(free) : n]; if (!next) break; own.add(next); end = next; k = listed.indexOf(next); if (!isVia(end.to)) own.forEach(x => used.add(x)); }
      return end.to === l.from ? [{ at: l.from, first: l, last: end }] : [];
    });
    const wrong = (a: Leg, b: Leg, text: string) => {
      const g = a.arrive && b.depart && gap({ at: a.arrive, node: a.to }, { at: b.depart, node: b.from });
      if (!g || !g.bounded || g.min >= 0 || backwards.has(a.id + "|" + b.id)) return;
      backwards.add(a.id + "|" + b.id).add(b.id + "|" + a.id);
      say("TRANSFER_TOO_SHORT", g.max < 0 ? "confirmed_conflict" : "potential_conflict", [a.id, b.id], text, { needsInput: true, facts: { arrives: a.arrive!.local, leaves: b.depart!.local } });
    };
    const verb = (l: Leg) => l.mode === "unknown" ? "transport" : l.mode;
    for (const [i, t] of trips.entries()) {
      const town = nodeName(plan, t.at), side = nodeName(plan, t.first.to), into = path.filter(l => l.to === t.at && !trips.some(x => x.last === l)), out = path.filter(l => l.from === t.at && !trips.some(x => x.first === l));
      // After two visits to a stop, which one the side trip belongs to is a guess.
      if (into.length === 1) wrong(into[0], t.first, `Your side trip to ${side} leaves ${town} before you arrive there.`);
      if (out.length === 1) wrong(t.last, out[0], `Your ${verb(out[0])} leaves ${town} before you are back from ${side}.`);
      for (const o of trips.slice(i + 1)) if (o.at === t.at) {
        const g = [[t, o], [o, t]].map(([x, y]) => x.last.arrive && y.first.depart && gap({ at: x.last.arrive, node: t.at }, { at: y.first.depart, node: t.at }));
        if (g.every(x => x && x.bounded && x.min < 0)) say("TRANSFER_TOO_SHORT", g.every(x => x && x.max < 0) ? "confirmed_conflict" : "potential_conflict", [t.first.id, t.last.id, o.first.id, o.last.id], `Your side trips to ${side} and ${nodeName(plan, o.first.to)} overlap.`, { needsInput: true });
      }
    }
  }
  /* The stops come in one order. With no travel times, two plans on the travel day can still show it backwards. */
  for (const { who, stops, path } of parts) for (let i = 0; i < stops.length; i++) for (let j = i + 1; j < stops.length; j++) {
    const from = stops[i], to = stops[j], into = path.filter(l => l.to === to.stopId), visit = into.length > 1 || path.some(l => isVia(l.to) && sameTown(nodeName(plan, l.to), to.name, trip.stops.find(s => s.id === to.stopId)?.country)) || path.some(l => l.from === to.stopId && l.to === from.stopId);
    // A known time on either side was already compared with each plan.
    if (visit || (to.arrival && (to.arrival.arrive || to.arrival.depart)) || (from.departure && (from.departure.depart || from.departure.arrive))) continue;
    const at = (id: string) => ok.filter(b => !b.leg && b.kind !== "rest" && b.stopId === id && (!who || !b.who || b.who.some(x => who.includes(x))));
    for (const y of at(to.stopId)) for (const x of at(from.stopId)) {
      const g = y.event && y.event === x.event ? null : gap(y.end, x.start), same = together(plan.party, x.who, y.who);
      if (!g || !g.bounded || g.max < 0 || same === "apart") continue;
      say("TRANSFER_TOO_SHORT", g.min >= 0 && same === "same" && into.length && from.departure ? "confirmed_conflict" : "potential_conflict", [y.id, x.id, ...into.map(l => l.id)], `${y.name} in ${to.name} comes before ${x.name} in ${from.name}, but the trip goes from ${from.name} to ${to.name}.`, { needsInput: true, evidence: [...x.evidence, ...y.evidence] });
    }
  }
  /* A side trip out and back. Until the group returns, it cannot be at a plan in the town it left. */
  for (const { who, path } of parts) path.forEach((out, i) => {
    const home = trip.stops.find(s => s.id === out.from), end = path.findIndex((l, k) => k > i && l.to === out.from);
    const back = path[end], from = out.depart ? { at: out.depart, node: out.from } : out.arrive ? { at: out.arrive, node: out.to } : null, until = back?.arrive ? { at: back.arrive, node: back.to } : back?.depart ? { at: back.depart, node: back.from } : null;
    // With one time missing, the group is away for at least the part that is known.
    if (!home || end < 0 || !from || !until || path.slice(i + 1, end + 1).some((l, k) => l.from !== path[i + k].to)) return;
    // A nearby town with no stated zone is read on this town's clock. That is a guess, so what it shows is only possible.
    let guess = false;
    const near = (p: { at: Moment; node: string }): Point => { const at = zoned(plan, p.at, p.node); if (p.node === home.id || at.zone || at.offset) return { at, node: p.node }; guess = true; return { at: zoned(plan, p.at, home.id), node: home.id }; };
    const away: Block = { id: out.id, kind: "leg", name: "", booked: false, evidence: [], start: near(from), end: near(until) }, seen = path.slice(i, end).map(l => l.to);
    if ((gap(away.start, away.end)?.min ?? 0) <= 0) return;
    for (const b of ok) {
      const company = shares(b, out, who);
      if (company === "apart" || b.leg || b.kind === "rest" || b.stopId !== home.id || path.slice(i, end + 1).some(l => b.event === legEvent(l) || clash(b, { ...away, start: l.depart ? { at: l.depart, node: l.from } : away.start, end: l.arrive ? { at: l.arrive, node: l.to } : away.end })?.sure && l.depart && l.arrive)) continue;
      const found = clash(away, b), place = [...plan.activities, ...plan.bookings].find(x => x.id === b.id)?.place, town = place?.city;
      if (!found || (town && seen.some(n => sameTown(nodeName(plan, n), town, place!.country) || Object.keys(localNames).some(land => sameTown(nodeName(plan, n), town, land))))) continue;
      const names = seen.map(n => nodeName(plan, n)).join(" and ");
      if (town && isStop(plan, town, home, place!.country)) say(b.booked ? "BOOKING_LOCATION_MISMATCH" : "ACTIVITY_WRONG_STOP", found.sure && !guess && company === "same" ? "confirmed_conflict" : "potential_conflict", [b.id, out.id], `${b.name} is in ${home.name} while you are away in ${names}.`, { needsInput: true, evidence: b.evidence });
      else say("TOWN_UNRESOLVED", "missing_information", [b.id, out.id], `You are away in ${names} at that time. We don't know whether ${b.name} is there or in ${home.name}.`, { needsInput: false });
    }
  });

  /* Overlaps between any two items. */
  const joined = (a: Block, b: Block) => !!a.leg !== !!b.leg && (frames.has(a.id + "|" + b.id) || frames.has(b.id + "|" + a.id));
  const clashing = new Set<string>(), proven = new Set<string>();
  // Two time zones differ by just over a day at most, so items further apart cannot touch.
  const reach = ok.map(b => { const s = parse(b.start.at), e = parse(b.end.at); return s && e ? { dated: s.dated, from: Math.min(s.day, e.day) - 2, to: Math.max(s.day, e.day) } : null; });
  const apart = new Set<string>(), unsure = new Set<string>(), company = (a: Block, b: Block): Company => together(plan.party, a.who, b.who);
  for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
    const p = reach[i], q = reach[j];
    if (p && q && (p.dated !== q.dated || p.from > q.to || q.from > p.to)) continue;
    const a = ok[i], b = ok[j];
    if (oneEvent(plan, a, b) || (a.open && b.open && a.leg && b.leg)) continue;
    const found = clash(a, b);
    if (!found) continue;
    clashing.add(a.id + "|" + b.id).add(b.id + "|" + a.id);
    if (joined(a, b)) continue;
    const who = company(a, b);
    // Two entries on one booking, such as a pass or a package. One inside the other can be part of it, like lunch on a cruise.
    if (a.event && a.event === b.event && !a.leg && !b.leg) {
      if (who === "apart") continue;
      const held = (x: Block, y: Block) => { const s = gap(x.start, y.start), e = gap(y.end, x.end); return !!s && !!e && s.min >= 0 && e.min >= 0; };
      say(a.booked || b.booked ? "BOOKING_OVERLAP" : "ACTIVITY_OVERLAP", held(a, b) || held(b, a) ? "missing_information" : "potential_conflict", [a.id, b.id], `${a.name} and ${b.name} are on one booking, and their times overlap.`, { evidence: a.evidence, needsInput: true, severity: "important" });
      continue;
    }
    // Named travelers in different places at once is not a clash, but the rest of a split day cannot be checked.
    if (who === "apart") {
      // Two reservations for the same flight split nobody.
      const ride = (x: Block) => plan.bookings.some(o => o.id === x.id && o.type !== "transfer" && journeys.includes(o.type));
      if (!(ride(a) && ride(b) && a.start.at.local === b.start.at.local && a.end.at.local === b.end.at.local)) apart.add(a.id).add(b.id);
      continue;
    }
    if (who === "unknown") unsure.add(a.id).add(b.id);
    const twin = a.twin === b.id || b.twin === a.id, sure = found.sure && who === "same" && !twin && !a.guess && !b.guess && !(a.layover && !b.stopId) && !(b.layover && !a.stopId), kind: IssueClass = sure ? "confirmed_conflict" : "potential_conflict";
    if (sure) proven.add(a.id + "|" + b.id).add(b.id + "|" + a.id);
    const rest = a.kind === "rest" || b.kind === "rest", booked = a.booked || b.booked, evidence = [...a.evidence, ...b.evidence], may = sure ? "" : "may ";
    const [o, f] = a.open ? [a, b] : [b, a], text = twin ? `${a.name} and ${b.name} may be the same journey.`
      : o.open ? f.open ? `${o.name} and ${f.name} start at the same time.` : `${o.name} ${sure ? o.open === "end" ? "starts" : "ends" : o.open === "end" ? "may start" : "may end"} during ${f.name}.`
      : `${a.name} and ${b.name} ${may}overlap${found.minutes === undefined ? "" : ` by ${sure ? "" : "up to "}${found.minutes} minutes`}.`;
    say(rest ? "REST_OVERLAP" : booked ? "BOOKING_OVERLAP" : "ACTIVITY_OVERLAP", kind, [a.id, b.id], text, { evidence, needsInput: !sure || (!rest && a.booked && b.booked),
      ...(found.minutes === undefined ? {} : { facts: { minutes: found.minutes } }), ...(rest || !booked ? { severity: "important" as const } : {}) });
  }
  /* Nobody is at a stop before the flight that brings them there lands, or after the flight that takes them away leaves. Both are read on that stop's own clock, so no other time zone is needed. */
  for (const b of plan.bookings) if (["flight", "train"].includes(b.type) && b.status !== "cancelled" && (b.start || b.end) && !plan.legs.some(l => l.bookingId === b.id && l.status !== "cancelled")) {
    // A train on the day the group changes towns is probably how it gets there. Nothing says so, so it proves no clash.
    const rail = b.type === "train", placed = rail ? { ...between(plan, b), across: undefined, with: [b] } : flightEnds(plan, b), { across } = placed, { from, to } = across ? flightEnds(plan, across) : placed, flight = b.label ?? `Your ${b.type}`, soft = !!across || rail;
    if (across) say("TIMEZONE_UNKNOWN", "missing_information", [across.id, b.id], `We can't tell whether ${flight} is before or after ${across.label ?? "your other flight"}. Add the time zone of each airport.`);
    // A leg with its own time for this was compared above.
    const timed = (stop: string | undefined, into: boolean) => parts.some(p => p.stops.some(s => s.stopId === stop && (into ? s.arrival?.arrive : s.departure?.depart)));
    // With one time missing the other still counts: nobody is there before the flight has even left, or still there once it has landed.
    for (const [stop, at, into, there] of [[to, b.end ?? b.start, true, b.end ? to : from], [from, b.start ?? b.end, false, b.start ? from : to]] as const) for (const x of stop && stop !== "home" && at && !timed(stop, into) ? ok.filter(o => o.stopId === stop && o.event !== b.id && !plan.bookings.some(x => x.id === o.id && journeys.includes(x.type)) && !proven.has(o.id + "|" + b.id)) : []) {
      // Read this way round, the flight could start or end at a connection nobody entered, on another clock. Without its own zone that proves nothing, and beside another flight it says nothing.
      const farther = into ? !b.end : !b.start, own = !!(at!.zone || at!.offset);
      if (farther && !own && !rail && rides.some(o => o !== b && o.type === "flight" && !placed.with.includes(o) && (n => n !== null && n >= 0 && n <= 3)(into ? daysBetween(labelOf((o.end ?? o.start)!), labelOf(at!)) : daysBetween(labelOf(at!), labelOf((o.start ?? o.end)!))))) continue;
      const guess = soft || (farther && !own) || (!!b.start && !!b.end && maybeConnects(plan, b)) || sideTrip(plan, placed.with) || (!rail && placed.with.some(x => partyDiffers(plan, x))), node = there ?? "unplaced:" + b.id, here = { at: zoned(plan, at!, node), node }, g = into ? gap(x.start, here) : gap(here, x.end), who = company(x, { who: b.who } as Block);
      // In one of the two orders the group is away between these two flights. The other flight already covers the rest.
      if (across) { const p = into ? across.end : across.start, then = p && { at: zoned(plan, p, stop!), node: stop! }, rest = then && (into ? gap(then, x.end) : gap(x.start, then)); if (!rest || rest.max <= 0) continue; }
      if (!g?.bounded || g.max <= 0 || g.min > 1440 || who === "apart" || (soft && issues.some(o => o.affected.includes(x.id) && o.affected.includes(b.id) && /OVERLAP$/.test(o.code))) || (!rail && proven.has(x.id + "|" + flightEnds(plan, b).with[0].id))) continue;
      if (who === "unknown") unsure.add(x.id).add(b.id);
      say(into ? "ACTIVITY_BEFORE_ARRIVAL" : "ACTIVITY_AFTER_DEPARTURE", g.min > 0 && who === "same" && !x.guess && !guess ? "confirmed_conflict" : "potential_conflict", [x.id, b.id], into ? `${x.name} ${guess ? "may start" : "starts"} before ${flight} ${!b.end ? "leaves" : rail ? "arrives" : "lands"}.` : `${x.name} ${guess ? "may end" : "ends"} after ${flight} ${b.start ? "leaves" : rail ? "arrives" : "lands"}.`, { facts: { [(into ? b.end : !b.start) ? "arrives" : "leaves"]: at!.local, [into ? "starts" : "ends"]: (into ? x.start : x.end).at.local } });
    }
  }
  /* Someone who flies in after the others, or home before them, is not there for the plans on the days between. Nothing links that flight to a stop, so it is only possible. */
  const trips = [...plan.bookings.filter(b => rides.includes(b) && !plan.legs.some(l => l.bookingId === b.id && l.status !== "cancelled")).map(b => ({ id: b.id, local: b.type === "transfer", air: b.type === "flight", b, who: b.who, land: (b.end ?? b.start)!, leave: (b.start ?? b.end)! })),
    ...plan.legs.filter(l => l.status !== "cancelled" && (l.depart || l.arrive) && [l.depart, l.arrive].every(m => !m || parse(m))).map(l => ({ id: l.id, local: !["flight", "train", "bus", "ferry", "car"].includes(l.mode), air: l.mode === "flight", b: null, who: riders(plan, l), land: (l.arrive ?? l.depart)!, leave: (l.depart ?? l.arrive)! }))];
  const blanks = new Map<string, string[]>();
  for (const { b, who: named } of trips) if (b && (b.type === "flight" || (b.type === "train" && named?.length))) for (const into of [true, false]) {
    const time = (t: typeof trips[number]) => into ? wallOf(t.land) : -wallOf(t.leave), mine = trips.find(t => t.b === b)!;
    // A flight on the last day is the way home, and one on the first day the way there. Neither says anything about the other end.
    if ((into ? daysBetween(labelOf(mine.land), dusk) : daysBetween(dawn, labelOf(mine.leave)))! <= 0) continue;
    // A flight placed on the way there is not how the group leaves, and one on the way home is not how it comes.
    const ends = b.type === "flight" ? flightEnds(plan, b) : { with: [b] }, atStop = (n: string | undefined) => !!n && n !== "home";
    const opposite = into ? (atStop(ends.from) && !atStop(ends.to)) || ends.to === "home" : (atStop(ends.to) && !atStop(ends.from)) || ends.from === "home";
    const own = named?.length ? named : [""], early = trips.filter(t => t !== mine && !t.local && time(t) < time(mine));
    // A journey that names nobody takes everyone, but not when it is a taxi. Beside one that does name people, it is worth asking.
    const alone = own.filter(id => !early.some(t => !id || !t.who?.length || t.who.includes(id))), blank = !!named?.length && own.length < (plan.party.members?.length ?? 0) && own.some(id => !early.some(t => t.who?.includes(id))) && early.find(t => !t.who?.length);
    if (blank) blanks.set(b.id, [...(blanks.get(b.id) ?? []), blank.id]);
    const later = !!named?.length && early.some(t => t.who?.length && !t.who.some(id => own.includes(id))), on = (t: typeof trips[number]) => (into ? daysBetween(labelOf(t.leave), dusk) : daysBetween(dawn, labelOf(t.land)))! <= 0,
      shared = (t: typeof trips[number]) => !t.who?.length || own.every(id => !id || t.who!.includes(id)), inside = (t: typeof trips[number]) => daysBetween(dawn, labelOf(t.land))! > 0 && daysBetween(labelOf(t.leave), dusk)! > 0,
      // On the first or last day it is their way there or home, even when they are not the ones who come late. So it is when one town is the whole trip, they fly the other way on its last or first day, and no side trip is in between.
      edge = b.type === "flight" && !opposite && ((trip.stops.length === 1 && trips.some(t => t !== mine && t.air && on(t) && shared(t) && (into ? wallOf(t.leave) - wallOf(mine.land) : wallOf(mine.leave) - wallOf(t.land)) >= 2880) && !trips.some(t => t !== mine && !t.local && inside(t) && shared(t))) || (into ? daysBetween(dawn, labelOf(mine.land)) : daysBetween(labelOf(mine.leave), dusk))! <= 0);
    if (!alone.length || (!later && !edge)) continue;
    if (later) apart.add(b.id);
    for (const x of ok) {
      if (x.leg || x.kind === "rest" || x.event === b.id || plan.bookings.some(o => o.id === x.id && (journeys.includes(o.type) || o.type === "stay")) || issues.some(i => i.affected.includes(x.id) && i.affected.includes(b.id))) continue;
      const here = { at: zoned(plan, into ? mine.land : mine.leave, x.start.node), node: x.start.node }, g = into ? gap(x.start, here) : gap(here, x.end), who = together(plan.party, x.who, named?.length ? alone : undefined);
      if (g?.bounded && g.max > 0 && who !== "apart") say(into ? "ACTIVITY_BEFORE_ARRIVAL" : "ACTIVITY_AFTER_DEPARTURE", "potential_conflict", [x.id, b.id], into ? `${x.name} may start before ${b.label ?? `a ${b.type}`} ${b.type === "train" ? "arrives" : "lands"}.${later ? " Not everyone may be there." : ""}` : `${x.name} may end after ${b.label ?? `a ${b.type}`} leaves.${later ? " Not everyone may be there." : ""}`, { needsInput: true, evidence: x.evidence });
    }
  }
  /* Someone who flies out in the middle of a stay is not in that town until a flight or train brings them back. The time zones say so, or it fits no part of the route. Where they went is not recorded, so it is only possible. */
  const whole = trips.filter(t => (t.air || t.b?.type === "train") && (t.b ? t.b.start && t.b.end : active(plan.legs).some(l => l.id === t.id && l.depart && l.arrive)));
  for (const s of trip.stops) {
    const legOf = (t: typeof trips[number]) => t.b ? undefined : plan.legs.find(l => l.id === t.id), rideTogether = (t: typeof trips[number], o: typeof trips[number]) => together(plan.party, t.who, o.who) !== "apart";
    const here = (m: Moment) => m.zone ? m.zone === s.zone : undefined, days = (m: Moment) => daysBetween(s.arriveOn, labelOf(m))! >= 0 && daysBetween(labelOf(m), s.leaveOn)! >= 0;
    const goes = (t: typeof trips[number]) => t.b ? here(t.leave) === true && here(t.land) === false : legOf(t)!.from === s.id && legOf(t)!.to !== s.id, comes = (t: typeof trips[number]) => t.b ? here(t.land) === true && here(t.leave) === false : legOf(t)!.to === s.id;
    // The first flight out could be the way to this stop from a town on the same clock. It is not once someone on it has landed here.
    const away: { out: typeof trips[number]; back?: typeof trips[number] }[] = whole.filter(t => goes(t) && days(t.leave) && (!t.b || !hopsOf(plan, t.b).some(h => h.b === s.id) || whole.some(o => o !== t && comes(o) && rideTogether(o, t) && wallOf(o.land) <= wallOf(t.leave))))
      .map(out => ({ out, back: trips.filter(o => o !== out && !o.local && rideTogether(o, out) && wallOf(o.land) > wallOf(out.leave) && (o.air ? whole.includes(o) && comes(o) : days(o.land) && (o.b ? here(o.land) !== false : legOf(o)!.to === s.id))).sort((x, y) => wallOf(x.land) - wallOf(y.land))[0] }));
    const adrift = whole.filter(t => t.b && !hopsOf(plan, t.b).length && days(t.leave) && days(t.land) && !away.some(w => w.out === t || w.back === t)).sort((x, y) => wallOf(x.leave) - wallOf(y.leave)), paired = new Set<typeof trips[number]>();
    for (const out of adrift) if (!paired.has(out) && here(out.leave) !== false) { const back = adrift.find(o => o !== out && !paired.has(o) && here(o.land) !== false && wallOf(o.leave) >= wallOf(out.land) && rideTogether(o, out)); if (back) { paired.add(out).add(back); away.push({ out, back }); } }
    for (const { out, back } of away) for (const x of ok) {
      const own = plan.activities.find(a => a.id === x.id)?.place ?? plan.bookings.find(b => b.id === x.id)?.place, zone = x.start.at.zone, flight = out.b?.label ?? "your flight";
      if (x.stopId !== s.id || x.leg || x.kind === "rest" || x.event === out.id || (zone && s.zone && zone !== s.zone) || (own?.city && !isStop(plan, own.city, s)) || plan.bookings.some(o => o.id === x.id && (journeys.includes(o.type) || o.type === "stay"))) continue;
      if (wallOf(x.end.at) <= wallOf(out.leave) || (back && wallOf(x.start.at) >= wallOf(back.land)) || together(plan.party, x.who, out.who) === "apart" || issues.some(i => /conflict$/.test(i.class) && i.affected.includes(x.id) && (i.affected.includes(out.id) || (back && i.affected.includes(back.id))))) continue;
      say("ACTIVITY_AFTER_DEPARTURE", "potential_conflict", [x.id, out.id], `${x.name} is after ${flight} leaves${back ? " and before the flight back" : ""}. Someone may be out of town.`, { needsInput: true, evidence: x.evidence, facts: { leaves: out.leave.local, ends: x.end.at.local } });
    }
  }
  /* Who is in town, person by person. When others reach a stop without someone who has a later journey of their own there, or stay on after that person has left, plans that include them are only possible. */
  const everyone = plan.party.members?.length && trips.some(t => t.who?.length) ? plan.party.members.map(m => m.id) : [], moves = trips.filter(t => !t.local);
  for (const s of everyone.length ? trip.stops : []) {
    // Whether a journey reaches this stop, or leaves it: true, maybe, or false. Its own time zones can rule it out.
    const calls = moves.map(t => {
      const l = t.b ? undefined : plan.legs.find(x => x.id === t.id)!, ends = l ? { from: l.from, to: l.to } : t.b!.type === "flight" ? flightEnds(plan, t.b!) : between(plan, t.b!), hops = t.b?.type === "flight" ? hopsOf(plan, t.b) : [];
      const read = (into: boolean): boolean | null => {
        const at = into ? t.land : t.leave, far = into ? t.leave : t.land, end = into ? ends.to : ends.from, on = daysBetween(s.arriveOn, labelOf(at))! >= -1 && daysBetween(labelOf(at), s.leaveOn)! >= -1;
        if (l) return end === s.id; if (!on || (at.zone && s.zone && at.zone !== s.zone)) return false;
        if (end === s.id || (at.zone && at.zone === s.zone && far.zone && far.zone !== s.zone)) return true;
        return !end && (hops.length ? hops.some(h => (into ? h.b : h.a) === s.id) : !ends.from && !ends.to) ? null : false;
      };
      return { t, into: read(true), out: read(false) };
    }), aboard = (t: typeof trips[number], id: string) => !t.who?.length || t.who.includes(id);
    for (const id of everyone) for (const into of [true, false]) {
      const time = (t: typeof trips[number]) => into ? wallOf(t.land) : -wallOf(t.leave), key = into ? "into" as const : "out" as const, order = (x: typeof calls[number], y: typeof calls[number]) => time(x.t) - time(y.t);
      const mine = calls.filter(c => aboard(c.t, id)), sure = mine.filter(c => c[key] === true).sort(order), maybe = mine.filter(c => c[key] === null).sort(order);
      // Of flights that may be one connection, the one nearest the stop counts.
      const own = (sure[0] ?? maybe.reduce<typeof calls[number] | undefined>((a, c) => !a || time(c.t) - time(a.t) < 1440 ? c : a, undefined))?.t;
      // Others are named on the way here, and this person's own journeys never come here.
      const others = into && !own && mine.some(c => c.t.who?.length) ? calls.find(c => c.into === true && !aboard(c.t, id)) : undefined;
      if (others) for (const x of ok) if (x.stopId === s.id && !x.leg && x.kind !== "rest" && (!x.who?.length || x.who.includes(id)) && !(x.start.at.zone && s.zone && x.start.at.zone !== s.zone) && !plan.bookings.some(o => o.id === x.id && (journeys.includes(o.type) || o.type === "stay")) && !issues.some(i => /conflict$/.test(i.class) && i.affected.includes(x.id) && calls.some(c => i.affected.includes(c.t.id))))
        say("ACTIVITY_WRONG_STOP", "potential_conflict", [x.id, others.t.id], `${x.name} includes someone with no journey to ${s.name}. Not everyone may be there.`, { needsInput: true, evidence: x.evidence });
      if (!own?.who?.length || !calls.some(c => c[key] !== false && !aboard(c.t, id) && time(c.t) < time(own)) || (!into && mine.some(c => c.into === true && wallOf(c.t.land) > wallOf(own.leave)))) continue;
      for (const x of ok) {
        if (x.stopId !== s.id || x.leg || x.kind === "rest" || x.event === own.id || (x.who?.length && !x.who.includes(id)) || (x.start.at.zone && s.zone && x.start.at.zone !== s.zone) || plan.bookings.some(o => o.id === x.id && (journeys.includes(o.type) || o.type === "stay"))) continue;
        if ((into ? wallOf(x.start.at) >= wallOf(own.land) : wallOf(x.end.at) <= wallOf(own.leave)) || issues.some(i => /conflict$/.test(i.class) && i.affected.includes(x.id) && mine.some(c => i.affected.includes(c.t.id)))) continue;
        const what = own.b?.label ?? "someone's own journey";
        say(into ? "ACTIVITY_BEFORE_ARRIVAL" : "ACTIVITY_AFTER_DEPARTURE", "potential_conflict", [x.id, own.id], `${x.name} may ${into ? "start before" : "end after"} ${what} ${into ? own.air ? "lands" : "arrives" : "leaves"}. Not everyone may be there.`, { needsInput: true, evidence: x.evidence });
      }
    }
  }
  /* Three things hold whatever the route says: nobody is anywhere before they leave home, or once they have flown home, and nobody is on two journeys at once. They need the time zones the bookings state. */
  const fullTrips = trips.filter(t => !t.local && (t.b ? t.b.start && t.b.end && !(passive(plan, t.b) && t.b.start.zone === t.b.end.zone) : active(plan.legs).some(l => l.id === t.id && l.depart && l.arrive))), abroad = new Set(trip.stops.map(s => s.zone)), atHome = (m: Moment) => !!trip.originZone && m.zone === trip.originZone && !abroad.has(m.zone);
  const apartBy = (a: Moment, b: Moment) => { const g = gap({ at: a, node: "a" }, { at: b, node: "b" }); return g?.bounded ? g : null; }, reported = (...ids: string[]) => issues.some(i => /conflict$/.test(i.class) && ids.every(id => i.affected.includes(id)));
  if (!trip.stops.some(s => !s.zone)) for (const id of plan.party.members?.length ? plan.party.members.map(m => m.id) : [""]) {
    const mine = fullTrips.filter(t => !id || !t.who?.length || t.who.includes(id)).sort((x, y) => -(apartBy(x.leave, y.leave)?.min ?? 0)), first = mine[0], last = mine[mine.length - 1];
    for (const [t, into] of [[first, true], [last, false]] as const) if (t?.b && atHome(into ? t.leave : t.land)) for (const x of ok) {
      if (!x.stopId || x.leg || x.kind === "rest" || (x.who?.length && id && !x.who.includes(id)) || plan.bookings.some(o => o.id === x.id && (journeys.includes(o.type) || o.type === "stay")) || mine.some(o => reported(x.id, o.id))) continue;
      const at = { at: zoned(plan, x.start.at, x.stopId), end: zoned(plan, x.end.at, x.stopId) }, g = into ? apartBy(at.at, t.land) : apartBy(t.leave, at.end);
      if (g && g.min > 0) say(into ? "ACTIVITY_BEFORE_ARRIVAL" : "ACTIVITY_AFTER_DEPARTURE", "potential_conflict", [x.id, t.id], `${x.name} is ${into ? "before" : "after"} ${t.b.label ?? "the flight"} ${into ? "arrives" : "leaves for home"}. Not everyone may be there.`, { needsInput: true, evidence: x.evidence });
    }
    for (const [i, a] of mine.entries()) for (const b of mine.slice(i + 1)) if (a.b && b.b && !reported(a.id, b.id) && (apartBy(a.leave, b.land)?.min ?? 0) > 0 && (apartBy(b.leave, a.land)?.min ?? 0) > 0)
      say("BOOKING_OVERLAP", "potential_conflict", [a.id, b.id], `${a.b.label ?? "One journey"} and ${b.b.label ?? "another"} overlap, and someone may be on both.`, { needsInput: true });
  }
  // Beside a nameless journey, this one may be how someone joins, how they leave, or a trip of their own.
  for (const [id, others] of blanks) if (!apart.size) say("GROUP_ASSIGNMENT_UNKNOWN", "missing_information", [id, ...others], "Only some journeys say who is on them, so we can't tell who is there when.", {});
  if (unsure.size) say("GROUP_ASSIGNMENT_UNKNOWN", "missing_information", [...unsure], "Some plans overlap, and we don't know who is going to each.", {});
  if (apart.size) say("GROUP_SPLIT_UNSUPPORTED", "missing_information", [...apart], "The group splits up here. We can't check travel or timing for each part of the group.", { needsInput: false });
  /* A booking such as a rental car may or may not keep the group busy. */
  for (const b of plan.bookings) if (b.status !== "cancelled" && !b.attendance && loose(plan, b) && ok.some(x => x.event === b.id && x.kind === "booking")) {
    const { node, end, zones, from } = placeOf(plan, b), whole = { ...ok.find(x => x.id === b.id), id: b.id, start: { at: zoned(plan, b.start!, node), node, ...(from ? { zones: from } : {}) }, end: { at: zoned(plan, b.end!, end ?? node), node: end ?? node, ...(zones ? { zones } : {}) }, open: undefined } as Block;
    const during = ok.filter(x => x.event !== b.id && x.id !== b.id && clash(whole, x)).map(x => x.id);
    if (during.length) say("BOOKING_SPAN_UNKNOWN", "missing_information", [b.id, ...during], `We don't know whether ${b.label ?? "your reservation"} keeps the group busy the whole time.`, { facts: { label: b.label ?? "your reservation" } });
  }

  /* Enough time between neighbours. */
  const unknown = { between: [] as string[], terminal: [] as string[], connection: [] as string[], checkIn: false };
  const minuteOf = (b: Point) => { const r = resolve(b.at); return r.ok ? r.ms / 60_000 : null; };
  const allInstant = ok.every(b => minuteOf(b.start) !== null);
  const order = (b: Block) => { const p = parse(b.start.at)!; return allInstant ? minuteOf(b.start)! : p.dated ? p.day * 1440 + p.minute : position(b.start.at); };
  // Rest with no place can happen anywhere, so it uses up time but does not move the group.
  const placed = ok.filter(b => b.kind !== "rest" || b.spot).sort((a, b) => order(a) - order(b) || (a.id < b.id ? -1 : 1));
  const rests = ok.filter(b => b.kind === "rest" && !b.spot);
  // Keep whichever ends later, so one long item is compared with everything after it. In a split group each traveler has their own previous item.
  const previous = new Map<string, Block>(), people = plan.party.members?.map(m => m.id) ?? [], divided = placed.some(b => b.who) && people.length > 0;
  const neighbours = placed.flatMap(b => {
    const before = new Set<Block>();
    for (const who of divided ? b.who ?? people : [""]) {
      const a = previous.get(who), later = a && gap(a.end, b.end);
      if (!a || !later || later.min >= 0 || !later.exact) previous.set(who, b);
      if (a) before.add(a);
    }
    return [...before].map(a => [a, b] as const);
  });
  for (const [a, b] of neighbours) {
    if (clashing.has(a.id + "|" + b.id) || backwards.has(a.id + "|" + b.id) || (a.event && a.event === b.event) || company(a, b) !== "same") continue;
    const g = gap(a.end, b.start);
    if (!g || !g.bounded || g.min < 0) continue;
    // Midnight does not separate a late activity from an early flight. Six hours only limits what is worth reporting.
    const near = daysBetween(labelOf(a.end.at), labelOf(b.start.at)) === 0 || g.min < 360;
    let needs: SuppliedMinutes[] = [];
    if (a.leg && b.leg) {
      if (a.leg.to !== b.leg.from) continue;
      const c = supplied(b.leg.connection), own = [supplied(a.leg.after), supplied(b.leg.before), supplied(b.leg.checkIn)].filter(x => !!x), sum = own.reduce((n, x) => n + x.minutes, 0);
      if (!c && (isVia(a.leg.to) || near)) unknown.connection.push(a.id, b.id);
      // The connection rule and the check-in rule both have to be met, so the longer one decides.
      needs = c && c.minutes >= sum ? [c] : own;
      if (!needs.length) continue;
    } else if (a.leg || b.leg) {
      const leg = (a.leg ?? b.leg)!, other = a.leg ? b : a;
      // Check-in is at the airport, so it rules out a booking anywhere else.
      if (!other.stopId && b.leg && other.kind === "booking" && !other.open) { const c = supplied(leg.checkIn); if (c && g.max < c.minutes) say("TRANSFER_TOO_SHORT", c.basis === "estimate" ? "potential_conflict" : "confirmed_conflict", [a.id, b.id], `There are ${g.max} minutes between ${a.name} and ${b.name}, and check-in needs ${c.minutes}.`, { evidence: [...a.evidence, ...b.evidence], facts: { has: g.max, needs: c.minutes } }); continue; }
      if (other.stopId !== (a.leg ? leg.to : leg.from)) continue;
      const move = supplied(plan.transfers.find(t => t.from === a.id && t.to === b.id)) ?? supplied(a.leg ? leg.after : leg.before);
      const checkIn = b.leg ? supplied(leg.checkIn) : undefined;
      if (near && (!move || (b.leg?.mode === "flight" && !checkIn))) { unknown.terminal.push(a.id, b.id); unknown.checkIn ||= !!move; }
      needs = [move, checkIn].filter(x => !!x);
      if (!needs.length) continue;
    } else {
      if (!a.stopId || a.stopId !== b.stopId || sameSpot(a, b)) continue;
      const move = supplied(plan.transfers.find(t => t.from === a.id && t.to === b.id)) ?? supplied(plan.transferAllowance);
      if (!move) { if (near) unknown.between.push(a.id, b.id); continue; }
      needs = [move];
    }
    const resting = rests.filter(r => { const x = gap(a.end, r.start), y = gap(r.end, b.start); return x?.exact && y?.exact && x.min >= 0 && y.min >= 0; })
      .reduce((n, r) => n + gap(r.start, r.end)!.min, 0);
    const need = needs.reduce((n, x) => n + x.minutes, 0), free = g.max - resting, least = g.min - resting;
    const evidence = [...a.evidence, ...b.evidence, ...needs.flatMap(n => n.evidenceId ? [n.evidenceId] : [])];
    const facts = { has: free, needs: need };
    // When an end time is missing this is the best case, so it can prove a shortage but never a fit.
    const partial = !near || a.open === "end" || b.open === "start" || (unknown.connection.includes(a.id) && unknown.connection.includes(b.id)) || unknown.terminal.includes(a.id) && unknown.terminal.includes(b.id);
    if (least < need) {
      const kind: IssueClass = free >= need || needs.some(n => n.basis === "estimate") ? "potential_conflict" : "confirmed_conflict";
      say("TRANSFER_TOO_SHORT", kind, [a.id, b.id], `There are ${least} minutes between ${a.name} and ${b.name}, and ${need} are needed.`, { evidence, facts: { ...facts, has: least } });
    } else if (!partial && needs.every(n => n.basis !== "estimate")) say("TRANSFER_FITS", "verified", [a.id, b.id],
      `${free} minutes between ${a.name} and ${b.name} covers the ${need} you supplied.`, { evidence, facts });
  }
  if (unknown.between.length) say("TRANSFER_DURATION_UNKNOWN", "missing_information", unknown.between, "Travel time between some activities is unknown.", { severity: "advisory", needsInput: false });
  if (unknown.terminal.length) say("TERMINAL_TRANSFER_UNKNOWN", "missing_information", unknown.terminal,
    `Time needed around some departures or arrivals is unknown${unknown.checkIn ? ", including flight check-in" : ""}.`, { needsInput: false });
  if (unknown.connection.length) say("CONNECTION_UNKNOWN", "missing_information", unknown.connection, "The minimum connection time is unknown.", { needsInput: false });

  /* An item and its booking that name different times cannot both be right. */
  for (const b of plan.bookings) {
    if (b.status === "cancelled" || b.type === "stay") continue;
    const tell = (id: string, name: string) => say("BOOKING_LINK_MOVED", "potential_conflict", [id, b.id], `${name} and its booking show different times.`, { needsInput: true });
    const l = route(plan).find(x => x.bookingId === b.id);
    if (l && linkedLegs(plan, b, route(plan))?.differs) tell(l.id, `Your ${l.mode === "unknown" ? "transport" : l.mode}`);
    for (const a of plan.activities) {
      const s = a.bookingId === b.id && a.status !== "cancelled" ? known(a.start, a.end, a.durationMinutes) : null, t = known(b.start, b.end), node = b.stopId ?? a.stopId;
      // Getting to a booking may be linked to it and still end before it starts.
      if (!s || !t || l || (a.kind === "transport" && labelOf(s.end) === labelOf(t.start))) continue;
      const late = gap({ at: zoned(plan, t.end, node), node }, { at: zoned(plan, s.start, a.stopId), node: a.stopId }), early = gap({ at: zoned(plan, s.end, a.stopId), node: a.stopId }, { at: zoned(plan, t.start, node), node });
      if ((late?.exact && late.min > 0) || (early?.exact && early.min > 0)) tell(a.id, a.title);
    }
  }

  /* Supplied opening hours. */
  const noHours: string[] = [];
  for (const a of plan.activities) {
    if (a.kind === "rest" || a.kind === "transport" || a.status === "cancelled") continue;
    const s = timed(plan, a), from = s && parse(s.start), to = s && parse(s.end);
    const on = from?.on ?? a.on;
    if (!a.openingHours || !on) { if (a.kind === "activity" && a.place?.precision === "venue") noHours.push(a.id); continue; }
    const { periods, closedOn, evidenceId } = a.openingHours;
    const kind: IssueClass = verifiedBy(plan, evidenceId) ? "confirmed_conflict" : "potential_conflict";
    const evidence = evidenceId ? [evidenceId] : [];
    const shut = () => say("OUTSIDE_OPENING_HOURS", kind, [a.id], `${a.title} is closed that day.`, { evidence, facts: { on } });
    if (!from || !to || from.dated !== to.dated) { if (closedOn?.includes(on)) shut(); continue; }
    // Signs show local clock time, so clock changes do not matter here.
    const start = from.minute, end = to.minute + (to.day - from.day) * 1440;
    // A period that closes after midnight also covers the early hours of the next day. Periods that touch are one.
    const windows = periods.flatMap(p => { const d = daysBetween(on, p.on); return d !== null && Math.abs(d) <= 1 && !closedOn?.includes(p.on) ? [[p.open + d * 1440, (p.close <= p.open ? p.close + 1440 : p.close) + d * 1440]] : []; })
      .sort((x, y) => x[0] - y[0]).reduce<number[][]>((all, w) => { const last = all.at(-1); if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]); else all.push([...w]); return all; }, []);
    if (windows.some(([o, c]) => start >= o && end <= c && !(s!.open === "end" && start === c))) continue;
    if (closedOn?.includes(on)) shut();
    // Open around the clock that day, and nothing is known about the next one.
    else if (end > 1440 && windows.some(([o, c]) => o <= 0 && c === 1440) && ![...periods.map(p => p.on), ...(closedOn ?? [])].some(d => daysBetween(on, d) === 1)) noHours.push(a.id);
    else if (!windows.some(([o, c]) => c > 0 && o < 1440)) noHours.push(a.id);
    else say("OUTSIDE_OPENING_HOURS", kind, [a.id], `${a.title} is planned for ${clockText(start)}, outside the opening hours supplied.`, { evidence, facts: { starts: start, ends: end } });
  }
  if (noHours.length) say("OPENING_HOURS_UNKNOWN", "missing_information", noHours, "Opening times for some places are unknown.", { severity: "advisory", needsInput: false });

  stays(plan, say);
  return askProvider(tidy(issues), plan);
}

/** Where a hotel booking is: the stop it names, the stop in its town with the most of its nights, or the only stop. */
export function stayStop(plan: TripPlan, b: Booking) {
  const { stops } = plan.trip, from = b.start && labelOf(b.start), to = b.end && labelOf(b.end);
  if (b.stopId) return stops.find(s => s.id === b.stopId);
  if (!b.place?.city) return stops.length === 1 ? stops[0] : undefined;
  const shared = (s: (typeof stops)[number]) => Math.min(...[from && to ? daysBetween(from, to) : null, to ? daysBetween(s.arriveOn, to) : null, from ? daysBetween(from, s.leaveOn) : null, daysBetween(s.arriveOn, s.leaveOn)].map(n => n ?? 0));
  return stops.filter(s => isStop(plan, b.place!.city, s, b.place!.country)).sort((x, y) => shared(y) - shared(x))[0];
}
function stays(plan: TripPlan, say: (...a: Parameters<typeof issue>) => void) {
  const { trip, party } = plan, live = plan.stays.filter(s => s.status !== "cancelled");
  const people = party.adults + party.children + party.infants;
  const sized = live.filter(s => {
    const n = daysBetween(s.checkIn, s.checkOut);
    // Checking out the same day may be a day room. It covers no night.
    if (n === 0 && !s.nights) { say("STAY_DATES_INVALID", "potential_conflict", [s.id], "Check-in and checkout are on the same day, so this stay covers no night.", { needsInput: true }); return false; }
    if (n === null || n <= 0 || (s.nights !== undefined && s.nights !== n)) {
      say("STAY_DATES_INVALID", "confirmed_conflict", [s.id], n !== null && n > 0 ? `This stay lists ${s.nights} nights but its dates cover ${n}.` : "Checkout must be after check-in.", { needsInput: true });
      return false;
    }
    return true;
  });
  for (const s of live) {
    const stop = trip.stops.find(x => x.id === s.stopId), evidence = s.evidenceId ? [s.evidenceId] : [], b = plan.bookings.find(x => x.id === s.bookingId && x.type === "stay" && x.status !== "cancelled");
    if (!stop) say("ACTIVITY_WRONG_STOP", "confirmed_conflict", [s.id], "This stay is at a stop that is not on the trip.", { needsInput: true, evidence });
    if (b && ((b.start && daysBetween(labelOf(b.start), s.checkIn) !== 0) || (b.end && daysBetween(labelOf(b.end), s.checkOut) !== 0))) say("BOOKING_LINK_MOVED", "potential_conflict", [s.id, b.id], "Your stay and its booking show different dates.", { needsInput: true });
    if (!stop || !sized.includes(s)) continue;
    const early = daysBetween(stop.arriveOn, s.checkIn), late = daysBetween(s.checkOut, stop.leaveOn);
    if ((early !== null && early < 0) || (late !== null && late < 0)) say("STAY_OUTSIDE_STOP", "confirmed_conflict", [s.id], `This stay covers nights when the group is not in ${stop.name}.`, { evidence, severity: "important", needsInput: true });
    const leg = journey(plan).find(j => j.stopId === s.stopId)?.arrival, at = leg?.arrive && parse(leg.arrive);
    if (at && at.on === s.checkIn && s.checkInFrom !== undefined && at.minute < s.checkInFrom) say("CHECK_IN_WAIT", "soft_preference", [s.id, leg!.id],
      `You arrive at ${clockText(at.minute)}, and check-in starts at ${clockText(s.checkInFrom)}.`, { evidence, facts: { minutes: s.checkInFrom - at.minute } });
  }
  // A hotel booking with no stay record is checked by its own dates and town.
  const hotels = plan.bookings.filter(b => b.type === "stay" && b.status !== "cancelled" && !live.some(s => s.bookingId === b.id));
  for (const b of hotels) {
    const stop = stayStop(plan, b), name = b.label ?? "Your hotel booking", n = b.start && b.end ? daysBetween(labelOf(b.start), labelOf(b.end)) : null;
    if (n !== null && n <= 0) say("STAY_DATES_INVALID", n ? "confirmed_conflict" : "potential_conflict", [b.id], n ? "Checkout must be after check-in." : "Check-in and checkout are on the same day, so this stay covers no night.", { needsInput: true });
    if (!stop) { if (!b.place?.city) say("BOOKING_LOCATION_UNKNOWN", "missing_information", [b.id], `We don't know which stop ${b.label ?? "your hotel booking"} is in.`, { severity: "advisory", facts: { label: b.label ?? "your hotel booking" } }); continue; }
    const early = b.start ? daysBetween(stop.arriveOn, labelOf(b.start)) : null, late = b.end ? daysBetween(labelOf(b.end), stop.leaveOn) : null;
    if ((early !== null && early < 0) || (late !== null && late < 0)) say("STAY_OUTSIDE_STOP", "confirmed_conflict", [b.id], `${name} covers nights when the group is not in ${stop.name}.`, { evidence: b.evidenceId ? [b.evidenceId] : [], severity: "important", needsInput: true });
  }
  /* A group can split over several bookings, so rooms and beds are added up for each night at a stop. */
  const together = new Map<string, Stay[]>();
  for (const s of sized) for (let n = 0, all = daysBetween(s.checkIn, s.checkOut)!; n < Math.min(all, 400); n++) {
    const night = shiftLabel(s.checkIn, n), same = sized.filter(x => x.stopId === s.stopId && (daysBetween(x.checkIn, night) ?? -1) >= 0 && (daysBetween(night, x.checkOut) ?? 0) > 0);
    together.set(same.map(x => x.id).sort().join("+"), same);
  }
  for (const same of together.values()) {
    const ids = same.map(s => s.id), evidence = same.flatMap(s => s.evidenceId ? [s.evidenceId] : []), rooms = same.map(s => s.rooms ?? (same.length === 1 ? party.rooms : undefined));
    // A booking for named travelers sleeps only them. Where the others sleep is a separate question.
    const named = same.map(s => plan.bookings.find(b => b.id === s.bookingId)?.who), some = named.every(w => w?.length && w.every(id => party.members?.some(m => m.id === id))) ? new Set(named.flatMap(w => w!)) : null;
    const guests = some ? some.size : people, babies = some ? party.members!.filter(m => some.has(m.id) && m.kind === "infant").length : party.infants, part = guests < people;
    if (part) say("GROUP_ASSIGNMENT_UNKNOWN", "missing_information", ids, `${ids.length > 1 ? "These stays are" : "This stay is"} for ${guests} of ${people} travelers. We don't know where the others sleep.`, { needsInput: true });
    // People named on a booking sleep there, so a spare bed in someone else's room does not help them.
    const apart: Stay[][] = [];
    if (some) for (const [i, s] of same.entries()) { const shared = apart.filter(g => g.some(x => named[same.indexOf(x)]!.some(id => named[i]!.includes(id)))); for (const g of shared) apart.splice(apart.indexOf(g), 1); apart.push([...shared.flat(), s]); }
    if (apart.length > 1) for (const own of apart) {
      if (own.some(s => !s.rooms || !s.maxGuestsPerRoom)) continue;
      const who = new Set(own.flatMap(s => named[same.indexOf(s)]!)), young = party.members!.filter(m => who.has(m.id) && m.kind === "infant").length, beds = own.reduce((n, s) => n + s.maxGuestsPerRoom! * s.rooms!, 0), count = own.reduce((n, s) => n + s.rooms!, 0);
      if (beds < who.size) say("STAY_OCCUPANCY", beds < who.size - young && own.every(s => verifiedBy(plan, s.occupancyEvidenceId)) ? "confirmed_conflict" : "potential_conflict", own.map(s => s.id),
        `${count} ${count === 1 ? "room sleeps" : "rooms sleep"} ${beds}, and there are ${who.size} travelers.`, { evidence: own.flatMap(s => s.occupancyEvidenceId ? [s.occupancyEvidenceId] : s.evidenceId ? [s.evidenceId] : []), facts: { sleeps: beds, travelers: who.size } });
    }
    if (rooms.some(r => !r)) continue;
    const total = rooms.reduce<number>((n, r) => n + r!, 0), alone = same.length === 1;
    if (party.rooms && !part && total !== party.rooms && (alone || total < party.rooms)) say("STAY_ROOMS_MISMATCH", "potential_conflict", ids, `${alone ? "This stay has" : "These stays have"} ${total} ${total === 1 ? "room" : "rooms"}, and the trip is planned with ${party.rooms}.`, { evidence, needsInput: true });
    if (same.some(s => !s.maxGuestsPerRoom)) continue;
    const sleeps = same.reduce((n, s, i) => n + s.maxGuestsPerRoom! * rooms[i]!, 0), proofs = same.map(s => plan.evidence.find(e => e.id === s.occupancyEvidenceId));
    // Whether an infant counts is the hotel's rule, so an infant alone never proves a conflict.
    if (sleeps < guests) say("STAY_OCCUPANCY", sleeps < guests - babies && same.every(s => verifiedBy(plan, s.occupancyEvidenceId)) ? "confirmed_conflict" : "potential_conflict", ids,
      `${total} ${total === 1 ? "room sleeps" : "rooms sleep"} ${sleeps}, and there are ${guests} travelers.`, { evidence: proofs.every(p => p) ? proofs.map(p => p!.id) : evidence, facts: { sleeps, travelers: guests } });
  }
  // A hotel booking with no stay record still takes its nights.
  const lone = hotels.filter(b => b.start && b.end).map((b): Stay => ({ id: b.id, stopId: stayStop(plan, b)?.id ?? "", checkIn: labelOf(b.start!), checkOut: labelOf(b.end!), status: b.status, ...(b.quantity ? { rooms: b.quantity } : {}) }));
  const held = [...sized, ...lone];
  for (let i = 0; i < held.length; i++) for (let j = i + 1; j < held.length; j++) {
    const a = held[i], b = held[j], x = daysBetween(a.checkIn, b.checkOut), y = daysBetween(b.checkIn, a.checkOut);
    if (x === null || y === null || x <= 0 || y <= 0) continue;
    if (a.stopId === b.stopId && a.rooms && b.rooms && party.rooms && [...together.values()].filter(t => t.includes(a) && t.includes(b)).every(t => t.every(s => s.rooms) && t.reduce((n, s) => n + s.rooms!, 0) <= party.rooms!)) continue;
    say("STAY_OVERLAP", "potential_conflict", [a.id, b.id], a.stopId === b.stopId || !a.stopId || !b.stopId ? "Two stays cover the same night." : "Two stays in different places cover the same night.", { needsInput: true });
  }
  if (trip.nights <= 0) return;
  if (!live.length && hotels.length && !lone.length) { say("NIGHT_UNCOVERED", "missing_information", hotels.map(b => b.id), "Your hotel booking has no full dates, so nights can't be matched yet.", { severity: "advisory" }); return; }
  if (!live.length && !hotels.length) { say("STAY_MISSING", "missing_information", trip.stops.filter(s => s.nights > 0).map(s => s.id), "No place to stay has been added.", { severity: "advisory" }); return; }
  const start = parseLabel(trip.startOn);
  if (!start) return;
  if ([...sized, ...lone].some(s => daysBetween(trip.startOn, s.checkIn) === null)) { say("NIGHT_UNCOVERED", "missing_information", [trip.id], "Your stay has dates, but the trip does not, so nights can't be matched yet.", { severity: "advisory" }); return; }
  const open: number[] = [];
  for (let n = 1; n < trip.days; n++) {
    const night = (from: string, to: string) => { const a = daysBetween(trip.startOn, from), b = daysBetween(trip.startOn, to); return a !== null && b !== null && a <= n - 1 && b >= n; };
    if (trip.overnightAfterDays?.includes(n) || sized.some(s => trip.stops.some(x => x.id === s.stopId) && night(s.checkIn, s.checkOut)) || lone.some(s => night(s.checkIn, s.checkOut)) ||
      active(plan.legs).some(l => l.depart && l.arrive && night(labelOf(l.depart), labelOf(l.arrive)))) continue;
    open.push(n);
  }
  if (open.length) say("NIGHT_UNCOVERED", "missing_information", [trip.id], open.length === 1 ? `Night ${open[0]} has no place to stay.` : `Nights ${open.join(", ")} have no place to stay.`, { facts: { nights: open.join(",") } });
}
