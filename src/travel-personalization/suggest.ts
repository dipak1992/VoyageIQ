// Finds a change worth proposing. Nothing is applied, and a change is offered only after the old and the new plan were both checked in full.
import { addMinutes, checkContinuity, checkParty, checkSchedule, resolve, type Issue, type Moment, type TripPlan } from "@/travel-intelligence";
import { assessRoute, inspectProposal, type RouteAssessment } from "@/travel-routing";
import { limits, type AssessPreferencesInput, type PersonalIssue, type Suggestion } from "./contracts";
import { check } from "./check";
import { clockText, DAY, dayOf, dayText, labelOf, lasting, localOf, minutesBetween, wall } from "./clock";
import { dayPlan, freeTimes, wayBetween, type DayPlan } from "./pace";
import { instant, proofOf, type Pref } from "./read";
import { share } from "./people";
import type { Ask, Found } from "./report";
import { namesOf, type Item } from "./timeline";
import { asks, named, type Context, type States } from "./windows";

export type Offer = { suggestion: Suggestion; ask: Ask };
type Outcome = Offer | { because: string; items: string[]; ask?: Ask };
const fixable = ["REST_WINDOW_BROKEN", "MEAL_WINDOW_FULL", "STARTS_TOO_EARLY", "FINISHES_TOO_LATE"];
export const checkedParts = ["the time you asked to keep", "the plans before and after it", "supplied travel times", "opening hours for that day", "journeys and bookings", "your other requests"];

export function suggest(c: Context, input: AssessPreferencesInput, found: Found[]): { offers: Offer[]; withheld: { issue: string; because: string; items: string[]; ask?: Ask }[] } {
  const offers: Offer[] = [], withheld: { issue: string; because: string; items: string[]; ask?: Ask }[] = [], budget = { trials: limits.trials as number, rechecks: limits.rechecks as number };
  let base: Base | null = null;
  for (const { issue } of found) {
    if (issue.certainty !== "certain" || !fixable.includes(issue.code)) continue;
    const p = c.prefs.find(x => x.id === issue.preference)!, movable = c.items.filter(i => issue.affected.items.includes(i.id)), one = movable.length === 1 && !issue.affected.legs.length ? movable[0] : undefined;
    const lay = (o: Outcome) => { if ("suggestion" in o) { const same = offers.find(x => x.suggestion.id === o.suggestion.id); if (same) same.suggestion.resolves.push(issue.id); else offers.push(o); } else withheld.push({ issue: issue.id, ...o }); };
    // A move is offered only if the plan then breaks no time at all on that day, so it also settles this one.
    const moved = offers.find(o => o.suggestion.kind === "move_activity" && one?.id === o.suggestion.affected.items[0]);
    if (moved) { moved.suggestion.resolves.push(issue.id); continue; }
    if (offers.length >= limits.suggestions) { withheld.push({ issue: issue.id, because: "enough_suggestions", items: issue.affected.items }); continue; }
    const blocked = guard(c, input, issue, one);
    if (blocked) { lay(blocked); continue; }
    if (one && canMove(one)) { base ??= baseline(c, input, found); lay(move(c, input, issue, p, one, base, budget)); }
    else if (p.kind === "rest_window") lay(otherTime(c, issue, p, input.now));
    else lay({ because: "booked_or_several_plans", items: issue.affected.items });
  }
  return { offers, withheld };
}
/** The moment has not passed. Without a zone or a date nobody can say more than that the day may still come. */
function ahead(m: Moment, now: string) {
  const r = resolve(m), at = instant(now)!;
  if (r.ok) return r.ms >= at;
  const day = Date.parse(m.local + ":00Z");
  // The earliest clock on earth runs 14 hours ahead.
  return Number.isNaN(day) || day - 14 * 3_600_000 >= at;
}
/** Only an unbooked idea. Anything booked, paid, locked or confirmed stays where it is. */
export const canMove = (i: Item) => !!i.activity && !i.fixed && !i.doubt && !i.lacks && !i.ends && i.slots.length === 1 && i.activity.status === "suggested" && !i.activity.bookingId && !!i.activity.start && !i.who.maybe.length;

/** The parts of the route result that a change on a travel day rests on. A part that is missing counts as not checked. */
const journeyChecks = ["items_against_journeys", "journey_order", "connections", "transfers_to_and_from_terminals"];
/** The journeys around a change must be fully checked. A missing or partly checked route never supports one. */
function guard(c: Context, { route, combined, protection }: AssessPreferencesInput, issue: PersonalIssue, item?: Item): { because: string; items: string[] } | null {
  const about = new Set([...issue.affected.items, ...(item ? [item.id] : [])]), nodes = new Set(c.items.filter(i => about.has(i.id)).map(i => i.node)), items = [...about].sort(), stop = (because: string) => ({ because, items });
  if (combined.value.holds.length || (protection && (!protection.value.ok || protection.value.review?.length))) return stop("held");
  const days = [...new Set(c.items.filter(i => about.has(i.id)).map(i => i.day))];
  // A journey that is withheld and runs on the same day counts too, whatever the route calls the change.
  const near = new Set(c.rides.filter(r => !r.dep || !r.arr || [r.dep, r.arr].some(x => days.includes(x.wall.day))).map(r => r.id));
  const touches = (w: RouteAssessment["withhold"][number]) => w.check === "everything" || w.legs.some(l => near.has(l)) || ((w.check === "move_item" || w.check === "add_item") && (w.items.some(x => about.has(x)) || w.stops.some(x => nodes.has(x)) || (!w.items.length && !w.stops.length && !w.legs.length)));
  if (route.withhold.some(touches) || combined.value.withhold.some(w => w.affected.some(x => about.has(x)))) return stop("route_not_settled");
  if (["conflict", "possible_conflict", "invalid_input", "unsupported"].includes(route.status) && [...route.conflicts, ...route.possible, ...route.unsupported].some(f => f.items.some(x => about.has(x)) || f.stops.some(x => nodes.has(x)))) return stop("route_not_settled");
  if (combined.value.issues.some(i => (i.conclusion === "confirmed_conflict" || i.conclusion === "possible_conflict") && i.affected.some(x => about.has(x)) && !i.baseline.every(k => issue.upstream.includes(k)))) return stop("another_clash_first");
  const travel = c.rides.some(r => [r.dep, r.arr].some(x => x && days.includes(x.wall.day)) || !r.dep || !r.arr);
  // On the first and last day in a town the journey has to be known, or the change would rest on nothing.
  const edges = new Set([c.plan.trip.startOn, c.plan.trip.endOn, ...c.plan.trip.stops.flatMap(s => [s.arriveOn, s.leaveOn])]);
  if (!c.plan.trip.local && days.some(d => typeof d === "number" ? edges.has(labelOf(d, c.dated)) && !c.rides.some(r => [r.dep, r.arr].some(x => x?.wall.day === d)) : true)) return stop("route_missing");
  // A day with a journey also needs every connection to have been compared.
  if (travel && journeyChecks.some(k => route.coverage.checks.find(x => x.check === k)?.state !== "checked")) return stop("route_partly_checked");
  return null;
}

type Base = { keys: Set<string>; own: Set<string>; worst: Map<string, { rank: number; minutes: number }>; states: States; timed: string[] };
const ranks = { confirmed_conflict: 3, potential_conflict: 2, missing_information: 1, soft_preference: 1, verified: 0 } as const;
const engines = (plan: TripPlan): Issue[] => [...checkSchedule(plan), ...checkContinuity(plan), ...checkParty(plan)].filter(i => i.class !== "verified");
const routeKeys = (r: RouteAssessment) => [...r.conflicts, ...r.possible, ...r.questions, ...r.unsupported].map(f => `${f.id}/${f.kind}`);
/** Requests that are followed day by day. The others do not depend on the hour. */
const daily = ["rest_window", "meal_window", "earliest_start", "latest_finish", "pace", "breaks", "max_activities", "max_continuous"];
function baseline(c: Context, input: AssessPreferencesInput, found: Found[]): Base {
  return { states: c.states, timed: c.prefs.filter(p => daily.includes(p.kind)).map(p => p.id), keys: new Set(engines(input.plan).map(i => `${i.id}/${i.class}`)), own: new Set([...routeKeys(assessRoute({ plan: input.plan, now: input.now }))]), worst: new Map(found.map(f => [f.issue.id, { rank: ranks[f.issue.class], minutes: f.issue.minutes?.max ?? 0 }])) };
}

/** The missing fact that keeps a day from being fully known, if any. A plan with no end is enough: how long it lasts would be a guess. */
function unclearDay(c: Context, d: DayPlan): Ask | null {
  const open = d.plans.find(x => !x.end)?.item;
  return d.fuzzy[0]?.ask ?? (open ? asks.time(c, open) : d.maybe[0] ? asks.who(c, d.maybe[0]) : d.maybeRides[0] ? asks.who(c, { id: d.maybeRides[0].id, noun: d.maybeRides[0].noun }) : null);
}

/* ── Moving an unbooked activity ── */
function move(c: Context, input: AssessPreferencesInput, issue: PersonalIssue, p: Pref, i: Item, base: Base, budget: { trials: number; rechecks: number }): Outcome {
  const a = i.activity!, slot = i.slots[0], day = i.day!, label = labelOf(day, c.dated), from = slot.start.wall.at, size = slot.end!.wall.at - from, stop = (because: string, ask?: Ask): Outcome => ({ because, items: [i.id], ...(ask ? { ask } : {}) }), hours = a.openingHours;
  if (minutesBetween(slot.start.at, slot.end!.at)?.min !== size) return stop("clock_change");
  if (!ahead(slot.start.at, input.now)) return stop("time_passed");
  const open = hours && proofOf(c.plan, hours.evidenceId, input.now, { dates: { from: label, to: label }, names: namesOf(c.plan, [i.node], a.place) }).state === "current" && !hours.closedOn?.includes(label) ? hours.periods.filter(x => x.on === label) : [];
  if (!open.length) return stop("opening_hours_unknown", { id: "HOURS:" + i.id, prompt: `When is the place for the ${i.noun} open on ${dayText(label)}?`, reason: "With confirmed opening hours we can look for a better time." });
  /* The free room around it, for everyone who goes. */
  let low = day * DAY, high = (day + 1) * DAY; const edges = new Set<number>();
  for (const m of p.who) if (!i.who.yes.includes(m)) { const d = unclearDay(c, dayPlan(c, day, m)); if (d) return stop("day_not_clear", d); }
  for (const m of i.who.yes) {
    const d = dayPlan(c, day, m), unclear = unclearDay(c, d);
    if (unclear) return stop("day_not_clear", unclear);
    const plans = d.plans.filter(x => !x.item || x.item.id !== i.id), me = d.plans.find(x => x.item?.id === i.id)!;
    const before = plans.filter(x => (minutesBetween(x.start!, me.start!, x.from, me.from)?.min ?? 0) >= 0).at(-1), after = plans.find(x => (minutesBetween(me.start!, x.start!, me.from, x.from)?.min ?? 0) > 0);
    // It keeps its place between the same two plans, so only these two ways matter.
    for (const [x, y] of [[before, me], [me, after]] as const) if (x && y) {
      const way = wayBetween(c, x, y);
      if (way.kind !== "known") return stop("travel_time_unknown", x.ride || y.ride ? asks.ride(c, (x.ride ?? y.ride)!) : asks.between(c, x, y, day));
      if (x === me) { const g = minutesBetween(me.start!, y.start!, me.to, y.from)!; high = Math.min(high, from + g.min - way.minutes); }
      else { const g = minutesBetween(x.end!, me.start!, x.to, me.from)!; low = Math.max(low, from - g.min + way.minutes); }
    }
  }
  const w = "start" in p.value ? p.value : null;
  if (w) for (const d of [day - 1, day]) { edges.add(d * DAY + (w.end > w.start ? w.end : w.end + DAY)); edges.add(d * DAY + w.start - size); }
  if (p.kind === "earliest_start") edges.add(day * DAY + p.value.minute);
  if (p.kind === "latest_finish") edges.add(day * DAY + p.value.minute - size);
  edges.add(low); edges.add(high - size);
  for (const x of open) { edges.add(day * DAY + x.open); edges.add(day * DAY + x.close - size); }
  const times = [...edges].filter(t => t !== from && t >= low && t + size <= high && open.some(x => t >= day * DAY + x.open && t + size <= day * DAY + x.close)).sort((x, y) => Math.abs(x - from) - Math.abs(y - from) || x - y);
  for (const t of times) {
    if (budget.trials-- <= 0) return stop("search_limit");
    const start = { ...slot.start.at, local: localOf(t, c.dated) }, end = { ...slot.end!.at, local: localOf(t + size, c.dated) };
    if (minutesBetween(start, end)?.min !== size || minutesBetween(start, end)?.max !== size || !ahead(start, input.now)) continue;
    const put = (old: typeof a.start, local: string) => ({ ...old!, local }), next: TripPlan = { ...c.plan, activities: c.plan.activities.map(x => x.id !== a.id ? x : { ...x, start: put(a.start, start.local), ...(a.end ? { end: put(a.end, end.local) } : {}) }) };
    // The change stays inside one day, so a first look at that day and its neighbours rules out most times. What passes is checked on the whole plan.
    const around = { ...next, activities: next.activities.filter(x => { const on = c.items.find(k => k.id === x.id)?.day; return on === undefined || on === null || Math.abs(on - day) <= 1; }) };
    if (!fits(input, issue, around, base)) continue;
    if (budget.rechecks-- <= 0) return stop("search_limit");
    if (!fits(input, issue, next, base) || !holds(input, next, base)) continue;
    const id = `MOVE:${i.id}+${t - day * DAY}`, text = `The ${i.noun} on ${dayText(label)} isn't booked. It could start at ${clockText(t)} instead of ${clockText(from)}.`;
    return { suggestion: { id, kind: "move_activity", resolves: [issue.id], affected: { items: [i.id], members: i.who.yes, days: [label] }, before: { start: slot.start.at, end: slot.end!.at }, after: { start, end }, text, facts: [...i.ids, p.id, hours!.evidenceId!].sort(), checked: checkedParts, stillToConfirm: ["Whether places are available at the new time"], reversible: true, needs: "customer_approval" },
      ask: { id: "ACCEPT:" + id, prompt: `Would you like to move the ${i.noun} on ${dayText(label)} to ${clockText(t)}?`, reason: "It isn't booked, and the new time keeps what you asked for." } };
  }
  return stop("no_checked_time");
}
/** This module's own checks on the proposed plan. They are quick, so they come first. */
function fits(input: AssessPreferencesInput, issue: PersonalIssue, next: TripPlan, base: Base): boolean {
  const { context } = check(next, input.route, input.preferences.preferences, input.supplier?.facts, input.now), after = context.report.issues([]);
  // The request must then be kept for that whole day. A second plan that still breaks it, or an open question about it, stops the proposal.
  if (after.some(f => f.issue.preference === issue.preference && f.issue.affected.days.some(d => issue.affected.days.includes(d)))) return false;
  if (!issue.affected.days.every(d => context.states.kept(issue.preference!, dayOf(d)!.day)) || base.states.weakened(context.states, base.timed)) return false;
  // The moved plan itself may not break any other time the group asked to keep, even one it broke before.
  if (after.some(f => fixable.includes(f.issue.code) && f.issue.affected.items.some(x => issue.affected.items.includes(x)) && f.issue.affected.days.some(d => issue.affected.days.includes(d)))) return false;
  // A clash of another kind that was there before may stay, but it may not grow.
  return !after.some(f => { const old = base.worst.get(f.issue.id); return f.issue.id === issue.id || !old || ranks[f.issue.class] > old.rank || (f.issue.minutes?.max ?? 0) > old.minutes; });
}
/** Every existing engine runs on the proposed plan. Any new finding, however small, stops the proposal. */
function holds(input: AssessPreferencesInput, next: TripPlan, base: Base): boolean {
  if (routeKeys(assessRoute({ plan: next, now: input.now })).some(k => !base.own.has(k)) || engines(next).some(i => !base.keys.has(`${i.id}/${i.class}`))) return false;
  // The inspection includes the protection check of the existing engine.
  const seen = inspectProposal(input.plan, next), kept = seen.protection;
  return seen.clear && !seen.needsAnswer && !seen.blocked && !!kept?.ok && !kept.review?.length;
}

/* ── Another time for the break ── */
/** Nothing in the plan moves. It only shows an hour that is certainly free for the same people on the same day. */
function otherTime(c: Context, issue: PersonalIssue, p: Pref & { kind: "rest_window" }, now: string): Outcome {
  const label = issue.affected.days[0], items = issue.affected.items, day = c.items.find(i => items.includes(i.id))?.day, size = p.value.end > p.value.start ? p.value.end - p.value.start : p.value.end + DAY - p.value.start, stop = (because: string, ask?: Ask): Outcome => ({ because, items, ...(ask ? { ask } : {}) });
  if (issue.affected.days.length !== 1 || day === undefined || day === null || labelOf(day, c.dated) !== label || issue.affected.legs.length) return stop("travel_or_night");
  const rooms: { from: number; to: number; at: NonNullable<ReturnType<typeof freeTimes>["gaps"][number]["opens"]> }[][] = [];
  for (const m of p.who) {
    const d = dayPlan(c, day, m), unclear = unclearDay(c, d);
    if (unclear || d.loose.length) return stop("day_not_clear", unclear ?? undefined);
    rooms.push(freeTimes(c, d.plans).gaps.flatMap(g => { const at = g.a.item && g.opens && wall(g.opens); return g.sure >= size && !g.rests.length && at && at.day === day ? [{ from: at.at, to: at.at + g.sure, at: g.opens! }] : []; }));
  }
  const wanted = day * DAY + p.value.start, kept = c.prefs.filter(x => x.id !== p.id && ["meal_window", "rest_window"].includes(x.kind) && share(x.who, p.who).length).flatMap(x => { const v = x.value as { start: number; end: number }; return [day - 1, day].filter(x.on).map(d => ({ start: (d - day) * DAY + v.start, end: (d - day) * DAY + (v.end > v.start ? v.end : v.end + DAY) })); }), out = c.prefs.filter(x => x.kind === "latest_finish" && x.on(day)).map(x => (x.value as { minute: number }).minute);
  const starts = [...new Set(rooms.flat().flatMap(r => [r.from, r.to - size]))].filter(t => rooms.every(list => list.some(r => t >= r.from && t + size <= r.to)) && !kept.some(k => t < day * DAY + k.end && t + size > day * DAY + k.start) && out.every(m => t + size <= day * DAY + m)).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted) || a - b);
  if (!starts.length || !rooms.length) return stop("no_free_time_known");
  // Everyone's free time has to be the same moment, on the same clock.
  const t = starts[0], all = rooms.map(list => { const r = list.find(r => t >= r.from && t + size <= r.to)!; return addMinutes(r.at, t - r.from)!; }), start = all[0], end = addMinutes(start, size)!, word = p.value.as === "nap" ? "nap" : p.value.as === "rest" ? "rest" : "break", clash = c.items.find(i => items.includes(i.id))!, id = `REST:${p.id}+${label}`;
  if (minutesBetween(start, end)?.min !== size || all.some(m => m.local !== localOf(t, c.dated) || m.zone !== start.zone || m.offset !== start.offset)) return stop("clock_change");
  if (!ahead(start, now)) return stop("time_passed");
  const old = { ...start, local: localOf(wanted, c.dated) }; delete old.offset;
  return { suggestion: { id, kind: "offer_rest_time", resolves: [issue.id], affected: { items: [], members: p.who, days: [label] }, before: { start: old, end: { ...old, local: localOf(wanted + size, c.dated) } }, after: { start, end }, text: `${named(c, clash)} stays as it is. There is ${lasting(size)} free from ${clockText(t)} on ${dayText(label)}, between two plans.`, facts: [...items, p.id].sort(), checked: ["the plans before and after it", "supplied travel times"], stillToConfirm: ["Whether that time suits the people who asked for it"], reversible: true, needs: "customer_approval" },
    ask: { id: "ACCEPT:" + id, prompt: `Would a ${word} from ${clockText(t)} on ${dayText(label)} work instead?`, reason: "That time is free, and no booking has to change." } };
}
