// How full a day is: breaks, number of activities, time without a pause, and the load of each traveler's day.
import { addMinutes, paceLimit, resolve, type Moment } from "@/travel-intelligence";
import type { DayLoad, PersonalCode } from "./contracts";
import { count, dayText, labelOf, lasting, minutesBetween, wall } from "./clock";
import type { Who } from "./people";
import type { Pref } from "./read";
import type { Ask } from "./report";
import { NEAR, over, solid, type Item, type Ride } from "./timeline";
import { asks, doubtAsk, missing, unknownWho, type Context, type Source } from "./windows";

/** One plan of a day. Null means that the time is not known. */
type Plan = { id: string; noun: string; start: Moment | null; end: Moment | null; from: string; to: string; rest: boolean; item?: Item; ride?: Ride; /** Estimated or unknown minutes before the start and after the end of a journey. */ lead?: { soft: number; known: boolean }; tail?: { soft: number; known: boolean } };
type Fuzzy = { item?: Item; ride?: Ride; code: PersonalCode; ask: Ask; soft: boolean };
export type DayPlan = { plans: Plan[]; fuzzy: Fuzzy[]; loose: Item[]; maybe: Item[]; maybeRides: Ride[] };
/** Free time between two plans. `likely` uses estimates. Null means that a missing fact decides it. */
export type Free = { a: Plan; b: Plan; sure: number; likely: number | null; best: number; cause: "time" | "travel" | "estimate" | null; rests: number[]; /** When the free time starts, if known. */ opens: Moment | null };

const earlier = (m: Moment, n: number) => n ? addMinutes(m, -n) : m, later = (m: Moment, n: number) => n ? addMinutes(m, n) : m;
const exactItem = (i: Item) => !i.doubt && !i.lacks && !i.ends && i.slots.length === 1 && !!i.slots[0].end;

/** A known start is enough for a plan that is not a rest. */
const placed = (x: Item | Ride) => "slots" in x ? exactItem(x) || (x.lacks === "end" && !x.doubt && x.slots.length === 1 && x.kind !== "rest") : !x.doubt && !!x.dep && !!x.arr;
/** Everything one traveler does on one local day. */
export function dayPlan(c: Context, d: number, member: string): DayPlan {
  const out: DayPlan = { plans: [], fuzzy: [], loose: [], maybe: [], maybeRides: [] };
  for (const i of c.items) {
    const yes = i.who.yes.includes(member), maybe = i.who.maybe.includes(member);
    if (!yes && !maybe) continue;
    const last = i.ends || i.whole || over(i) || i.lacks === "span" ? i.slots[0]?.end?.wall.day ?? i.day : i.day;
    if (i.day !== null && !(d >= i.day && d <= (last ?? i.day))) continue;
    if (i.loose) { if (i.day === d) out.loose.push(i); continue; }
    if (!yes) { out.maybe.push(i); continue; }
    // Nobody is active for days without a pause. What a day of it looks like is not known.
    if (i.whole || (over(i) && i.day !== d)) { out.fuzzy.push({ item: i, code: "ATTENDANCE_UNKNOWN", ask: asks.pauses(c, i), soft: true }); continue; }
    if (i.ends && !i.doubt && !i.lacks) {
      // Only its two ends take time, and nobody said how much.
      for (const [n, p] of [i.slots[0]?.start, i.slots[0]?.end].entries()) if (p && p.wall.day === d) out.plans.push({ id: i.id, noun: i.noun, start: p.at, end: p.at, from: i.node, to: i.node, rest: false, item: n ? { ...i, id: i.id } : i });
      continue;
    }
    // A known start still ends the free time before it. How long it lasts stays open.
    if (!exactItem(i) && placed(i)) { out.plans.push({ id: i.id, noun: i.noun, start: i.slots[0].start.at, end: null, from: i.node, to: i.node, rest: false, item: i }); continue; }
    if (exactItem(i)) { if (i.day === d) out.plans.push({ id: i.id, noun: i.noun, start: i.slots[0].start.at, end: i.slots[0].end!.at, from: i.node, to: i.node, rest: i.kind === "rest", item: i }); continue; }
    out.fuzzy.push({ item: i, code: i.lacks === "span" ? "ATTENDANCE_UNKNOWN" : "TIME_UNKNOWN", ask: doubtAsk(c, i), soft: !!i.doubt || i.slots.length > 1 });
  }
  for (const r of c.rides) {
    const yes = r.who.yes.includes(member), maybe = r.who.maybe.includes(member);
    if ((!yes && !maybe) || (r.dep?.wall.day !== d && r.arr?.wall.day !== d && !(r.dep && r.arr && r.dep.wall.day < d && d < r.arr.wall.day))) continue;
    if (!yes) { out.maybeRides.push(r); continue; }
    if (r.doubt || !r.dep || !r.arr) { out.fuzzy.push({ ride: r, code: "TIME_UNKNOWN", ask: asks.rideTime(c, r), soft: r.doubt }); continue; }
    out.plans.push({ id: r.id, noun: r.noun, start: earlier(r.dep.at, r.lead.hard), end: later(r.arr.at, r.tail.hard), from: r.from, to: r.to, rest: false, ride: r, lead: { soft: r.lead.soft - r.lead.hard, known: r.lead.known }, tail: { soft: r.tail.soft - r.tail.hard, known: r.tail.known } });
  }
  out.plans = inOrder(out.plans);
  return out;
}
/** By real time when every start is an exact moment, and by the local clock otherwise. */
function inOrder(plans: Plan[]): Plan[] {
  const instant = (m: Moment | null) => { const r = m && resolve(m); return r && r.ok ? r.ms / 60_000 : null; }, keys = plans.map(p => instant(p.start)), exact = keys.every(k => k !== null);
  const key = new Map(plans.map((p, n) => [p, exact ? keys[n]! : p.start ? wall(p.start)?.at ?? 0 : 0]));
  return [...plans].sort((a, b) => key.get(a)! - key.get(b)! || (a.id < b.id ? -1 : 1));
}
type Way = { minutes: number; kind: "known" | "estimate" | "unknown" };
/** Only what was supplied, and only in the direction it was supplied for. */
export function wayBetween(c: Context, a: Plan, b: Plan): Way {
  const add = (x: Way, y?: { soft: number; known: boolean }): Way => !y ? x : !y.known ? { minutes: x.minutes + y.soft, kind: "unknown" } : y.soft ? { minutes: x.minutes + y.soft, kind: x.kind === "unknown" ? "unknown" : "estimate" } : x;
  if (a.ride || b.ride) return add(add({ minutes: 0, kind: "known" }, a.tail), b.lead);
  const x = a.item!, y = b.item!;
  if (x.place && x.place === y.place) return { minutes: 0, kind: "known" };
  const said = c.plan.transfers.filter(t => x.ids.includes(t.from) && y.ids.includes(t.to)), t = said[0] ?? (x.node && x.node === y.node ? c.plan.transferAllowance : undefined);
  if (!t) return { minutes: 0, kind: "unknown" };
  // Two records that differ: the longer one counts, and only as an estimate.
  const most = Math.max(t.minutes, ...said.map(s => s.minutes)), proven = solid(c.plan, c.now, [x.node, y.node], a.start ? wall(a.start)?.day ?? null : null, c.dated), all = said.length ? said : [t];
  return { minutes: most, kind: all.every(s => s.minutes === t.minutes) && all.some(proven) ? "known" : "estimate" };
}
export function freeTimes(c: Context, plans: Plan[]): { gaps: Free[]; rests: number[]; /** A plan with no end was taken to end within three hours. */ far: boolean } {
  const gaps: Free[] = [], busy = plans.filter(p => !p.rest), rests = plans.filter(p => p.rest).map(p => ({ p, minutes: minutesBetween(p.start!, p.end!)?.min ?? 0, used: false }));
  // `floor` is the latest moment at which the traveler is certainly still busy.
  let cur = busy[0], floor = cur && (cur.end ?? cur.start!), far = false, mixed = false, since: Moment | null = cur && !cur.end ? cur.start : null;
  for (const n of busy.slice(1)) {
    const node = cur.end ? cur.to : cur.from, g = n.start ? minutesBetween(floor, n.start, node, n.from) : null, open = !cur.end;
    if (g && g.max > 0) {
      const way = wayBetween(c, cur, n), low = Math.max(0, g.min), inside = rests.filter(r => !r.used && (minutesBetween(floor, r.p.start!, node, r.p.from)?.min ?? -1) >= 0 && (minutesBetween(r.p.end!, n.start!, r.p.to, n.from)?.min ?? -1) >= 0);
      inside.forEach(r => { r.used = true; });
      const known = way.kind === "known" && g.bounded && !open, sure = known ? Math.max(0, low - way.minutes) : 0, unclear = way.minutes + (open ? NEAR : 0) + (way.kind === "unknown" ? NEAR : 0);
      gaps.push({ a: cur, b: n, sure, likely: !g.bounded ? null : open || way.kind === "unknown" ? low > unclear ? low - unclear : null : Math.max(0, low - way.minutes), best: Math.max(0, g.bounded ? g.max - (way.kind === "known" && !mixed ? way.minutes : 0) : 1440),
        cause: open || g.min !== g.max ? "time" : way.kind === "unknown" ? "travel" : way.kind === "estimate" ? "estimate" : null, rests: inside.map(r => r.minutes), opens: cur.end });
    }
    const last = n.end ?? n.start!, ends = minutesBetween(floor, last, node, n.end ? n.to : n.from);
    // Two plans at once, and one has no end: nobody knows which of them ends last.
    const late = open && n.end && since && (minutesBetween(since, n.end)?.min ?? 0) >= NEAR;
    if (late) far = true;
    // Whichever of the two ends last, the way onward from it may be the shorter one.
    mixed = open || (mixed && !!ends && ends.max <= 0);
    if (!n.end && !open) since = n.start;
    if (!ends || ends.max > 0) { cur = open && n.end && !late ? { ...n, end: null } : n; floor = last; } else if (!n.end) cur = { ...cur, end: null };
  }
  return { gaps, rests: rests.filter(r => !r.used).map(r => r.minutes), far };
}
const gapAsk = (c: Context, f: Free, d: number): Ask => f.cause === "time" ? f.a.item?.lacks === "end" ? asks.time(c, f.a.item) : f.b.item && f.a.end ? asks.time(c, f.b.item) : f.a.item ? asks.time(c, f.a.item) : asks.rideTime(c, f.b.ride!)
  : f.b.lead && !f.b.lead.known ? asks.ride(c, f.b.ride!) : f.a.tail && !f.a.tail.known ? asks.ride(c, f.a.ride!) : f.b.ride || f.a.ride ? asks.ride(c, (f.b.ride ?? f.a.ride)!) : asks.between(c, f.a, f.b, d);
const parts = (ps: (Item | Ride | undefined)[]) => { const items = ps.flatMap(p => p && "slots" in p ? p.ids : []), legs = ps.flatMap(p => p && !("slots" in p) ? [p.id] : []); return { items: [...new Set(items)].sort(), legs: [...new Set(legs)].sort() }; };
const source = (x: Item | Ride): Source => ({ id: x.id, who: x.who, alts: 1, blocks: [], ...("slots" in x ? { item: x } : { ride: x }) });
const key = (p: DayPlan) => [p.plans.map(x => x.id), p.fuzzy.map(x => x.item?.id ?? x.ride!.id), p.loose.map(x => x.id), p.maybe.map(x => x.id), p.maybeRides.map(x => x.id)].map(x => x.join(",")).join("|");
/** The days to look at, and the travelers whose day is the same. */
export function* groups(c: Context, who: string[], on: (d: number) => boolean): Generator<{ d: number; members: string[]; day: DayPlan }> {
  const days = new Set<number>();
  for (let d = c.first; d <= c.last; d++) days.add(d);
  for (const r of c.rides) for (const x of [r.dep, r.arr]) if (x) days.add(x.wall.day);
  for (const d of [...days].sort((a, b) => a - b)) if (on(d)) {
    const same = new Map<string, { d: number; members: string[]; day: DayPlan }>();
    for (const m of who) { const day = dayPlan(c, d, m), k = key(day), g = same.get(k); if (g) g.members.push(m); else same.set(k, { d, members: [m], day }); }
    yield* same.values();
  }
}

/* ── Breaks ── */
type Verdict = { state: "met" | "met_if" | "broken" | "possible" | "unresolved" | "not_applicable"; most: number; cause?: Free };
function breakVerdict(c: Context, plans: Plan[], need: number, length: number): Verdict {
  if (plans.filter(p => !p.rest).length < 2) return { state: "not_applicable", most: 0 };
  const { gaps, rests, far } = freeTimes(c, plans), fit = (n: number) => Math.floor(n / length), planned = rests.reduce((n, r) => n + fit(r), 0);
  const total = (of: (f: Free) => number) => planned + gaps.reduce((n, f) => n + Math.max(fit(of(f)), f.rests.reduce((k, r) => k + fit(r), 0)), 0), most = Math.max(0, ...rests, ...gaps.flatMap(f => [f.best, ...f.rests]));
  if (total(f => f.sure) >= need) return { state: far ? "met_if" : "met", most };
  if (total(f => f.best) < need) return { state: "broken", most };
  // Something unclear could make the difference. The first gap that depends on it is the one to ask about.
  const open = gaps.filter(f => fit(f.best) > fit(f.sure)), cause = open.find(f => f.cause === "time") ?? open.find(f => f.likely === null) ?? open.find(f => fit(f.likely!) < fit(f.best)) ?? open[0];
  if (gaps.every(f => f.likely !== null) && total(f => f.likely!) >= need) return { state: "met_if", most };
  return { state: cause.cause === "estimate" ? "possible" : "unresolved", most, cause };
}
/** Up to this many unclear plans, every combination of who takes part is tried. */
const TRIES = 6;
/** The plans of a day for each way in which the unclear plans can turn out. The first has none of them. Null when there are too many. */
function ways(c: Context, d: number, day: DayPlan): Plan[][] | null {
  const open = [...day.maybe, ...day.maybeRides], sure: Who = { yes: ["x"], maybe: [] };
  if (open.length > TRIES) return null;
  return Array.from({ length: 2 ** open.length }, (_, k) => {
    if (!k) return day.plans;
    const on = open.filter((_, n) => k >> n & 1), extra = dayPlan({ ...c, items: on.flatMap(x => "slots" in x ? [{ ...x, who: sure }] : []), rides: on.flatMap(x => "slots" in x ? [] : [{ ...x, who: sure }]) }, d, "x");
    return inOrder([...day.plans, ...extra.plans]);
  });
}
export function breaks(c: Context, p: Pref & { kind: "breaks" }) {
  const { count: need, minutes: length } = p.value, asked = `You asked for ${need === 1 ? `a break of ${lasting(length)}` : `${need} breaks of ${lasting(length)}`} a day.`, fine = (v: Verdict) => ["met", "met_if", "not_applicable"].includes(v.state);
  for (const { d, members, day } of groups(c, p.who, p.on)) {
    const open = [...day.maybe, ...day.maybeRides], label = labelOf(d, c.dated), all = ways(c, d, day)?.map(x => breakVerdict(c, x, need, length));
    let v = all?.[0] ?? breakVerdict(c, day.plans, need, length);
    if (open.length) {
      const murky = open.filter(x => !placed(x)), harmless = murky.every(x => "slots" in x && x.kind === "rest");
      if (!all || (all.every(fine) ? !harmless : murky.length > 0 || !all.every(x => x.state === "broken"))) { unknownWho(c, p, source(open[0]), members, d); continue; }
      if (fine(v)) v = { ...v, state: all.every(x => x.state === "met") ? "met" : all.every(x => x.state === "not_applicable") ? "not_applicable" : "met_if" };
    }
    const vague = day.fuzzy.filter(f => f.item?.kind !== "rest"), planned = day.fuzzy.filter(f => f.item?.kind === "rest"), extra = vague.length + day.plans.filter(x => !x.rest).length;
    if (vague.length && extra > 1) {
      if (fine(v)) { missing(c, p, source((vague[0].item ?? vague[0].ride)!), vague[0], members, d, asked); continue; }
      if (v.state === "broken") v = { ...v, state: "possible" };
    }
    // A planned rest with no end may already be the break that seems to be missing.
    if (planned.length && v.state === "broken") { missing(c, p, source(planned[0].item!), planned[0], members, d, asked); continue; }
    if (day.loose.length) v = v.state === "met" || v.state === "not_applicable" ? { ...v, state: "met_if" } : v.state === "broken" ? { ...v, state: "possible" } : v;
    c.states.set(p.id, d, v.state);
    const about = parts(day.plans.filter(x => !x.rest).map(x => x.item ?? x.ride));
    if (v.state === "broken" || v.state === "possible") c.report.add({ key: `BREAKS_SHORT:${p.id}+${label}`, code: "BREAKS_SHORT", certainty: v.state === "broken" ? "certain" : "possible", pref: p, ...about, members, days: [d],
      text: `${asked} ${v.state === "broken" ? `The plans on ${dayText(label)} leave ${v.most > 0 ? `at most ${lasting(v.most)} free in one stretch` : "no free time between them"}.` : `The plans on ${dayText(label)} may not leave enough free time.`}`, impact: "The day may be harder to keep up with than you wanted.",
      asks: [v.state === "possible" && v.cause ? gapAsk(c, v.cause, d) : v.state === "possible" && vague[0] ? vague[0].ask : { id: `BREAK_ROOM:${p.id}+${label}`, prompt: `Would fewer or shorter breaks be fine on ${dayText(label)}?`, reason: "The plans leave too little time between them." }], minutes: { min: v.most, max: v.most }, same: ["REST_SHORT"] });
    else if (v.state === "unresolved") missing(c, p, source((v.cause!.b.item ?? v.cause!.b.ride)!), { code: v.cause!.cause === "time" ? "TIME_UNKNOWN" : "TRAVEL_TIME_UNKNOWN", ask: gapAsk(c, v.cause!, d) }, members, d, asked);
  }
}

/* ── Number of activities ── */
export function activityCount(c: Context, p: Pref & { kind: "max_activities" | "pace" }) {
  const limit = p.kind === "pace" ? paceLimit[p.value.pace] : p.value.count, asked = p.kind === "pace" ? `You asked for a ${p.value.pace} pace, which is up to ${limit} activities a day.` : `You asked for at most ${limit === 1 ? "1 activity" : `${limit} activities`} a day.`;
  type Over = { members: string[]; n: number; items: string[] };
  const days = new Map<number, Over>();
  for (const { d, members, day } of groups(c, p.who, p.on)) {
    const counted = [...new Map([...day.plans.flatMap(x => x.item ? [x.item] : []), ...day.fuzzy.flatMap(f => f.item ? [f.item] : []), ...day.loose].filter(i => i.counts).map(i => [i.id, i])).values()], sure = counted.filter(i => (i.day === d || i.whole) && i.doubt !== "gone"), open = counted.filter(i => !sure.includes(i)), maybe = day.maybe.filter(i => i.counts);
    if (sure.length > limit) { const old = days.get(d), items = sure.flatMap(i => i.ids); days.set(d, { members: [...(old?.members ?? []), ...members], n: Math.max(old?.n ?? 0, sure.length), items: [...new Set([...(old?.items ?? []), ...items])] }); c.states.set(p.id, d, "broken"); }
    else if (sure.length + maybe.length > limit) unknownWho(c, p, source(maybe[0]), members, d);
    else if (sure.length + maybe.length + open.length > limit) missing(c, p, source(open[0]), over(open[0]) ? { code: "ATTENDANCE_UNKNOWN", ask: { id: `COUNTS:${open[0].id}+${labelOf(d, c.dated)}`, prompt: `Does the ${open[0].noun} that starts on ${dayText(labelOf(open[0].day!, c.dated))} also count as an activity on ${dayText(labelOf(d, c.dated))}?`, reason: "It goes on past 4 AM." } } : { code: "TIME_UNKNOWN", ask: doubtAsk(c, open[0]) }, members, d, asked);
    else c.states.set(p.id, d, "met");
  }
  for (const [d, o] of days) { const label = labelOf(d, c.dated); c.report.add({ key: `TOO_MANY_ACTIVITIES:${p.id}+${label}`, code: "TOO_MANY_ACTIVITIES", certainty: "certain", pref: p, items: o.items, members: o.members.sort(), days: [d], text: `${asked} There are ${o.n} on ${dayText(label)}.`, impact: `This is ${count(o.n - limit, "activity").replace(/activitys$/, "activities")} more than you asked for.`,
    asks: [{ id: `BUSY_DAY:${p.id}+${label}`, prompt: `Is a fuller day all right on ${dayText(label)}?`, reason: "It has more activities than you asked for." }], same: ["DAY_TOO_FULL"] }); }
}

/* ── Time without a pause ── */
const active = (i?: Item) => !!i && (i.kind === "activity" || i.kind === "other") && !i.ends;
type Stretch = { minutes: number; items: Item[]; cause?: Free; open?: Item; /** A gap over three hours whose travel time is unknown was taken as a pause. */ far: boolean };
/** The longest run of activities with no free minute between them. `hard` counts only what is certain, otherwise everything that may be true. */
function longestStretch(c: Context, plans: Plan[], hard: boolean): Stretch {
  let best: Stretch = { minutes: 0, items: [], far: false }, far = false, run: { from: Moment; to: Moment; node: string; last: Plan; items: Item[]; cause?: Free; open?: Item } | null = null;
  const close = () => { if (run) { const g = minutesBetween(run.from, run.to), n = g ? hard ? g.min : g.max : 0; if (n > best.minutes) best = { minutes: n, items: run.items, cause: run.cause, open: run.open, far }; } run = null; };
  for (const [n, x] of plans.entries()) {
    if (!active(x.item)) { if (x.item?.kind === "meal" || x.rest || x.ride) close(); continue; }
    // With no end, it lasts until the next plan at most, or three hours.
    const next = plans.slice(n + 1).find(y => !y.rest), room = next ? minutesBetween(x.start!, next.start!, x.from, next.from)?.max ?? NEAR : NEAR, end = x.end ?? (hard ? x.start! : addMinutes(x.start!, Math.min(NEAR, Math.max(0, room)))!);
    if (run) {
      const old: NonNullable<typeof run> = run, f = freeTimes(c, [{ ...old.last, end: old.to }, x]).gaps[0], joined = !f || f.best <= 0 || (!hard && f.sure <= 0 && f.best <= NEAR);
      if (!joined) { if (f.sure <= 0) far = true; close(); } else if (f && f.best > 0) old.cause ??= f;
    }
    if (!run) run = { from: x.start!, to: end, node: x.to, last: x, items: [x.item!] };
    else { run.items = [...run.items, x.item!]; if ((minutesBetween(run.to, end)?.max ?? 1) > 0) { run.to = end; run.last = x; } }
    if (!x.end) run.open ??= x.item;
  }
  close(); return { ...best, far };
}
export function continuous(c: Context, p: Pref & { kind: "max_continuous" }) {
  const limit = p.value.minutes, asked = `You asked for no more than ${lasting(limit)} of activities without a pause.`;
  for (const { d, members, day } of groups(c, p.who, p.on)) {
    const label = labelOf(d, c.dated), sure = longestStretch(c, day.plans, true), maybe = [...day.maybe, ...day.maybeRides];
    // A planned rest or a meal that may be missing can only make a stretch longer, so it never proves one.
    if (sure.minutes > limit && !maybe.some(x => !("slots" in x) || !active(x)) && !day.fuzzy.some(f => !active(f.item))) {
      const by = sure.minutes - limit;
      c.report.add({ key: `CONTINUOUS_TOO_LONG:${p.id}+${label}`, code: "CONTINUOUS_TOO_LONG", certainty: "certain", pref: p, ...parts(sure.items), members, days: [d], text: `${asked} On ${dayText(label)} there are ${lasting(sure.minutes)} in a row.`, impact: `This is ${lasting(by)} longer than you asked.`,
        asks: [{ id: `PAUSE:${p.id}+${label}`, prompt: `Would you like a pause during the long stretch on ${dayText(label)}?`, reason: "It is longer than you asked for." }], minutes: { min: by, max: by } });
      c.states.set(p.id, d, "broken"); continue;
    }
    const all = ways(c, d, day), own = longestStretch(c, day.plans, false), rest = all?.slice(1).map(x => longestStretch(c, x, false)), open = day.fuzzy.filter(f => active(f.item));
    if (own.minutes > limit) { const f = own.cause, i = own.open; missing(c, p, source(i ?? f?.b.item ?? own.items[0]), { code: i || f?.cause === "time" ? "TIME_UNKNOWN" : "TRAVEL_TIME_UNKNOWN", ask: i ? asks.time(c, i) : f ? gapAsk(c, f, d) : asks.time(c, own.items[0]) }, members, d, asked); }
    else if (!rest || rest.some(x => x.minutes > limit) || maybe.some(x => "slots" in x && active(x) && !placed(x))) unknownWho(c, p, source(maybe[0]), members, d);
    else if (open.length) missing(c, p, source(open[0].item!), open[0], members, d, asked);
    else c.states.set(p.id, d, day.loose.length || own.far || day.plans.some(x => active(x.item) && !x.end) || rest.some(x => x.far || x.open) ? "met_if" : "met");
  }
}

/* ── Load ── */
export function loads(c: Context): { days: DayLoad[]; group: { day: string; shared: number; heaviest: number; lightest: number }[] } {
  const days: DayLoad[] = [], group: { day: string; shared: number; heaviest: number; lightest: number }[] = [], byDay = new Map<number, { load: number; items: Set<string> }[]>();
  for (const { d, members, day } of groups(c, c.crowd.all, () => true)) {
    const label = labelOf(d, c.dated), sum = (list: Plan[], side: "min" | "max") => list.reduce((n, x) => n + Math.max(0, x.end ? minutesBetween(x.start!, x.end)?.[side] ?? 0 : 0), 0), of = (k: Item["kind"]) => day.plans.filter(x => x.item?.kind === k && !x.item.ends);
    const { gaps } = freeTimes(c, day.plans), active = [...of("activity"), ...of("other")], leaving = day.plans.filter(x => x.ride && x.ride.dep!.wall.day === d);
    const travel = leaving.reduce((n, x) => n + (x.ride!.minutes?.max ?? 0) + x.ride!.lead.soft + x.ride!.tail.soft, 0) + sum(of("transport"), "max"), counted = [...day.plans.flatMap(x => x.item ? [x.item] : []), ...day.fuzzy.flatMap(f => f.item ? [f.item] : []), ...day.loose].filter(i => i.counts), sure = new Set(counted.filter(i => i.day === d).map(i => i.id));
    const base = { day: label, activityMinutes: { min: sum(active, "min"), max: sum(active, "max") }, activities: { sure: sure.size, possible: sure.size + new Set([...counted.filter(i => i.day !== d), ...day.maybe.filter(i => i.counts)].map(i => i.id)).size }, travelMinutes: travel, mealMinutes: sum(of("meal"), "max"), restMinutes: sum(of("rest"), "min"),
      longestBreak: { certain: Math.max(0, ...gaps.map(g => g.sure)), possible: Math.max(0, ...gaps.map(g => g.best)) }, unknown: [...new Set([...day.fuzzy.map(f => (f.item ?? f.ride)!.id), ...day.plans.filter(x => !x.end).map(x => x.id), ...day.loose.map(i => i.id), ...day.maybe.map(i => i.id), ...day.maybeRides.map(r => r.id), ...leaving.filter(x => !x.ride!.minutes).map(x => x.id)])].sort() };
    if (!day.plans.length && !base.unknown.length) { byDay.set(d, [...(byDay.get(d) ?? []), ...members.map(() => ({ load: 0, items: new Set<string>() }))]); continue; }
    for (const member of members) days.push({ ...base, member });
    byDay.set(d, [...(byDay.get(d) ?? []), ...members.map(() => ({ load: base.activityMinutes.min + travel, items: new Set(day.plans.map(x => x.id)) }))]);
  }
  for (const [d, list] of byDay) if (list.some(x => x.items.size)) { const shared = [...list[0].items].filter(id => list.every(x => x.items.has(id))).length; group.push({ day: labelOf(d, c.dated), shared, heaviest: Math.max(...list.map(x => x.load)), lightest: Math.min(...list.map(x => x.load)) }); }
  const at = (l: string) => wall({ local: l + "T00:00" })!.at;
  return { days: days.sort((a, b) => at(a.day) - at(b.day) || (a.member < b.member ? -1 : 1)), group: group.sort((a, b) => at(a.day) - at(b.day)) };
}
