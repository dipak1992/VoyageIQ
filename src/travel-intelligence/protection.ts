// Compares a proposed plan with the current one. It reports what a change would break and never applies anything.
import { checkContinuity } from "./continuity";
import { hasNepalEvidence } from "@/lib/nepal/identity";
import type { Activity, Booking, Moment, Place, Suitability, TripPlan } from "./contracts";
import { checkGeography, country, isStop, plain } from "./geography";
import { issue, tidy, type Issue } from "./issues";
import { nodeName, requirePlan, zoned } from "./journey";
import { checkSchedule, confirmed, heldBooking, span } from "./schedule";
import { clocks, placeTexts } from "./texts";
import { daysBetween, gap, labelOf, parse, resolve } from "./time";

/** A separate, explicit choice by the customer for one booking. The caller must have authenticated it. */
export type Authorization = {
  bookingId: string;
  /** "protection" is the lock, status and flexibility. "details" is everything else written on the booking. */
  allow: ("time" | "location" | "remove" | "payment" | "protection" | "details")[];
  operationId: string;
  /** The revision of the current plan the customer was looking at. An approval for another revision does not count. */
  revision: string;
  /** What the customer agreed to. A new time, place or amount must match it, so one approval never covers a different change. */
  to?: { start?: Moment; end?: Moment; stopId?: string; place?: string; paid?: Booking["paid"];
    /** For "details" and "protection": the new value of each field that changes, by its name in the plan, such as `{ quantity: 2 }`. */
    set?: Record<string, unknown> };
};
export const isProtected = (b: Booking) => b.status !== "cancelled" && heldBooking(b);

/** A proposal cannot supply a missing time zone, because a wrong one moves the booking. Add verified zones to the current plan first. */
const sameMoment = (a?: Moment, b?: Moment) => {
  if (!a || !b) return !a && !b;
  const x = resolve(a), y = resolve(b);
  return x.ok && y.ok ? x.ms === y.ms : a.local === b.local && a.zone === b.zone && a.offset === b.offset;
};
const notBefore = (a: Moment, b: Moment) => {
  const x = resolve(a), y = resolve(b);
  if (x.ok && y.ok) return x.ms >= y.ms;
  const p = parse(a), q = parse(b);
  return !!p && !!q && p.dated === q.dated && a.zone === b.zone && p.day * 1440 + p.minute >= q.day * 1440 + q.minute;
};
const length = (b: Pick<Booking, "start" | "end">) => b.start && b.end ? gap({ at: b.start, node: "" }, { at: b.end, node: "" })?.min : undefined;

/** Uses the current booking's rules only. A proposal cannot loosen them for itself. */
function timeAllowed(old: Booking, next: Booking) {
  const start = sameMoment(old.start, next.start), end = sameMoment(old.end, next.end);
  if (start && end) return true;
  if (old.flexibility === "fixed" || (old.start && !next.start) || (old.end && !next.end)) return false;
  // A window lets the booking slide. It does not let it shrink or grow.
  if (old.window && next.start && next.end) return length(old) === length(next) && notBefore(next.start, old.window.earliest) && notBefore(old.window.latest, next.end);
  if (old.locked) return false;
  // It may move, but it keeps its length.
  if (old.flexibility === "flexible" || old.flexibility === "optional") return length(old) === undefined || length(old) === length(next);
  return old.flexibility === "fixed_start" ? start : old.flexibility === "fixed_end" ? end : false;
}
/** Details may be added, but nothing already known may change or disappear. */
function placeChanged(old?: Place, next?: Place) {
  if (!old) return false;
  if (!next) return true;
  const lost = (a?: string, b?: string) => !!a && a !== b;
  return lost(old.id, next.id) || plain(old.name) !== plain(next.name) || lost(plain(old.city), plain(next.city)) || lost(plain(old.region), plain(next.region)) || lost(old.country && country(old.country), next.country && country(next.country)) ||
    (!!old.coordinates && (old.coordinates.lat !== next.coordinates?.lat || old.coordinates.lng !== next.coordinates?.lng));
}

/** An approval names a place, not a town. The same name can be in two of them. */
const elsewhereNow = (old?: Place, next?: Place) => (["city", "region"] as const).some(k => !!old?.[k] && !!next?.[k] && plain(old[k]) !== plain(next[k])) || (!!old?.country && !!next?.country && country(old.country) !== country(next.country));

/** The same problem, but larger than the customer's current plan already has. */
export const worse = (was: Issue, now: Issue) => (was.class !== "confirmed_conflict" && now.class === "confirmed_conflict") || ["minutes", "count"].some(k => Number(now.facts[k] ?? 0) > Number(was.facts[k] ?? 0)) ||
  ["ends", "arrives"].some(k => later(now.facts[k], was.facts[k])) || ["has", "starts", "leaves"].some(k => later(was.facts[k], now.facts[k]));
type Fact = string | number | undefined;
const later = (a: Fact, b: Fact) => a !== undefined && b !== undefined && a > b;
const travel: Booking["type"][] = ["flight", "train", "transfer", "other"], filler = /^(your|with|from|visit|booking|booked|reservation|ticket|tickets|tour)$/;
/** A new itinerary entry may stand for a booking only when it plainly names the same thing. */
function describes(b: Booking, a: Activity) {
  if (a.kind === "rest" || (a.kind === "transport" && !travel.includes(b.type))) return false;
  const terms = (...t: (string | undefined)[]) => plain(t.join(" ")).split(" ").filter(w => w.length > 3 && !filler.test(w)), named = terms(b.label, b.place?.name);
  return !named.length || terms(a.title, a.place?.name).some(w => named.includes(w));
}
type Linked = { entry?: boolean; inside?: boolean; s?: Moment; e?: Moment; start?: number; end?: number; day?: number | null };
export type ProtectionResult = {
  ok: boolean; issues: Issue[]; protectedIds: string[];
  /** Present when nothing is broken for certain, but the customer must be told or asked: a flexible booking moved, a possible clash, or an approval that says too little. Do not save automatically while it is present. */
  review?: Issue[];
};
/** Everything already known must still be there, unchanged. */
const lostSome = (old: Suitability[] | undefined, next: Suitability[] | undefined) => !!old?.some(o => !next?.some(n => n.need === o.need && n.meets === o.meets && n.evidenceId === o.evidenceId));
/** The same value, whatever order its fields were written in. */
const list = (a?: unknown): string => JSON.stringify(a ?? null, (_, v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => x < y ? -1 : 1)) : v);
/** Every field that changed must be one the customer agreed to, with the value they agreed to. */
const sets = (old: object | undefined, next: object, ...keys: string[]) => ({ set = {} }: NonNullable<Authorization["to"]>) => {
  const was = (old ?? {}) as Record<string, unknown>, now = next as Record<string, unknown>;
  return keys.every(k => list(was[k]) === list(now[k]) || (k in set && list(set[k]) === list(now[k])));
};
/** A confirmation may grow stronger, never weaker. */
const loosened = (old: string, next: string) => confirmed(old) && old !== next && next !== "provider_confirmed";
const dropped = (old: unknown, next: unknown) => old !== undefined && list([old]) !== list([next]);
export function checkProtection(before: TripPlan, after: TripPlan, authorized: Authorization[] = []): ProtectionResult {
  requirePlan(before); requirePlan(after);
  const issues: Issue[] = [], review: Issue[] = [], say = (...a: Parameters<typeof issue>) => { issues.push(issue(...a)); }, tell = (...a: Parameters<typeof issue>) => { review.push(issue(...a)); };
  /* An approval counts only for one known item, one operation and the revision the customer saw. */
  const named = [...before.bookings, ...before.legs, ...before.stays, ...before.activities].map(x => x.id), filled = (s: unknown) => typeof s === "string" && !!s.trim();
  const scoped = authorized.filter(a => {
    const lacks = !filled(a.operationId) ? "an operation" : !filled(a.revision) || !filled(before.trip.revision) ? "a plan revision" : a.revision !== before.trip.revision ? "the current revision" : named.filter(id => id === a.bookingId).length !== 1 ? "one known booking" : "";
    const vague = (a.allow.includes("time") && !a.to?.start && !a.to?.end) || (a.allow.includes("location") && !a.to?.stopId && !a.to?.place) ? "the new time or place"
      : a.allow.includes("payment") && !a.to?.paid && after.bookings.some(b => b.id === a.bookingId && b.status !== "cancelled") ? "the new amount" : a.allow.some(x => x === "details" || x === "protection") && !Object.keys(a.to?.set ?? {}).length ? "the new details" : "";
    if (lacks || vague) tell("AUTHORIZATION_INSUFFICIENT", "potential_conflict", [String(a.bookingId)], `The approval does not match ${lacks || vague}.`, { needsInput: true, facts: { lacks: lacks || vague } });
    return !lacks;
  });
  /** An approval is one change. When the proposal carries out only part of it, none of it counts. */
  const complete = (a: Authorization) => {
    const { allow, to = {} } = a, find = <T extends { id: string; status: string }>(all: T[]) => all.find(x => x.id === a.bookingId && x.status !== "cancelled");
    const booking = find(after.bookings), leg = find(after.legs), stay = find(after.stays), activity = find(after.activities);
    // A removal is carried out when the booking itself is gone, not only something that stands for it.
    if (!booking && !leg && !stay && !activity) return allow.includes("remove");
    if (allow.includes("remove") && allow.every(x => x === "remove" || x === "payment")) return false;
    if (to.set) {
      const about = [booking, leg, stay, activity, ...[...after.activities, ...after.legs, ...after.stays].filter(x => x.bookingId === a.bookingId && x.status !== "cancelled")] as (Record<string, unknown> | undefined)[];
      if (!Object.entries(to.set).every(([k, v]) => about.some(x => x && list(x[k]) === list(v)))) return false;
    }
    if (allow.includes("payment") && to.paid && booking && (booking.paid?.minor ?? 0) !== to.paid.minor) return false;
    if (allow.includes("time") && (to.start || to.end)) {
      const was = [before.bookings, before.legs, before.stays, before.activities].flatMap(all => all.filter(x => x.id === a.bookingId))[0];
      const pair = (p: TripPlan, x: typeof was): [Moment | undefined, Moment | undefined] => "checkIn" in x && "checkOut" in x ? [undefined, undefined] : "from" in x ? [x.depart && zoned(p, x.depart, x.from), x.arrive && zoned(p, x.arrive, x.to)]
        : "kind" in x ? [x.start && zoned(p, x.start, x.stopId), x.end && zoned(p, x.end, x.stopId)] : [at(p, x as Booking, "start"), at(p, x as Booking, "end")];
      if (stay) { if ((to.start && labelOf(to.start) !== stay.checkIn) || (to.end && labelOf(to.end) !== stay.checkOut)) return false; }
      else { const now = booking ?? leg ?? activity!, [p, n] = [pair(before, was), pair(after, now)], nodes = nodesOf(was); if ([to.start, to.end].some((t, i) => t && (!n[i] || !sameMoment(clock(t, p[i], nodes[i]), n[i])))) return false; }
    }
    if (allow.includes("location")) {
      const now = booking ?? activity;
      if (to.stopId && to.stopId !== (leg ? leg.to : (stay ?? now)?.stopId)) return false;
      if (to.place && now && plain(now.place?.name) !== plain(to.place)) return false;
      // Entries that named the booking's old place or stop move with it.
      const old = before.bookings.find(b => b.id === a.bookingId);
      if (old) for (const x of after.activities) { const had = before.activities.find(o => o.id === x.id && o.bookingId === old.id); if (!had || x.bookingId !== old.id || x.status === "cancelled") continue;
        if (to.place && had.place && old.place && plain(had.place.name) === plain(old.place.name) && plain(x.place?.name) !== plain(to.place)) return false;
        if (to.stopId && had.stopId === old.stopId && x.stopId !== to.stopId) return false; }
    }
    return true;
  };
  /** An approved time without a zone is read on the current plan's clock, never the proposal's. */
  const clock = (t: Moment, was: Moment | undefined, node: string) => t.zone || t.offset ? t : was?.zone || was?.offset ? { ...t, zone: was.zone, offset: was.zone ? undefined : was.offset } : zoned(before, t, node);
  /** Where each end of a record is. A journey booking ends somewhere else, so its stop gives no clock. */
  const nodesOf = (x: Booking | TripPlan["legs"][number] | TripPlan["stays"][number] | Activity): [string, string] => "from" in x ? [x.from, x.to] : "type" in x && x.type === "flight" ? ["", ""] : [x.stopId ?? "", x.stopId ?? ""];
  const may = (id: string, what: Authorization["allow"][number], agrees: (to: NonNullable<Authorization["to"]>) => boolean = () => true) => scoped.some(a => a.bookingId === id && a.allow.includes(what) && complete(a) && agrees(a.to ?? {}));
  /** Each end that changes must be the one the customer agreed to. */
  const ends = (p: [Moment | undefined, Moment | undefined], n: [Moment | undefined, Moment | undefined], nodes: [string, string]) => (to: NonNullable<Authorization["to"]>) =>
    [to.start, to.end].every((t, i) => {
      // Both ends the customer named must be there. A half-applied change is a different change.
      if (!t) return sameMoment(p[i], n[i]);
      return !!n[i] && sameMoment(clock(t, p[i], nodes[i]), n[i]);
    });
  const lands = (moved: boolean, stopId: string | undefined, renamed: boolean, place?: Place, loose = false) => (to: NonNullable<Authorization["to"]>) => (!moved || !!to.stopId) && (!renamed || !!to.place) &&
    (!to.stopId || to.stopId === stopId) && (!to.place || (loose && !place) || plain(to.place) === plain(place?.name));
  /** A region counts once the current plan has one, because towns in different states share names. */
  const stop = (p: TripPlan, id?: string) => { const s = p.trip.stops.find(x => x.id === id); return s ? [s.name, country(s.country), before.trip.stops.some(x => x.region && plain(x.name) === plain(s.name)) ? s.region : ""].map(plain).join("|") : ""; };
  /** The record an approval names: the booking when there is one, and otherwise the item itself. */
  const keyOf = (x: { id: string; bookingId?: string }) => x.bookingId && before.bookings.some(b => b.id === x.bookingId) ? x.bookingId : x.id;
  const node = (p: TripPlan, id: string) => stop(p, id) || plain(nodeName(p, id));

  const bookedBy = (bookingId?: string) => before.bookings.some(b => b.id === bookingId && isProtected(b));
  const upgraded = (a: string, b: string) => confirmed(b) && a !== b && (!confirmed(a) || b === "provider_confirmed");
  for (const old of before.bookings) {
    const held = isProtected(old), paid = old.paid?.minor ? old.paid : undefined;
    const name = old.label ?? "Your reservation", next = after.bookings.find(b => b.id === old.id);
    const pays = (to: NonNullable<Authorization["to"]>) => !next || next.status === "cancelled" || (!!to.paid && to.paid.minor === (next.paid?.minor ?? 0) && (!next.paid || to.paid.currency === next.paid.currency));
    if (paid && !may(old.id, "payment", pays) && (next?.paid?.currency !== paid.currency || !(next.paid.minor >= paid.minor)))
      say("BOOKING_PAYMENT_LOST", "confirmed_conflict", [old.id], `The proposal loses the amount you paid for ${name}.`);
    if (next && !may(old.id, "payment", pays) && next.paid && !(next.paid.minor <= (paid?.minor ?? 0))) say("BOOKING_UNVERIFIED", "confirmed_conflict", [old.id], `The proposal records a payment for ${name} that you have not confirmed.`);
    if (next && !may(old.id, "protection", sets(old, next, "status", "locked")) && (upgraded(old.status, next.status) || (next.locked && !old.locked))) say("BOOKING_UNVERIFIED", "confirmed_conflict", [old.id], `The proposal marks ${name} as booked, but you have not confirmed it.`);
    // Money already paid makes dropping an unconfirmed booking the customer's decision too.
    if (!next || next.status === "cancelled") {
      if (old.status !== "cancelled" && (held || paid) && (old.flexibility !== "optional" || old.locked) && !may(old.id, "remove")) say("BOOKING_REMOVED", "confirmed_conflict", [old.id], `The proposal drops ${name}.`);
      else if (old.status !== "cancelled" && held && !may(old.id, "remove")) tell("BOOKING_REMOVED", "potential_conflict", [old.id], `The proposal drops ${name}, which you marked optional.`, { needsInput: true });
      continue;
    }
    if (!held) continue;
    const was = { ...old, start: at(before, old, "start"), end: at(before, old, "end"),
      ...(old.window ? { window: { earliest: zoned(before, old.window.earliest, old.stopId ?? ""), latest: zoned(before, old.window.latest, old.stopId ?? "") } } : {}) };
    const now = { ...next, start: at(after, next, "start"), end: at(after, next, "end") }, moved = !sameMoment(was.start, now.start) || !sameMoment(was.end, now.end);
    const agreed = moved && may(old.id, "time", ends([was.start, was.end], [now.start, now.end], nodesOf(old)));
    if (moved && !agreed && timeAllowed(was, now)) tell("BOOKING_TIME_CHANGED", "potential_conflict", [old.id], `The proposal moves ${name}, which you said can move.`, { needsInput: true, facts: { from: old.start?.local ?? "none", to: next.start?.local ?? "none" } });
    // With no leg, nothing ties a flight to the days around it, so a clash its new day makes may not show.
    const day = (m?: Moment) => m?.local.slice(0, 10);
    if (agreed && ["flight", "train"].includes(old.type) && !after.legs.some(l => l.bookingId === old.id && l.status !== "cancelled") && (day(was.start) !== day(now.start) || day(was.end) !== day(now.end)))
      tell("BOOKING_TIME_CHANGED", "potential_conflict", [old.id], `${name[0].toUpperCase()}${name.slice(1)} moves to another day. Check the plans around it.`, { needsInput: true, facts: { from: old.start?.local ?? "none", to: next.start?.local ?? "none" } });
    if (!timeAllowed(was, now) && !agreed)
      say("BOOKING_TIME_CHANGED", "confirmed_conflict", [old.id], `The proposal moves ${name}.`, { facts: { from: old.start?.local ?? "none", to: next.start?.local ?? "none" } });
    const away = !!old.stopId && stop(before, old.stopId) !== stop(after, next.stopId), renamed = placeChanged(old.place, next.place);
    if ((!old.stopId && next.stopId) || (!old.place && next.place) || (old.place && next.place && (["city", "region", "country"] as const).some(k => !old.place![k] && next.place![k])) || (old.place && !old.place.coordinates && next.place?.coordinates) ||
      (!old.stopId && !next.stopId && !!old.place?.city && before.trip.stops.some(s => isStop(before, old.place!.city, s)) && !after.trip.stops.some(s => isStop(after, old.place!.city, s)))) tell("BOOKING_LOCATION_CHANGED", "potential_conflict", [old.id], `The proposal says where ${name} is, but you have not confirmed that.`, { needsInput: true });
    // The approval names a place. Where that place is on the map, or a second visit to the same town, still needs a yes.
    if ((renamed && old.place?.coordinates && next.place?.coordinates && (old.place.coordinates.lat !== next.place.coordinates.lat || old.place.coordinates.lng !== next.place.coordinates.lng)) || (!away && !!old.stopId && old.stopId !== next.stopId && !old.start))
      tell("BOOKING_LOCATION_CHANGED", "potential_conflict", [old.id], `The proposal says where ${name} is, but you have not confirmed that.`, { needsInput: true });
    if (renamed && elsewhereNow(old.place, next.place)) tell("BOOKING_LOCATION_CHANGED", "potential_conflict", [old.id], `The proposal puts ${name} in another town.`, { needsInput: true });
    if ((away || renamed) && !may(old.id, "location", lands(away, next.stopId, renamed, next.place)))
      say("BOOKING_LOCATION_CHANGED", "confirmed_conflict", [old.id], `The proposal changes where ${name} is.`);
    const weaker = (old.locked && !next.locked) || loosened(old.status, next.status) || old.type !== next.type || old.flexibility !== next.flexibility || old.attendance !== next.attendance ||
      !sameMoment(old.window?.earliest, next.window?.earliest) || !sameMoment(old.window?.latest, next.window?.latest);
    if (weaker && !may(old.id, "protection", sets(old, next, "locked", "status", "type", "flexibility", "attendance", "window"))) say("BOOKING_PROTECTION_REMOVED", "confirmed_conflict", [old.id], `The proposal changes the protection on ${name}.`);
    if (((old.label && old.label !== next.label) || old.changeTerms !== next.changeTerms || old.quantity !== next.quantity || list(old.who) !== list(next.who) || (old.evidenceId && old.evidenceId !== next.evidenceId) || lostSome(old.suitability, next.suitability)) && !may(old.id, "details", sets(old, next, "label", "changeTerms", "quantity", "who", "evidenceId", "suitability"))) say("BOOKING_DETAILS_CHANGED", "confirmed_conflict", [old.id], `The proposal rewrites the details of ${name}.`);
    // The booking record can stay intact while its itinerary entry moves, changes or disappears.
    for (const entry of before.activities.filter(a => a.bookingId === old.id && a.status !== "cancelled")) entryKept(entry, old.id, name, moved);
    // Whatever stands for the booking keeps its place in time next to it. A mismatch the current plan already has is not the proposal's fault.
    const earlier = linked(before, old), several = earlier.length > 1, wall = (a?: Moment, b?: Moment) => { const [x, y] = [a, b].map(m => m && parse(m)); return x && y ? (y.day - x.day) * 1440 + y.minute - x.minute : undefined; };
    const parts = earlier.filter(x => x.s || x.e), early = Math.min(...parts.map(x => x.start ?? Infinity)), late = Math.max(...parts.map(x => x.end ?? -Infinity)), [headMoves, tailMoves] = [!sameMoment(was.start, now.start), !sameMoment(was.end, now.end)], whole = headMoves && tailMoves && wall(was.start, now.start) === wall(was.end, now.end);
    /** A return ticket or a course has several parts. The first follows the booking's start, the last follows its end, and the rest stay where they are unless everything moves together.
        An entry in a hotel stay or package of more than a day follows only an end it shares. A dinner does not get longer because the hotel night did. */
    const follows = (o: Linked, x: Linked) => {
      const head = o.start === x.start, tail = o.end === x.end, lone = parts.length === 1, span = wall(was.start, was.end), within = !!o.entry && span !== undefined && span > 1440;
      if (!moved || (!o.s && !o.e)) return head && tail && o.day === x.day;
      if (!o.s !== !x.s || !o.e !== !x.e) return false;
      const stays = [sameMoment(o.s, x.s), sameMoment(o.e, x.e)], byHead = [head, wall(was.start, now.start) === wall(o.e, x.e)], byTail = [wall(was.end, now.end) === wall(o.s, x.s), tail];
      const first = o.start !== undefined && (o.start === 0 || (!lone && !within && o.start === early)), final = o.end !== undefined && (o.end === 0 || (!lone && !within && o.end === late));
      if (first && final) return head && tail;
      if (within && (wall(x.s, x.e) ?? 0) > Math.max(1440, wall(o.s, o.e) ?? 0)) return false;
      if (whole) return [0, 1].every(i => byHead[i] || byTail[i]) && (!first || head) && (!final || tail);
      if (stays[0] && stays[1] && o.start !== 0 && o.end !== 0) return !!x.inside || !o.inside;
      if (first) return head && (stays[1] || (headMoves && byHead[1]));
      if (final) return tail && (stays[0] || (tailMoves && byTail[0]) || (!within && lone && head));
      return !within && lone && (head || stays[0]) && (tail || stays[1]);
    };
    for (const x of linked(after, next)) { const had = earlier.find(o => o.id === x.id);
      if ((had ? !(x.start === 0 && x.end === 0 && (!moved || (!several && !had.start && !had.end))) && !follows(had, x) : !x.fits || !x.inside || (!!x.place && !!old.place && placeChanged(old.place, { ...old.place, name: x.place }))))
        say("BOOKING_LINK_MOVED", "confirmed_conflict", [x.id, old.id], `${x.name} no longer matches its booking.`); }
  }
  /* Something the customer cancelled stays cancelled unless they say otherwise. */
  for (const [was, now] of [[before.bookings, after.bookings], [before.legs, after.legs], [before.stays, after.stays], [before.activities, after.activities]] as { id: string; status: string }[][][])
    for (const x of now) if (x.status !== "cancelled" && was.some(o => o.id === x.id && o.status === "cancelled")) tell("BOOKING_UNVERIFIED", "potential_conflict", [x.id], "The proposal brings back something you cancelled.", { needsInput: true });
  /* Nothing may keep standing for a booking the proposal drops. */
  const gone = (id?: string) => before.bookings.some(b => b.id === id && b.status !== "cancelled") && !after.bookings.some(b => b.id === id && b.status !== "cancelled");
  for (const x of [...after.activities, ...after.legs, ...after.stays]) if (x.status !== "cancelled") for (const id of new Set([x.bookingId, [...before.activities, ...before.legs, ...before.stays].find(o => o.id === x.id && o.status !== "cancelled")?.bookingId])) if (gone(id)) say("BOOKING_LINK_MOVED", "confirmed_conflict", [x.id, id!], "The proposal keeps an item whose booking it drops.");
  /** Minutes between a booking and each item that stands for it. */
  function linked(p: TripPlan, b: Booking) {
    const from = at(p, b, "start"), to = at(p, b, "end"), apart = (x?: Moment, y?: Moment) => x && y && gap({ at: x, node: "" }, { at: y, node: "" })?.min;
    const day = (on?: string) => from && on ? daysBetween(labelOf(from), on) : undefined;
    const row = (id: string, name: string, s?: Moment, e?: Moment, on?: string, place?: string) => {
      const start = apart(from, s), end = apart(to, e), into = apart(s, to);
      return { id, name, place, s, e, start, end, day: s || e ? undefined : day(on), fits: true, inside: (start === 0 && end === 0) || (start ?? 0) >= 0 && (end ?? 0) <= 0 && (into ?? 0) >= 0 && (s || e || !on ? true : day(on) === undefined || (day(on)! >= 0 && (!to || (daysBetween(on, labelOf(to)) ?? 0) >= 0))) };
    };
    return [...p.activities.filter(a => a.bookingId === b.id && a.status !== "cancelled").map(a => { const s = span(a.start, a.end, a.durationMinutes) ?? a; return row(a.id, a.title, s.start && zoned(p, s.start, a.stopId), s.end && zoned(p, s.end, a.stopId), a.on, a.place?.precision === "venue" ? a.place.name : undefined); }).map(r => ({ ...r, entry: true, fits: describes(b, p.activities.find(a => a.id === r.id)!) })),
      ...p.legs.filter(l => l.bookingId === b.id && l.status !== "cancelled").map(l => row(l.id, "Your " + (l.mode === "unknown" ? "transport" : l.mode), l.depart && zoned(p, l.depart, l.from), l.arrive && zoned(p, l.arrive, l.to))).map(r => ({ ...r, fits: travel.includes(b.type) })),
      ...p.stays.filter(s => s.bookingId === b.id && s.status !== "cancelled").map(s => { const r = row(s.id, "Your stay", undefined, undefined, s.checkIn), end = to ? daysBetween(labelOf(to), s.checkOut) ?? undefined : undefined; return { ...r, end, fits: ["stay", "other"].includes(b.type), inside: !r.day && !end }; })];
  }
  /** The booking moved, which is judged above. When it gives only one of its times, the item must also keep its length. */
  function kept(id: string | undefined, was?: number | null, now?: number | null) { const a = before.bookings.find(b => b.id === id); return (!!a?.start && !!a.end) || was === now; }
  const shifted = (id?: string) => { const a = before.bookings.find(b => b.id === id), b = after.bookings.find(x => x.id === id); return !!a && !!b && isProtected(a) && !(sameMoment(at(before, a, "start"), at(after, b, "start")) && sameMoment(at(before, a, "end"), at(after, b, "end"))); };
  /** `moved` means the booking itself changed time, which is judged above. Its entry must then follow it. */
  function entryKept(old: Activity, key: string, name: string, moved: boolean) {
    const next = after.activities.find(a => a.id === old.id);
    if (!next || next.status === "cancelled") { if (!may(key, "remove")) say("BOOKING_REMOVED", "confirmed_conflict", [key], `The proposal drops ${name} from the itinerary.`); return; }
    const t = (p: TripPlan, a: Activity, m?: Moment) => m && zoned(p, m, a.stopId);
    const still = sameMoment(t(before, old, old.start), t(after, next, next.start)) && sameMoment(t(before, old, old.end), t(after, next, next.end)) && old.durationMinutes === next.durationMinutes && old.on === next.on;
    const size = (p: TripPlan, a: Activity) => { const s = span(a.start, a.end, a.durationMinutes); return s ? gap({ at: zoned(p, s.start, a.stopId), node: "" }, { at: zoned(p, s.end, a.stopId), node: "" })?.min : undefined; };
    if (moved ? (!!old.start && !next.start) || !kept(old.bookingId, size(before, old), size(after, next)) : !still && !may(key, "time", ends([t(before, old, old.start), t(before, old, old.end)], [t(after, next, next.start), t(after, next, next.end)], [old.stopId, old.stopId]))) say("BOOKING_LINK_MOVED", "confirmed_conflict", [old.id, key], `The proposal changes the time of ${old.title}.`);
    const away = stop(before, old.stopId) !== stop(after, next.stopId), renamed = placeChanged(old.place, next.place);
    const known = before.bookings.find(b => b.id === old.bookingId)?.place;
    // A town or a point on the map that the entry gains has to be the one on its booking.
    const gains = !!(old.place ?? known) && !!next.place && ((["city", "region", "country"] as const).some(k => !old.place?.[k] && !!next.place![k] && plain(known?.[k]) !== plain(next.place![k])) || (!old.place?.coordinates && !!next.place.coordinates && list(known?.coordinates) !== list(next.place.coordinates)));
    if (gains || (renamed && elsewhereNow(old.place, next.place)) || (!old.place && next.place && !(bookedBy(old.bookingId) && plain(before.bookings.find(b => b.id === old.bookingId)?.place?.name) === plain(next.place.name)))) tell("BOOKING_LOCATION_CHANGED", "potential_conflict", [old.id], `The proposal says where ${old.title} is, but you have not confirmed that.`, { needsInput: true });
    if ((away || renamed) && !may(key, "location", lands(away, next.stopId, renamed, next.place, true))) say("BOOKING_LOCATION_CHANGED", "confirmed_conflict", [old.id], `The proposal changes where ${old.title} is.`);
    if ((old.title !== next.title || old.kind !== next.kind || list(old.who) !== list(next.who) || lostSome(old.suitability, next.suitability)) && !may(key, "details", sets(old, next, "title", "kind", "who", "suitability"))) say("BOOKING_DETAILS_CHANGED", "confirmed_conflict", [old.id], `The proposal rewrites ${old.title}.`);
    if ((loosened(old.status, next.status) || old.bookingId !== next.bookingId) && !may(key, "protection", sets(old, next, "status", "bookingId"))) say("BOOKING_PROTECTION_REMOVED", "confirmed_conflict", [old.id], `The proposal changes the protection on ${old.title}.`);
  }
  /* Confirmed transport, stays and activities are commitments too, with or without a separate booking record. */
  const heldBy = (x: { status: string; bookingId?: string }) => x.status !== "cancelled" && (confirmed(x.status) || bookedBy(x.bookingId));
  for (const old of before.activities) if (confirmed(old.status) && !bookedBy(old.bookingId)) entryKept(old, keyOf(old), old.title, false);
  const long = (p: TripPlan, l: TripPlan["legs"][number]) => l.depart && l.arrive ? gap({ at: zoned(p, l.depart, l.from), node: "" }, { at: zoned(p, l.arrive, l.to), node: "" })?.min : undefined;
  for (const old of before.legs) {
    if (!heldBy(old)) continue;
    const next = after.legs.find(l => l.id === old.id), key = keyOf(old), name = `your ${old.mode === "unknown" ? "transport" : old.mode}`;
    if (!next || next.status === "cancelled") { if (!may(key, "remove") && !(bookedBy(old.bookingId) && gone(old.bookingId))) say("BOOKING_REMOVED", "confirmed_conflict", [old.id], `The proposal drops ${name}.`); continue; }
    const t = (p: TripPlan, m: Moment | undefined, n: string) => m && zoned(p, m, n);
    if (!(shifted(old.bookingId) && kept(old.bookingId, long(before, old), long(after, next))) && !(sameMoment(t(before, old.depart, old.from), t(after, next.depart, next.from)) && sameMoment(t(before, old.arrive, old.to), t(after, next.arrive, next.to))) && !may(key, "time", ends([t(before, old.depart, old.from), t(before, old.arrive, old.to)], [t(after, next.depart, next.from), t(after, next.arrive, next.to)], [old.from, old.to]))) say("BOOKING_TIME_CHANGED", "confirmed_conflict", [old.id], `The proposal moves ${name}.`);
    if ((node(before, old.from) !== node(after, next.from) || node(before, old.to) !== node(after, next.to) || old.mode !== next.mode) && !may(key, "location", to => old.mode === next.mode && node(before, old.from) === node(after, next.from) && !!to.stopId && to.stopId === next.to)) say("BOOKING_LOCATION_CHANGED", "confirmed_conflict", [old.id], `The proposal changes the route of ${name}.`);
    // A length matters most when one end is missing, and the supplied minutes decide whether other plans fit.
    if (([old.durationMinutes, old.before, old.checkIn, old.after, old.connection] as unknown[]).some((v, i) => dropped(v, [next.durationMinutes, next.before, next.checkIn, next.after, next.connection][i])) && !may(key, "details", sets(old, next, "durationMinutes", "before", "checkIn", "after", "connection"))) say("BOOKING_DETAILS_CHANGED", "confirmed_conflict", [old.id], `The proposal changes the length or the time needed around ${name}.`);
    if ((lostSome(old.suitability, next.suitability) || (old.evidenceId && old.evidenceId !== next.evidenceId)) && !may(key, "details", sets(old, next, "suitability", "evidenceId"))) say("BOOKING_DETAILS_CHANGED", "confirmed_conflict", [old.id], `The proposal rewrites the details of ${name}.`);
    if ((loosened(old.status, next.status) || old.bookingId !== next.bookingId) && !may(key, "protection", sets(old, next, "status", "bookingId"))) say("BOOKING_PROTECTION_REMOVED", "confirmed_conflict", [old.id], `The proposal changes the protection on ${name}.`);
  }
  for (const old of before.stays) {
    if (!heldBy(old)) continue;
    const next = after.stays.find(s => s.id === old.id), key = keyOf(old);
    if (!next || next.status === "cancelled") { if (!may(key, "remove") && !(bookedBy(old.bookingId) && gone(old.bookingId))) say("BOOKING_REMOVED", "confirmed_conflict", [old.id], "The proposal drops your stay."); continue; }
    const day = (m: Moment | undefined, on: string) => !!m && labelOf(m) === on;
    if (old.rooms !== next.rooms && !may(key, "details", sets(old, next, "rooms"))) say("BOOKING_TIME_CHANGED", "confirmed_conflict", [old.id], "The proposal changes the dates or rooms of your stay.");
    if ((!(shifted(old.bookingId) && kept(old.bookingId, daysBetween(old.checkIn, old.checkOut), daysBetween(next.checkIn, next.checkOut))) && (old.checkIn !== next.checkIn || old.checkOut !== next.checkOut)) && !may(key, "time", to => (to.start ? day(to.start, next.checkIn) : old.checkIn === next.checkIn) && (to.end ? day(to.end, next.checkOut) : old.checkOut === next.checkOut))) say("BOOKING_TIME_CHANGED", "confirmed_conflict", [old.id], "The proposal changes the dates or rooms of your stay.");
    if ((old.changeTerms !== next.changeTerms || (dropped(old.nights, next.nights) && old.checkIn === next.checkIn && old.checkOut === next.checkOut) || old.checkInFrom !== next.checkInFrom || old.checkOutBy !== next.checkOutBy || old.maxGuestsPerRoom !== next.maxGuestsPerRoom || (old.evidenceId && old.evidenceId !== next.evidenceId) || (old.occupancyEvidenceId && old.occupancyEvidenceId !== next.occupancyEvidenceId) || lostSome(old.suitability, next.suitability)) && !may(key, "details", sets(old, next, "changeTerms", "nights", "checkInFrom", "checkOutBy", "maxGuestsPerRoom", "evidenceId", "occupancyEvidenceId", "suitability"))) say("BOOKING_DETAILS_CHANGED", "confirmed_conflict", [old.id], "The proposal rewrites the details of your stay.");
    if (stop(before, old.stopId) !== stop(after, next.stopId) && !may(key, "location", lands(true, next.stopId, false))) say("BOOKING_LOCATION_CHANGED", "confirmed_conflict", [old.id], "The proposal moves your stay to another place.");
    if ((loosened(old.status, next.status) || old.bookingId !== next.bookingId) && !may(key, "protection", sets(old, next, "status", "bookingId"))) say("BOOKING_PROTECTION_REMOVED", "confirmed_conflict", [old.id], "The proposal changes the protection on your stay.");
  }
  /* A proposal cannot confirm anything for the customer, on a new record or an old one. */
  type Item = { id: string; status: string; bookingId?: string };
  for (const [was, now, what] of [[before.legs, after.legs, "transport"], [before.stays, after.stays, "a stay"], [before.activities, after.activities, "an activity"]] as [Item[], Item[], string][]) {
    for (const x of now) { const old = was.find(o => o.id === x.id); if (upgraded(old?.status ?? "none", x.status) && !(what === "an activity" && bookedBy(x.bookingId)) && !may(old?.bookingId ?? x.id, "protection", sets(old, x, "status")))
      say("BOOKING_UNVERIFIED", "confirmed_conflict", [x.id], `The proposal shows ${what} as booked, but you have not confirmed it.`); }
  }
  for (const b of after.bookings) if (!before.bookings.some(o => o.id === b.id) && (isProtected(b) || b.paid?.minor))
    say("BOOKING_UNVERIFIED", "confirmed_conflict", [b.id], `The proposal adds ${b.label ?? "a reservation"} as booked, but you have not confirmed it.`);
  for (const all of [after.bookings, after.legs, after.stays, after.activities]) {
    const ids = all.map(x => x.id);
    for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) < i))) say("BOOKING_DUPLICATE", "confirmed_conflict", [id], "The proposal lists the same item more than once.");
  }
  /* A new item that borrows another record's id could hide behind it. */
  const groups = (p: TripPlan) => [p.bookings, p.legs, p.stays, p.activities].map(all => new Set(all.map(x => x.id))), had = groups(before), has = groups(after);
  for (const id of new Set(has.flatMap(s => [...s]))) if (has.filter(s => s.has(id)).length > 1 && has.some((s, i) => s.has(id) && !had[i].has(id))) say("BOOKING_DUPLICATE", "confirmed_conflict", [id], "The proposal gives a new item the id of another one.");

  /* Bookings were made for one trip and one group. A proposal may not change either under them. */
  const fixed = [...before.bookings.filter(isProtected), ...before.legs.filter(heldBy), ...before.stays.filter(heldBy), ...before.activities.filter(a => confirmed(a.status))].map(x => x.id);
  const group = ({ party: p }: TripPlan) => list([p.adults, p.children, p.infants, p.rooms ?? null, [...p.childAges], !!p.split, (p.members ?? []).map(m => [m.id, m.kind, m.age ?? null])]);
  if (before.trip.id !== after.trip.id) say("CANDIDATE_TRIP_MISMATCH", "confirmed_conflict", [], "The proposal is for a different trip.");
  if (fixed.length && group(before) !== group(after)) say("BOOKING_DETAILS_CHANGED", "confirmed_conflict", fixed, "The proposal changes who is traveling, so your bookings may no longer fit.");
  // The full Nepal check needs the saved trip and runs in assessTrip. This stops a plan with no Nepal route from gaining one.
  const known = placeTexts(before), added = placeTexts(after).filter(x => x && !known.includes(x) && hasNepalEvidence(x)), label = (s?: TripPlan["trip"]["stops"][number]) => s ? [s.name, s.region, s.country, ...(s.aliases ?? []).map(a => a.name), ...clocks(s.zone)] : [];
  const inNepal = (p: TripPlan) => p.trip.stops.filter(s => hasNepalEvidence(...label(s))), same = (all: TripPlan["trip"]["stops"], s: TripPlan["trip"]["stops"][number]) => all.some(x => plain(x.name) === plain(s.name));
  if (!hasNepalEvidence(...known) && hasNepalEvidence(...placeTexts(after))) say("NEPAL_REVIEW", "confirmed_conflict", [], "The proposal may add a Nepal route. It needs the Nepal planner's review.");
  else if (added.length || inNepal(after).some(s => !same(inNepal(before), s))) tell("NEPAL_REVIEW", "potential_conflict", [], "The proposal adds Nepal places. They need the Nepal planner's review.", { needsInput: true });
  // A Nepal stop that leaves the route may only have changed its name.
  if (inNepal(before).some(s => !after.trip.stops.some(x => x.id === s.id) && !same(inNepal(after), s))) tell("NEPAL_REVIEW", "potential_conflict", [], "The proposal takes a Nepal stop off the route. Check that this is a new destination and not a new label.", { needsInput: true });
  // Nor may it relabel a Nepal stop, which would switch the review off.
  if (before.trip.stops.some(s => { const next = after.trip.stops.find(x => x.id === s.id); return next && hasNepalEvidence(...label(s)) && !hasNepalEvidence(...label(next)); })) say("NEPAL_REVIEW", "confirmed_conflict", [], "The proposal relabels a stop in Nepal.");

  /* Clashes with a protected item that the current plan did not have, or that got worse. The current plan's own
     time allowances and evidence apply, so a proposal cannot pass by dropping them. */
  const own = <T extends { id: string }>(mine: T[], theirs: T[]) => [...mine, ...theirs.filter(x => !mine.some(m => m.id === x.id))];
  const judged: TripPlan = { ...after, party: before.party,
    trip: { ...after.trip, originZone: before.trip.originZone, stops: after.trip.stops.map(s => { const o = before.trip.stops.find(x => x.id === s.id); return o ? { ...s, zone: o.zone, aliases: o.aliases } : s; }) }, evidence: own(before.evidence, after.evidence), transferAllowance: before.transferAllowance ?? after.transferAllowance,
    transfers: before.transfers,
    legs: after.legs.map(l => { const o = before.legs.find(x => x.id === l.id); return o ? { ...l, before: o.before ?? l.before, checkIn: o.checkIn ?? l.checkIn, after: o.after ?? l.after, connection: o.connection ?? l.connection } : l; }) };
  const checks = (p: TripPlan) => tidy([...checkSchedule(p), ...checkContinuity(p), ...checkGeography(p)]);
  const already = new Map(checks(before).map(i => [i.id, i]));
  const booked = new Set([...after.bookings.filter(isProtected), ...after.legs.filter(l => confirmed(l.status) || bookedBy(l.bookingId)), ...after.stays.filter(s => confirmed(s.status) || bookedBy(s.bookingId)),
    ...after.activities.filter(a => confirmed(a.status) || after.bookings.some(b => b.id === a.bookingId && isProtected(b)))].map(x => x.id));
  // A clash the plan already had can turn into another one under the same name when something in it moves.
  const spot = (x: object) => JSON.stringify(["start", "end", "depart", "arrive", "on", "arriveOn", "leaveOn", "checkIn", "checkOut", "stopId", "from", "to", "who"].map(k => (x as Record<string, unknown>)[k] ?? null)), parts = (p: TripPlan) => [...p.bookings, ...p.legs, ...p.stays, ...p.activities, ...p.trip.stops];
  const past = new Map(parts(before).map(x => [x.id, spot(x)])), remade = new Set(parts(after).filter(x => past.get(x.id) !== spot(x)).map(x => x.id));
  for (const i of checks(judged)) { const old = already.get(i.id); if ((!old || worse(old, i)) && i.class === "confirmed_conflict" && i.affected.some(id => booked.has(id))) issues.push(i);
    // A clash that only may happen is not feasible either. The customer decides.
    else if (i.affected.some(id => booked.has(id)) && (old ? /conflict$/.test(i.class) && i.affected.some(id => remade.has(id)) : i.class === "potential_conflict" || unsettled.includes(i.code))) review.push(i); }
  const found = tidy(issues), open = tidy(review);
  return { ok: !found.some(i => i.class === "confirmed_conflict"), issues: found, ...(open.length ? { review: open } : {}),
    protectedIds: [...before.bookings.filter(isProtected), ...before.legs.filter(heldBy), ...before.stays.filter(heldBy), ...before.activities.filter(a => confirmed(a.status) && !bookedBy(a.bookingId))].map(x => x.id).sort() };
}
const unsettled: Issue["code"][] = ["BOOKING_SPAN_UNKNOWN", "GROUP_ASSIGNMENT_UNKNOWN", "GROUP_SPLIT_UNSUPPORTED", "TIME_AMBIGUOUS", "TIMEZONE_UNKNOWN", "BOOKING_LOCATION_UNKNOWN"];
/** A flight has two time zones and one stop, so only the zones it states are used. */
const at = (p: TripPlan, b: Booking, end: "start" | "end") => b[end] && (b.type === "flight" ? b[end] : zoned(p, b[end], b.stopId ?? ""));
