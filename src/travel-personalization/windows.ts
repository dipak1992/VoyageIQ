// Times of day the customer asked to keep: rest, meals, the earliest start and the latest finish.
import type { Moment, TripPlan } from "@/travel-intelligence";
import type { CheckState, PersonalCode } from "./contracts";
import { clockText, DAY, dayOf, dayText, labelOf, lasting, moved, sameClock, wall } from "./clock";
import { gapsOf } from "./gaps";
import { share, type Crowd, type Who } from "./people";
import type { Facts, Pref, Refused } from "./read";
import type { Ask, Report } from "./report";
import { isVia, NEAR, over, townOf, zoneOf, type Item, type Point, type Ride } from "./timeline";

export type Context = { plan: TripPlan; crowd: Crowd; items: Item[]; rides: Ride[]; dated: boolean; first: number; last: number; prefs: Pref[]; refused: Refused[]; facts: Facts; now: string; report: Report; states: States };

/* ── How far each request was checked ── */
const ranks: CheckState[] = ["not_applicable", "met", "met_if", "unresolved", "possible", "broken"];
export class States {
  private of = new Map<string, Map<number, CheckState>>();
  /** `day` is any whole number that separates parts of the check. The worst state of a part counts. */
  set(pref: string, day: number, state: CheckState) { const m = this.of.get(pref) ?? new Map<number, CheckState>(), old = m.get(day); if (!old || ranks.indexOf(state) > ranks.indexOf(old)) m.set(day, state); this.of.set(pref, m); }
  /** The first day on which `next` leaves a request less certain than this does, if any. Nothing to check counts as kept. */
  weakened(next: States, prefs: string[]) { const rank = (s?: CheckState) => Math.max(1, ranks.indexOf(s ?? "met")); return prefs.some(id => [...(next.of.get(id) ?? [])].some(([d, s]) => rank(s) > rank(this.of.get(id)?.get(d)))); }
  /** Certainly kept on that day, with no assumption. */
  kept(pref: string, day: number) { return ["met", "not_applicable", undefined].includes(this.of.get(pref)?.get(day)); }
  read(pref: string) { const /* Nothing on those days, so there was nothing to break. */ all = [...(this.of.get(pref)?.values() ?? [])], used = all.filter(s => s !== "not_applicable"); return { state: used.reduce<CheckState>((a, s) => ranks.indexOf(s) > ranks.indexOf(a) ? s : a, "not_applicable"), days: { checked: used.filter(s => s === "met" || s === "met_if" || s === "broken").length, of: used.length } }; }
}

/* ── Questions about one missing fact ── */
const on = (c: Context, day: number | null) => day === null ? "" : ` on ${dayText(labelOf(day, c.dated))}`;
const place = (c: Context, node: string) => { const t = townOf(c.plan, node); return t && t !== "home" ? ` in ${t}` : ""; };
const hour = (lead: string, m: Moment | null) => { const w = m && wall(m); return w ? `${lead} ${clockText(w.minute)}` : ""; };
export const named = (c: Context, i: Item) => `The ${i.noun}${place(c, i.node)}`;
export const asks = {
  time: (c: Context, i: Item): Ask => {
    const s = i.slots[0], day = on(c, i.day), known = s?.start.wall.minute;
    return { id: "TIME:" + i.id, reason: "The times decide whether your request is kept.", prompt: i.slots.length > 1 ? `Is the time you gave for the ${i.noun}${day} the local time${place(c, i.node)}?`
      : s && i.lacks === "end" ? `When does the ${i.noun}${place(c, i.node)} that starts at ${clockText(known!)}${day} end?` : s && i.lacks === "start" ? `When does the ${i.noun}${place(c, i.node)} that ends at ${clockText(known!)}${day} start?`
      : `When does the ${i.noun}${place(c, i.node)}${day} start and end, in local time?` };
  },
  span: (c: Context, i: Item): Ask => ({ id: "SPAN:" + (i.ids[1] ?? i.id), prompt: `Does the ${i.noun}${place(c, i.node)}${on(c, i.day)} take up the whole time, or only its start and end?`, reason: "If only its ends matter, the time between them is free." }),
  pauses: (c: Context, i: Item): Ask => ({ id: "PAUSES:" + i.id, prompt: `Does the ${i.noun}${place(c, i.node)}${on(c, i.day)} leave free time each day, and time to sleep?`, reason: "It runs for more than a day." }),
  gone: (c: Context, i: Item): Ask => ({ id: "BOOKING:" + i.id, prompt: `Is the ${i.noun}${place(c, i.node)}${on(c, i.day)} still going ahead?`, reason: "It belongs to a booking that is cancelled or not in the plan." }),
  who: (c: Context, i: { id: string; noun: string; day?: number | null }): Ask => ({ id: "WHO:" + i.id, prompt: `Who takes part in the ${i.noun}${on(c, i.day ?? null)}?`, reason: "Your group is not always together, so this can't be assumed." }),
  ride: (c: Context, r: Ride): Ask => ({ id: "TRAVEL:" + r.id, prompt: `How long do you need before and after the ${r.noun} from ${townOf(c.plan, r.from) || "there"} to ${townOf(c.plan, r.to) || "there"}?`, reason: "The way to and from it can use time you wanted to keep." }),
  rideTime: (c: Context, r: Ride): Ask => ({ id: "TIME:" + r.id, prompt: `When does the ${r.noun} from ${townOf(c.plan, r.from) || "there"} to ${townOf(c.plan, r.to) || "there"} leave and arrive, in local time?`, reason: "The times decide whether your request is kept." }),
  between: (c: Context, a: { id: string; noun: string; end: Moment | null }, b: { id: string; noun: string; start: Moment | null }, day: number): Ask => ({ id: `TRAVEL:${a.id}+${b.id}`, prompt: `How long does it take to get from the ${a.noun}${hour(" that ends at", a.end)} to the ${a.noun === b.noun ? "one" : b.noun}${hour(" that starts at", b.start)}${on(c, day)}?`, reason: "Travel time comes out of the free time between them." }),
};
const doubtAsk = (c: Context, i: Item) => i.doubt === "gone" ? asks.gone(c, i) : i.doubt === "span" || i.lacks === "span" ? asks.span(c, i) : i.whole ? asks.pauses(c, i) : asks.time(c, i);

/* ── Time in use ── */
type Grade = "sure" | "soft" | "unknown" | "if";
/** Minutes on the clock of `zone`. `alt` numbers the different readings of one time. `ref` is a time on the same clock whose real moment may be known. */
type Block = { ref?: Point; from: number; to: number; grade: Grade; code: PersonalCode; alt: number; zone?: string; point?: "start" | "end"; aboard?: boolean; /** The traveler is somewhere with another clock. */ away?: boolean; ask?: Ask };
type Source = { id: string; item?: Item; ride?: Ride; who: Who; alts: number; blocks: Block[] };

/** The clock of its town. Without a town, the one its own time names. */
const clockOf = (c: Context, i: Item) => zoneOf(c.plan, i.node) ?? i.slots[0]?.start.at.zone;
function itemBlocks(c: Context, i: Item): Block[] {
  const zone = clockOf(c, i), out: Block[] = [], time = asks.time(c, i);
  const add = (alt: number, from: number, to: number, grade: Grade, more: Partial<Block> = {}) => { if (to > from) out.push({ alt, from, to, grade, code: "TIME_UNKNOWN", ask: time, ...(zone ? { zone } : {}), ...more }); };
  const start = (alt: number, at: number) => add(alt, at, at + 1, "sure", { point: "start" }), end = (alt: number, at: number) => add(alt, at - 1, at, "sure", { point: "end" });
  i.slots.forEach((s, alt) => {
    const a = s.start.wall.at, b = s.end?.wall.at, from = out.length;
    if (i.lacks === "end" || b === undefined) { start(alt, a); add(alt, a + 1, a + NEAR, "unknown"); add(alt, a + NEAR, (s.start.wall.day + 1) * DAY, "if"); }
    else if (i.lacks === "start") { end(alt, b); add(alt, b - NEAR, b - 1, "unknown"); add(alt, s.start.wall.day * DAY, b - NEAR, "if"); }
    else if (i.ends) { start(alt, a); end(alt, b); }
    else if (i.lacks === "span") { start(alt, a); add(alt, a + 1, b - 1, "unknown", { code: "ATTENDANCE_UNKNOWN", ask: asks.span(c, i) }); end(alt, b); }
    // The clock went back in between. Both ends are in use, and nobody can say which of the minutes between them.
    else if (b <= a) { start(alt, a); end(alt, b); add(alt, b, a, "soft"); }
    // Somebody who takes part for days still eats and sleeps. Only the first and the last day are certainly full.
    else if (i.whole) { const first = (s.start.wall.day + 1) * DAY, last = s.end!.wall.day * DAY; add(alt, a, first, "sure"); add(alt, first, last, "soft", { ask: asks.pauses(c, i) }); add(alt, last, b, "sure"); }
    else add(alt, a, b, "sure");
    for (const x of out.slice(from)) x.ref = s.start;
  });
  if (!i.slots.length) { const from = i.day === null ? c.first : i.day, to = i.day === null ? c.last : i.day; add(0, from * DAY, (to + 1) * DAY, i.loose ? "if" : "unknown"); }
  return out;
}
/** A journey uses the clock of the place it leaves on that day, and the clock of the place it reaches on the day it arrives. */
function rideBlocks(c: Context, r: Ride): Block[] {
  const out: Block[] = [], ask = asks.ride(c, r), time = asks.rideTime(c, r); let here = r.dep ?? undefined;
  const add = (zone: string | undefined, from: number, to: number, grade: Grade, more: Partial<Block> = {}) => { if (to > from) out.push({ alt: 0, ref: here, from, to, grade, code: "TRAVEL_TIME_UNKNOWN", ask, ...(zone ? { zone } : {}), ...more }); };
  if (r.dep) {
    const zone = zoneOf(c.plan, r.from), a = r.dep.wall.at, midnight = (r.dep.wall.day + 1) * DAY, firm = a - r.lead.hard, soft = a - r.lead.soft;
    add(zone, firm, a, "sure"); add(zone, soft, firm, "soft");
    if (!r.lead.known) { add(zone, firm - NEAR, soft, "unknown"); add(zone, r.dep.wall.day * DAY, firm - NEAR, "if"); }
    if (r.arrThere && r.arrThere.at > a) add(zone, a, Math.min(r.arrThere.at, midnight), "sure", { aboard: true });
    else if (!r.arrThere) { add(zone, a, a + 1, "sure", { aboard: true }); add(zone, a + 1, a + NEAR, "unknown", { ask: time, aboard: true }); add(zone, a, midnight + DAY, "if"); }
  }
  // A day spent wholly on the way has no time ashore on any clock.
  if (r.dep && r.arr) add(undefined, (r.dep.wall.day + 1) * DAY, r.arr.wall.day * DAY, "sure", { aboard: true });
  if (r.arr) {
    here = r.arr; const zone = zoneOf(c.plan, r.to), b = r.arr.wall.at, morning = r.arr.wall.day * DAY, firm = b + r.tail.hard, soft = b + r.tail.soft;
    add(zone, b, firm, "sure"); add(zone, firm, soft, "soft");
    if (!r.tail.known) { add(zone, soft, firm + NEAR, "unknown"); add(zone, firm + NEAR, morning + DAY, "if"); }
    if (r.depThere && r.depThere.at < b) add(zone, Math.max(r.depThere.at, morning), b, "sure", { aboard: true });
    else if (!r.depThere) { add(zone, b - 1, b, "sure", { aboard: true }); add(zone, b - NEAR, b - 1, "unknown", { ask: time, aboard: true }); /* The way to an unknown departure is somewhere in here too, even if the time on board counts. */ add(zone, morning - DAY, b, "if"); }
  }
  return r.doubt ? out.map(b => b.grade === "sure" ? { ...b, grade: "soft", ask: time } : b) : out;
}
export function sources(c: Context): Source[] {
  return [...c.items.map(i => ({ id: i.id, item: i, who: i.who, alts: Math.max(1, i.slots.length), blocks: itemBlocks(c, i) })), ...c.rides.map(r => ({ id: r.id, ride: r, who: r.who, alts: 1, blocks: rideBlocks(c, r) }))];
}
const ids = (s: Source) => s.ride ? { legs: [s.ride.id], items: s.ride.ids.slice(1) } : { items: s.item!.ids };
const overlap = (b: { from: number; to: number }, from: number, to: number) => Math.min(b.to, to) - Math.max(b.from, from);
const zoned = (c: Context, p: Pref, b: Block) => !p.zone || !b.zone || sameClock(p.zone, b.zone, c.dated ? Math.floor(b.from / DAY) : null);
/** The days on which a request limited to one clock can apply: the group is in such a place, or a plan or journey of that day is. */
export function onClock(c: Context, p: Pref): Pref {
  const zone = p.zone;
  if (!zone) return p;
  const days = new Set<number>(), like = (z: string | undefined, d: number) => !z || sameClock(zone, z, c.dated ? d : null), add = (from: number, to: number, z?: string) => { for (let d = from; d <= to; d++) if (like(z, d)) days.add(d); };
  for (const s of c.plan.trip.stops) { const a = dayOf(s.arriveOn), b = dayOf(s.leaveOn); if (a && b) add(a.day, Math.min(b.day, a.day + 400), s.zone); }
  for (const i of c.items) if (i.day !== null) add(i.day, i.slots[0]?.end?.wall.day ?? i.day, clockOf(c, i));
  for (const r of c.rides) for (const [x, node] of [[r.dep, r.from], [r.arr, r.to]] as const) { const z = zoneOf(c.plan, node); if (x && z) add(x.wall.day, x.wall.day, z); }
  return { ...p, on: d => p.on(d) && days.has(d) };
}

/** Every day a journey touches. */
export const daysOf = (r: Ride) => { const a = r.dep?.wall.day ?? r.arr?.wall.day, b = r.arr?.wall.day ?? a; return a === undefined || b === undefined ? [] : b < a ? [a, b] : Array.from({ length: Math.min(60, b - a + 1) }, (_, n) => a + n); };

/* ── Rest ── */
/** The journey is one of several with connections, and the hour is free on the clock of the town they start from or lead to. */
function freeAtAnEnd(c: Context, r: Ride, hits: Block[], w0: number, w1: number, d: number) {
  if (!isVia(r.from) && !isVia(r.to)) return false;
  const chain = [r], follows = (x: Ride, y: Ride) => x.to === y.from && isVia(x.to) && (!x.arr || !y.dep || (y.dep.wall.at >= x.arr.wall.at && y.dep.wall.at - x.arr.wall.at <= DAY));
  for (const x of chain) for (const y of c.rides) if (!chain.includes(y) && (follows(x, y) || follows(y, x))) chain.push(y);
  const other = (node: string) => { const z = zoneOf(c.plan, node); return !!z && hits.some(b => !b.zone || !sameClock(b.zone, z, c.dated ? d : null)); };
  return chain.some(x => (!isVia(x.from) && !!x.dep && w1 <= x.dep.wall.at - x.lead.soft && other(x.from)) || (!isVia(x.to) && !!x.arr && w0 >= x.arr.wall.at + x.tail.soft && other(x.to)));
}
const restNames = { nap: "a nap", rest: "rest time", break: "a break" };
export function restWindow(c: Context, all: Source[], p: Pref & { kind: "rest_window" }) {
  const { start, end, as = "break", onBoard } = p.value, long = end > start ? end - start : end + DAY - start, span = `from ${clockText(start)} to ${clockText(end)}`;
  for (let d = c.first; d <= c.last; d++) if (p.on(d)) c.states.set(p.id, d, "met");
  for (const s of all) {
    if (s.item?.kind === "rest") continue;
    const sure = share(p.who, s.who.yes), maybe = share(p.who, s.who.maybe), blocks = s.blocks.filter(b => zoned(c, p, b) && !(b.aboard && onBoard));
    if ((!sure.length && !maybe.length) || !blocks.length) continue;
    const from = Math.floor(Math.min(...blocks.map(b => b.from)) / DAY) - 1, to = Math.floor(Math.max(...blocks.map(b => b.to)) / DAY);
    for (let d = from; d <= to; d++) {
      if (!p.on(d)) continue;
      const w0 = d * DAY + start, w1 = w0 + long, hits = blocks.filter(b => overlap(b, w0, w1) > 0);
      if (!hits.length) continue;
      const hard = hits.filter(b => b.grade === "sure" && !(b.aboard && onBoard === undefined)), read = new Set(hard.map(b => b.alt)), ride = s.ride, two = ride && zoneOf(c.plan, ride.from), three = ride && zoneOf(c.plan, ride.to);
      // The same hour of the same day can be free on the other clock, before leaving or after landing.
      const again = !p.zone && !!ride && !!two && !!three && !sameClock(two, three, c.dated ? d : null) && ((!!ride.dep && w1 <= ride.dep.wall.at - ride.lead.soft) || (!!ride.arr && w0 >= ride.arr.wall.at + ride.tail.soft));
      const joined = !again && !p.zone && !!ride && freeAtAnEnd(c, ride, hard, w0, w1, d);
      // A night in the middle of a booking of several days is not certainly a night without rest.
      const firm = read.size === s.alts && !s.item?.doubt && !again && !joined && !(s.item?.whole && end <= start);
      const soft = hits.filter(b => b.grade === "soft" || b.grade === "sure"), open = hits.find(b => b.grade === "unknown");
      if (!sure.length && (soft.length || open)) { unknownWho(c, p, s, maybe, d); continue; }
      if (soft.length) {
        const mins = [...new Set(soft.map(b => b.alt))].map(a => soft.filter(b => b.alt === a && !b.point).reduce((n, b) => n + overlap(b, w0, w1), 0)), exact = !soft.some(b => b.point), aboard = !firm && soft.every(b => b.aboard);
        const day = labelOf(d, c.dated), item = s.item, slot = item?.slots[0], what = as === "nap" ? "nap" : as === "rest" ? "rest" : "break";
        const text = item ? `You asked for ${restNames[as]} ${span}. ${named(c, item)} ${item.slots.length > 1 ? `has a time written for another clock, so it may fall in that time on ${dayText(day)}` : when(slot!, w0, w1, c.dated, item)}.` : `You asked for ${restNames[as]} ${span}. The ${s.ride!.noun} from ${townOf(c.plan, s.ride!.from) || "there"} to ${townOf(c.plan, s.ride!.to) || "there"} uses that time on ${dayText(day)}.`;
        const ask: Ask[] = firm ? [{ id: `REST_TIME:${p.id}+${day}`, prompt: `Could the ${what} on ${dayText(day)} be at another time?`, reason: "Something in the plan already uses that time." }]
          : (again || joined) && onBoard === false ? [{ id: `REST_CLOCK:${p.id}+${day}`, prompt: `You change clocks on ${dayText(day)}. Is it enough if the ${what} is free on one of them?`, reason: "A journey uses that hour on one local time, and not on the other." }] : aboard ? [{ id: "ON_BOARD:" + p.id, prompt: `Can the ${what} be taken on board while you travel?`, reason: "Part of a journey falls in the time you asked to keep." }] : item ? [doubtAsk(c, item)] : [soft.find(b => b.ask)!.ask!];
        c.report.add({ key: `REST_WINDOW_BROKEN:${p.id}+${s.id}${item ? "+" + day : ""}`, code: "REST_WINDOW_BROKEN", certainty: firm ? "certain" : "possible", pref: p, ...ids(s), members: sure, days: [d], text, impact: firm ? `The ${what} can't be kept as asked.` : `The ${what} may not be kept as asked.`, asks: ask,
          ...(exact ? { minutes: { min: Math.min(...mins), max: Math.max(...mins) } } : {}), times: slot ? edges(slot) : rideTimes(s.ride!), facts: s.item?.ids ?? s.ride!.ids, same: ["REST_OVERLAP"] });
        c.states.set(p.id, d, firm ? "broken" : "possible");
      } else if (open) missing(c, p, s, open, sure, d, `You asked for ${restNames[as]} ${span}.`);
      else c.states.set(p.id, d, "met_if");
    }
  }
}
const edges = (s: { start: { at: Moment }; end: { at: Moment } | null }) => [{ what: "start", at: s.start.at }, ...(s.end ? [{ what: "end", at: s.end.at }] : [])];
const rideTimes = (r: Ride) => [...(r.dep ? [{ what: "departure", at: r.dep.at }] : []), ...(r.arr ? [{ what: "arrival", at: r.arr.at }] : [])];
function when(s: Item["slots"][number], w0: number, w1: number, dated: boolean, i: Item) {
  const a = s.start.wall, b = s.end?.wall, day = (n: number) => dayText(labelOf(n, dated));
  if (i.lacks === "start") return `ends at ${clockText(b!.minute)} on ${day(b!.day)}`;
  if (!b || a.at >= w0 && a.at < w1) return `starts at ${clockText(a.minute)} on ${day(a.day)}`;
  if (b.at > w0 && b.at <= w1) return `ends at ${clockText(b.minute)} on ${day(b.day)}`;
  return `runs from ${clockText(a.minute)}${a.day === b.day ? "" : ` on ${day(a.day)}`} to ${clockText(b.minute)} on ${day(b.day)}`;
}
/** One issue for each request and each kind of missing fact. It names everything, and asks about one thing at a time. */
export function missing(c: Context, p: Pref, s: Source, b: { code: PersonalCode; ask?: Ask }, members: string[], d: number, lead: string) {
  const texts: Partial<Record<PersonalCode, string>> = { TIME_UNKNOWN: "A plan has no clear start or end time, so this can't be checked yet.", TRAVEL_TIME_UNKNOWN: "A travel time is not known, so this can't be checked yet.", ATTENDANCE_UNKNOWN: "Nobody said how much of the time a long booking takes, so this can't be checked yet." };
  c.report.add({ key: `${b.code}:${p.id}`, code: b.code, certainty: "unknown", pref: p, ...ids(s), members, days: [d], text: `${lead} ${texts[b.code]}`, impact: "Your request is neither kept nor broken until this is known.", asks: b.ask ? [b.ask] : [] });
  c.states.set(p.id, d, "unresolved");
}
export function unknownWho(c: Context, p: Pref, s: Source, members: string[], d: number, part = d) {
  const thing = s.item ?? { id: s.ride!.id, noun: s.ride!.noun };
  c.report.add({ key: `PARTICIPANTS_UNKNOWN:${p.id}`, code: "PARTICIPANTS_UNKNOWN", certainty: "unknown", pref: p, ...ids(s), members, days: [d], text: "Your group is not always together, and nobody said who takes part in every plan. This request can't be checked for everyone yet.", impact: "Nothing is assumed about who is there.", asks: [asks.who(c, thing)] });
  c.states.set(p.id, part, "unresolved");
}

/* ── Meals ── */
type Seen = { s: Source; b: Block };
const goes = (r: Ride, m: string) => r.who.yes.includes(m) || r.who.maybe.includes(m);
/** The journeys that can decide where a traveler is on one day. Two clocks can lie a day apart, so two days on either side count. */
const nearRides = (c: Context, m: string, d: number) => c.rides.filter(r => { const days = [r.dep, r.arr].flatMap(x => x ? [x.wall.day] : []); return goes(r, m) && days.length > 0 && d >= Math.min(...days) - 2 && d <= Math.max(...days) + 2; });
/** At a connection only the journey's own times say which clock it is. */
const zoneBy = (c: Context, node: string, x: Point | null) => zoneOf(c.plan, node) ?? x?.at.zone;
/** Every clock a traveler may live by on that day. A clock too many does no harm, because time spent elsewhere is never free on it. */
function clocksOf(c: Context, m: string, d: number, mine: Seen[]): string[] {
  const out: string[] = [], add = (zone?: string) => { if (zone && !out.some(x => sameClock(x, zone, c.dated ? d : null))) out.push(zone); };
  for (const r of nearRides(c, m, d)) { add(zoneBy(c, r.from, r.dep)); add(zoneBy(c, r.to, r.arr)); }
  for (const x of mine) if (overlap(x.b, d * DAY, (d + 1) * DAY) > 0) add(x.b.zone);
  return out;
}
/** One traveler's time, written on one clock: the plans, the journeys, and the time spent where another clock is on the wall. `whole` is false when something could not be placed on it. */
function onto(c: Context, m: string, zone: string, mine: Seen[], d: number, onBoard: boolean | undefined): { list: Seen[]; whole: boolean } {
  let whole = true;
  const same = (z?: string) => !!z && sameClock(z, zone, c.dated ? d : null), shift = (ref?: Point) => { const t = ref && moved(ref.at, zone), w = t && wall(t); return w ? w.at - ref.wall.at : null; };
  const at = (x: Point | null, node: string) => { const by = x && (same(zoneBy(c, node, x)) ? 0 : shift(x)); return x && by !== null ? x.wall.at + by : null; };
  const trips = nearRides(c, m, d).map(r => ({ r, a: at(r.dep, r.from), b: at(r.arr, r.to) })).filter(t => { if (t.a === null && t.b === null) whole = false; return t.a !== null || t.b !== null; }).sort((x, y) => (x.a ?? x.b)! - (y.a ?? y.b)!), flown = new Set(trips.filter(t => t.a !== null && t.b !== null).map(t => t.r.id));
  // The time on board is laid out below in one piece, from departure to arrival.
  const list = mine.flatMap(x => { if (x.b.aboard && flown.has(x.s.id)) return []; if (same(x.b.zone)) return [x]; const by = shift(x.b.ref); if (by === null) { whole = false; return []; } return [{ s: x.s, b: { ...x.b, from: x.b.from + by, to: x.b.to + by } }]; });
  const put = (r: Ride, from: number, to: number, grade: Grade, more: Partial<Block> = {}) => { if (to > from) list.push({ s: { id: r.id, ride: r, who: r.who, alts: 1, blocks: [] }, b: { alt: 0, from, to, grade: r.doubt && grade === "sure" ? "soft" : grade, code: "TIME_UNKNOWN", ask: asks.rideTime(c, r), ...more } }); };
  // Part of the time may be spent on board when only one end is known.
  const FAR = 1e9, half: Grade = onBoard === false ? "sure" : "unknown";
  trips.forEach(({ r, a, b }, n) => {
    const next = trips[n + 1], from = zoneBy(c, r.from, r.dep), to = zoneBy(c, r.to, r.arr), until = next ? (next.a ?? next.b)! : FAR, since = (b ?? a)!, here = same(from) || same(to);
    if (!n && !same(from)) put(r, -FAR, (a ?? b)!, !from ? "unknown" : a === null ? half : "sure", { away: true });
    if (a !== null && b !== null && (onBoard !== true || !here)) put(r, a, b, "sure", here ? { aboard: true } : { away: true });
    // Meals on board count, but only for somebody who is on it.
    else if (a !== null && b !== null && !r.who.yes.includes(m)) put(r, a, b, "if");
    // Without a journey in between, nobody knows when the traveler changes to the place the next journey leaves from.
    if (!same(to)) put(r, since, until, !to || (next && same(zoneBy(c, next.r.from, next.r.dep))) ? "unknown" : b === null || (next && next.a === null) ? half : "sure", { away: true, ...(b !== null && next && next.a === null ? { ask: asks.rideTime(c, next.r) } : {}) });
    // Somebody who may have come another way is taken to be here once this journey has arrived. That is an assumption, not a question.
    else if (!same(from) && (b === null || !r.who.yes.includes(m))) put(r, since, until, b === null ? "unknown" : "if");
  });
  return { list, whole };
}
export function mealWindow(c: Context, all: Source[], p: Pref & { kind: "meal_window" }) {
  const { start, end, meal, minutes, onBoard } = p.value, need = minutes ?? 1, name = meal ?? "a meal", days = new Set<number>();
  for (let d = c.first; d <= c.last; d++) days.add(d);
  for (const r of c.rides) for (const n of daysOf(r)) days.add(n);
  type Result = { state: "met" | "met_if" | "broken" | "possible" | "unresolved"; free: number; cause?: { s: Source; b: Block; who?: boolean } };
  for (const d of [...days].sort((a, b) => a - b)) {
    if (!p.on(d)) continue;
    const w0 = d * DAY + start, w1 = d * DAY + end, near = all.flatMap(s => s.item?.kind === "rest" ? [] : s.blocks.filter(b => zoned(c, p, b) && !(b.aboard && onBoard) && overlap(b, w0 - 2 * DAY, w1 + 2 * DAY) > 0).map(b => ({ s, b })));
    const cache = new Map<string, Result>(), broken: { m: string; r: Result }[] = [];
    for (const m of p.who) {
      const gap = gapsOf(c, m).find(g => g.clocks && d >= g.from - 2 && d <= g.to + 2), all_ = near.filter(x => x.s.who.yes.includes(m) || x.s.who.maybe.includes(m)), trips = nearRides(c, m, d), found = trips.length || all_.some(x => x.b.zone !== all_[0].b.zone) ? clocksOf(c, m, d, all_) : [], clocks = p.zone ? found.filter(z => sameClock(z, p.zone!, c.dated ? d : null)) : found, mine = clocks.length ? all_ : all_.filter(x => overlap(x.b, w0, w1) > 0), key = mine.map(x => x.s.id + (x.s.who.yes.includes(m) ? "" : "?")).join("|") + (clocks.length ? "|" + trips.map(r => r.id + (r.who.yes.includes(m) ? "" : "?")).join() : "") + (gap ? "|" + gap.ask.id : "");
      let r = cache.get(key);
      if (!r) {
        // A named, unambiguous commitment spanning the window places this member
        // there even when the preceding flight has no passenger manifest.
        const present = !p.zone && !gap && mine.find(x => x.s.item?.node && !x.s.item.doubt &&
          x.s.who.yes.includes(m) && x.b.grade === "sure" && x.b.zone && x.s.alts === 1 &&
          x.b.from <= w0 && x.b.to >= w1 && trips.every(t => !!t.arr && t.arr.wall.day < d && t.to === x.s.item?.node));
        const isMeal = (s: Source) => s.item?.kind === "meal";
        const grade = (x: typeof mine[number]): Grade => !x.s.who.yes.includes(m) ? x.b.grade === "if" ? "if" : "unknown" : x.b.grade === "sure" && (x.s.alts > 1 || x.s.item?.doubt || (x.b.aboard && onBoard === undefined)) ? "soft" : x.b.grade;
        const free = (blocks: Block[]) => { let best = 0, at = w0; for (const b of [...blocks].sort((a, b) => a.from - b.from)) { best = Math.max(best, Math.min(b.from, w1) - at); at = Math.max(at, b.to); } return Math.max(best, w1 - at); };
        const views = (present && present.b.zone ? [present.b.zone] : clocks.length ? clocks : [null]).map((clock): Result => {
          const seen = clock ? onto(c, m, clock, mine, d, onBoard) : { list: mine, whole: true }, here = seen.list.filter(x => overlap(x.b, w0, w1) > 0), busy = here.filter(x => !isMeal(x.s)), good = seen.whole ? "met" as const : "met_if" as const;
          // It starts in the window, or as much of it as was asked for falls inside.
          const eaten = (b: Block) => (b.point !== "end" && b.from >= w0 && b.from < w1) || (b.point === "end" ? b.to - w0 >= need : overlap(b, w0, w1) >= Math.min(need, b.to - b.from));
          // A lunch in one town is not a dinner in another, whatever the clock there says.
          const place = (b: Block) => b.zone ?? b.ref?.at.zone, own = (b: Block) => { const z = place(b); return !clock || !z || sameClock(z, clock, c.dated ? d : null); }, eats = here.filter(x => isMeal(x.s) && own(x.b) && grade(x) === "sure" && eaten(x.b));
          if (eats.length) return { state: clocks.length > 1 && !eats.some(x => place(x.b)) ? "met_if" : good, free: 0 };
          const upTo = (...g: Grade[]) => free(busy.filter(x => g.includes(grade(x))).map(x => x.b)), most = upTo("sure");
          if (most < need) {
            // A meal for one clock says nothing about hours spent on another.
            if (p.zone && (busy.some(x => x.b.away) || trips.some(r => !r.dep || !r.arr))) return { state: "met_if", free: most };
            // A meal with no clear time may still fall in the window, unless something certain fills those minutes.
            const later = here.find(x => isMeal(x.s) && grade(x) !== "sure" && (x.b.grade === "sure" && !x.b.point || free([...busy.filter(y => grade(y) === "sure").map(y => y.b), { ...x.b, from: w0, to: x.b.from }, { ...x.b, from: x.b.to, to: w1 }]) > 0));
            return later ? { state: "unresolved", free: most, cause: { s: later.s, b: { ...later.b, ask: later.s.item!.doubt || later.s.item!.lacks === "span" ? doubtAsk(c, later.s.item!) : later.b.ask }, ...(later.s.who.yes.includes(m) ? {} : { who: true }) } } : { state: "broken", free: most };
          }
          if (upTo("sure", "soft", "unknown") >= need) return { state: upTo("sure", "soft", "unknown", "if") >= need ? good : "met_if", free: most };
          const cause = busy.find(x => grade(x) === "soft") ?? busy.find(x => grade(x) === "unknown")!, who = !cause.s.who.yes.includes(m);
          return { state: grade(cause) === "soft" ? "possible" : "unresolved", free: most, cause: { s: cause.s, b: cause.b, ...(who ? { who } : {}) } };
        });
        // On a day with two clocks one free meal time is enough. If there is none, the clock that leaves the most time says how much is missing.
        const best = ["met", "met_if", "unresolved", "possible", "broken"]; r = views.sort((a, b) => best.indexOf(a.state) - best.indexOf(b.state) || b.free - a.free)[0];
        // Near a change of town without times, a plan or a journey on one clock proves nothing about the other.
        const blames = near[0]?.s ?? (trips[0] && { id: trips[0].id, ride: trips[0], who: trips[0].who, alts: 1, blocks: [] });
        if (gap && blames && (r.state === "broken" || r.state === "possible")) r = { state: "unresolved", free: r.free, cause: { s: gap.ride ? { id: gap.ride.id, ride: gap.ride, who: gap.ride.who, alts: 1, blocks: [] } : blames, b: { alt: 0, from: w0, to: w1, grade: "unknown", code: "TRAVEL_TIME_UNKNOWN", ask: gap.ask } } };
        cache.set(key, r);
      }
      c.states.set(p.id, d, r.state);
      if (r.state !== "met" && r.state !== "met_if") broken.push({ m, r });
    }
    const asked = `You asked for ${minutes ? `${lasting(minutes)} for ${name}` : `time for ${name}`} between ${clockText(start)} and ${clockText(end)}.`, day = labelOf(d, c.dated);
    const sure = broken.filter(x => x.r.state === "broken"), soft = broken.filter(x => x.r.state === "possible");
    for (const group of [sure, soft]) if (group.length) {
      const members = group.map(x => x.m), busy = near.filter(x => x.b.grade !== "if" && overlap(x.b, w0, w1) > 0 && members.some(m => x.s.who.yes.includes(m))).map(x => x.s), away = nearRides(c, members[0], d).filter(r => r.who.yes.includes(members[0])), /* Nothing at that hour in the plan itself: the traveler is still, or already, somewhere else. */ used: Source[] = busy.length ? busy : away.map(r => ({ id: r.id, ride: r, who: r.who, alts: 1, blocks: [] })), most = Math.min(...group.map(x => x.r.free)), cause = group[0].r.cause, certain = group === sure;
      c.report.add({ key: `MEAL_WINDOW_FULL:${p.id}+${day}`, code: "MEAL_WINDOW_FULL", certainty: certain ? "certain" : "possible", pref: p, items: used.flatMap(s => ids(s).items), legs: used.flatMap(s => ids(s).legs ?? []), members, days: [d],
        text: `${asked} Your plans on ${dayText(day)} ${certain ? most > 0 ? `leave ${lasting(most)}` : "leave no free time" : "may not leave enough time"}.`, impact: `${certain ? "There is" : "There may be"} not enough time for ${name}.`,
        asks: [certain ? { id: `MEAL_TIME:${p.id}+${day}`, prompt: `Could ${name === "a meal" ? "the meal" : name} on ${dayText(day)} be at another time?`, reason: "Other plans already use that time." } : cause!.b.aboard && cause!.b.grade === "sure" ? { id: "ON_BOARD:" + p.id, prompt: `Can ${name} be on board while you travel?`, reason: "Part of a journey falls in that time." } : cause!.s.item ? doubtAsk(c, cause!.s.item) : cause!.b.ask!],
        ...(certain ? { minutes: { min: need - Math.max(...group.map(x => x.r.free)), max: need - most } } : {}), same: ["MEAL_WINDOW_BUSY"] });
    }
    for (const { m, r } of broken) if (r.state === "unresolved") if (r.cause!.who) unknownWho(c, p, r.cause!.s, [m], d); else missing(c, p, r.cause!.s, r.cause!.b, [m], d, asked);
  }
}

/* ── Earliest start and latest finish ── */
export function dayHours(c: Context, all: Source[], p: Pref & { kind: "earliest_start" | "latest_finish" }) {
  const limit = p.value.minute, early = p.kind === "earliest_start", code: PersonalCode = early ? "STARTS_TOO_EARLY" : "FINISHES_TOO_LATE", asked = early ? `You asked to start no earlier than ${clockText(limit)}.` : `You asked to finish by ${limit === DAY ? "midnight" : clockText(limit)}.`;
  for (let d = c.first; d <= c.last; d++) if (p.on(d)) c.states.set(p.id, d, "met");
  type Hit = { s: Source; by: number; at: number; members: string[]; grade: "sure" | "soft"; ask: Ask; /** It does not stop for the night. */ through?: true };
  const days = new Map<number, Hit[]>(), put = (d: number, h: Hit) => { days.set(d, [...(days.get(d) ?? []), h]); };
  const morning = (id: string, noun: string, d: number): Ask => ({ id: `EARLY_START:${id}`, prompt: `Is the ${noun} on ${dayText(labelOf(d, c.dated))} an early start, and not the end of the evening before?`, reason: "It starts after midnight, before the hour you asked to finish by." });
  for (const s of all) {
    if (s.item?.kind === "rest") continue;
    const sure = share(p.who, s.who.yes), maybe = share(p.who, s.who.maybe);
    if (!sure.length && !maybe.length) continue;
    /** `at` counts from midnight of the day the plan belongs to. */
    const look = (d: number, readings: { firm: number; soft: number; far?: number }[], zone: string | undefined, ask: Ask, gapCode: PersonalCode, open?: "near" | "far", certain = true) => {
      if (!p.on(d) || (p.zone && zone && !sameClock(p.zone, zone, c.dated ? d : null))) return;
      const past = (at: number) => early ? limit - at : at - limit, firm = readings.map(r => past(r.firm)), soft = readings.map(r => past(r.soft)), beyond = readings.some(r => r.far !== undefined && past(r.far) > 0);
      if (soft.some(n => n > 0) && !sure.length) { unknownWho(c, p, s, maybe, d); return; }
      if (firm.every(n => n > 0) && certain && !s.item?.doubt && !s.ride?.doubt) put(d, { s, by: Math.min(...firm), at: readings[0].firm, members: sure, grade: "sure", ask });
      else if (soft.some(n => n > 0)) put(d, { s, by: Math.max(...soft), at: readings[0].soft, members: sure, grade: "soft", ask });
      else if (beyond) { if (sure.length) missing(c, p, s, { code: gapCode, ask }, sure, d, asked); else unknownWho(c, p, s, maybe, d); }
      else if (open === "far") c.states.set(p.id, d, "met_if");
    };
    const through = (n: number, h: Hit) => { if (!p.on(n)) return; if (sure.length) put(n, h); else unknownWho(c, p, s, maybe, n); }, perhaps = (n: number) => { if (p.on(n)) c.states.set(p.id, n, "met_if"); };
    if (s.item) {
      const i = s.item, ask = i.doubt || i.lacks === "span" ? doubtAsk(c, i) : asks.time(c, i), zone = zoneOf(c.plan, i.node), d = i.slots[0]?.start.wall.day;
      if (d === undefined) { const from = i.day ?? c.first, to = i.day ?? c.last; for (let n = from; n <= to; n++) if (p.on(n)) if (i.loose) c.states.set(p.id, n, "met_if"); else if (sure.length) missing(c, p, s, { code: "TIME_UNKNOWN", ask }, sure, n, asked); else unknownWho(c, p, s, maybe, n); continue; }
      const starts = i.slots.map(x => x.start.wall.at - d * DAY), ends = i.slots.map(x => (x.end ?? x.start).wall.at - d * DAY);
      if (early && i.whole) for (let n = d + 1; n <= i.slots[0].end!.wall.day; n++) if (limit > 0) through(n, { s, by: limit, at: 0, members: sure, grade: "soft", ask: asks.pauses(c, i), through: true });
      if (early) look(d, starts.map(n => i.lacks === "start" ? { firm: Math.min(n - 1, DAY), soft: n - 1, far: n - NEAR } : { firm: n, soft: n }), zone, ask, "TIME_UNKNOWN", i.lacks === "start" ? "far" : undefined);
      // A booking of several days ends on another day, and is judged there.
      else if (i.whole) {
        // It goes on day and night. Only its own start and end are certain hours.
        const slot = i.slots[0], last = slot.end!.wall.day;
        for (let n = d; n < last; n++) if (slot.end!.wall.at - n * DAY > limit) through(n, { s, by: slot.end!.wall.at - n * DAY - limit, at: n === d ? slot.start.wall.minute : 0, members: sure, grade: "soft", ask: asks.pauses(c, i), through: true });
        look(last, [{ firm: slot.end!.wall.minute, soft: slot.end!.wall.minute }], zone, ask, "TIME_UNKNOWN");
      } else { const last = Math.max(...i.slots.map(x => (x.end ?? x.start).wall.day)), base = (i.ends || i.lacks === "span") && last > d ? last : d; look(base, ends.map(n => { const at = n - (base - d) * DAY; return i.lacks === "end" ? { firm: at, soft: at, far: at + NEAR } : { firm: at, soft: at }; }), zone, ask, "TIME_UNKNOWN", i.lacks === "end" ? "far" : undefined); }
      // A plan that goes on past 4 AM is part of the next day as well.
      if (!i.whole && over(i)) { const e = i.slots[0].end!.wall; if (early) { if (limit > 0) through(e.day, { s, by: limit, at: 0, members: sure, grade: "soft", ask: asks.pauses(c, i), through: true }); } else look(e.day, [{ firm: e.minute, soft: e.minute }], zone, ask, "TIME_UNKNOWN"); }
      // An hour after midnight may belong to the evening before, which would then not end in time.
      if (!early && limit <= DAY && !i.lacks && !i.whole && starts.some(n => n < 240)) {
        look(d - 1, ends.map(n => ({ firm: DAY + n, soft: DAY + n })), zone, morning(i.id, i.noun, d), "TIME_UNKNOWN", undefined, false);
      }
      // With a limit after midnight, a plan that starts before that hour belongs to the evening before. One that goes on past 4 AM may just as well be an early start.
      if (!early && limit > DAY && !i.lacks && !i.whole && !i.ends && starts.every(n => n < limit - DAY)) { const dawn = ends.some(n => n > 240); look(d - 1, ends.map(n => ({ firm: n + DAY, soft: n + DAY })), zone, dawn && !i.doubt ? morning(i.id, i.noun, d) : ask, "TIME_UNKNOWN", undefined, !dawn); }
    } else {
      const r = s.ride!, ask = r.doubt ? asks.rideTime(c, r) : asks.ride(c, r), a = r.dep?.wall, b = r.arr?.wall;
      if (early) { if (a) look(a.day, [{ firm: a.minute - r.lead.hard, soft: a.minute - r.lead.soft, ...(r.lead.known ? {} : { far: a.minute - r.lead.hard - NEAR }) }], zoneOf(c.plan, r.from), ask, "TRAVEL_TIME_UNKNOWN", r.lead.known ? undefined : "far"); else if (b) { look(b.day, [{ firm: b.minute, soft: b.minute, far: b.minute - NEAR }], zoneOf(c.plan, r.to), asks.rideTime(c, r), "TIME_UNKNOWN", "far", false); perhaps(b.day - 1); } }
      else {
        if (a && limit <= DAY && a.minute - r.lead.soft < 240) {
          if (a.minute < r.lead.hard) look(a.day - 1, [{firm: DAY + a.minute, soft: DAY + a.minute}], zoneOf(c.plan, r.from), ask, "TRAVEL_TIME_UNKNOWN");
          else perhaps(a.day - 1);
        }
        // One end of the journey is not known, so it may take up these hours.
        if (a && !b) { look(a.day, [{ firm: a.minute, soft: a.minute, far: a.minute + NEAR }], zoneOf(c.plan, r.from), asks.rideTime(c, r), "TIME_UNKNOWN", "far", false); perhaps(a.day + 1); }
        if (b && !a) perhaps(b.day - 1);
        if (b) look(b.day, [{ firm: b.minute + r.tail.hard, soft: b.minute + r.tail.soft, ...(r.tail.known ? {} : { far: b.minute + r.tail.hard + NEAR }) }], zoneOf(c.plan, r.to), ask, "TRAVEL_TIME_UNKNOWN", r.tail.known ? undefined : "far");
        if (a && b && limit > DAY && a.day === b.day && a.minute - r.lead.hard < limit - DAY) { const dawn = b.minute + r.tail.hard > 240; look(a.day - 1, [{ firm: DAY + b.minute + r.tail.hard, soft: DAY + b.minute + r.tail.soft }], zoneOf(c.plan, r.to), dawn && !r.doubt ? morning(r.id, r.noun, a.day) : ask, "TRAVEL_TIME_UNKNOWN", undefined, !dawn); }
        // A journey through the night cannot finish by an hour of the evening. Only the customer knows whether that is meant.
        const nights = a && r.arrThere && r.arrThere.day > a.day ? Array.from({ length: Math.min(60, b ? Math.max(1, b.day - a.day) : 1) }, (_, n) => a.day + n) : [], z = zoneOf(c.plan, r.from);
        for (const n of nights) if (r.arrThere!.at + r.tail.hard - n * DAY > limit && /* The clock of the town it reaches says whether it is over in time. */ !(b && b.day >= n && b.day <= n + 1 && (b.day - n) * DAY + b.minute + r.tail.soft <= limit) && (!p.zone || !z || sameClock(p.zone, z, c.dated ? n : null))) through(n, { s, by: r.arrThere!.at + r.tail.hard - n * DAY - limit, at: a!.minute, members: sure, grade: "soft", through: true, ask: { id: `NIGHT_JOURNEY:${r.id}+${labelOf(n, c.dated)}`, prompt: `Is it fine that the ${r.noun} on ${dayText(labelOf(n, c.dated))} runs through the night?`, reason: "You asked to finish earlier in the evening." } });
      }
    }
  }
  for (const [d, hits] of days) {
    const day = labelOf(d, c.dated), sure = hits.filter(h => h.grade === "sure"), used = sure.length ? sure : hits, h = [...used].sort((a, b) => b.by - a.by || (a.s.id < b.s.id ? -1 : 1))[0], r = h.s.ride, night = !!h.through, clock = (at: number) => { const n = Math.floor(at / DAY); return `${clockText(at)} on ${dayText(labelOf(d + n, c.dated))}`; };
    const thing = r ? `The ${r.noun} from ${townOf(c.plan, r.from) || "there"} to ${townOf(c.plan, r.to) || "there"}` : named(c, h.s.item!);
    const text = night ? `${asked} ${thing} on ${dayText(day)} runs through the night.` : r ? early && !r.dep ? `${asked} ${thing} arrives at ${clock(h.at)}, and nobody said when it leaves.` : early ? `${asked} ${thing} means setting off at ${sure.length ? "" : "about "}${clock(h.at)}.` : !r.arr ? `${asked} ${thing} leaves at ${clock(h.at)}, and nobody said when it arrives.` : `${asked} ${thing} ${sure.length ? "is over at" : "may be over at"} ${clock(h.at)}.` : `${asked} ${thing} ${early ? "starts" : "ends"} at ${clock(h.at)}.`;
    c.report.add({ key: `${code}:${p.id}+${day}`, code, certainty: sure.length ? "certain" : "possible", pref: p, items: used.flatMap(x => ids(x.s).items), legs: used.flatMap(x => ids(x.s).legs ?? []), members: [...new Set(used.flatMap(x => x.members))].sort(), days: [d], text, impact: night ? "The day may not start or end as you asked." : `This is ${lasting(h.by)} ${early ? "earlier" : "later"} than you asked.`,
      asks: [sure.length ? { id: `HOURS:${p.id}+${day}`, prompt: `Is ${early ? "an earlier start" : "a later finish"} on ${dayText(day)} all right?`, reason: `The plan ${early ? "starts" : "ends"} ${lasting(h.by)} ${early ? "before" : "after"} the time you gave.` } : h.ask], ...(night ? {} : { minutes: { min: h.by, max: h.by } }), times: r ? rideTimes(r) : edges(h.s.item!.slots[0]) });
    c.states.set(p.id, d, sure.length ? "broken" : "possible");
  }
}
export { ids as sourceIds, doubtAsk, type Source };
