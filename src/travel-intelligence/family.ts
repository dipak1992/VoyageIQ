// Applies needs the customer stated. No medical, developmental or safety threshold lives here.
import type { TripInputData } from "@/types/trip";
import { hasNepalEvidence, nepalClarification, savedNepalRoute } from "@/lib/nepal/identity";
import { generateNepalItinerary } from "@/lib/nepal/itinerary";
import { NepalSelectionError, requestLimits } from "@/lib/nepal/safety";
import { recommendTrek, type Trek } from "@/lib/nepal/treks";
import type { DateLabel, Strength, Suitability, TripPlan } from "./contracts";
import { together } from "./group";
import { issue, tidy, type Issue, type IssueClass } from "./issues";
import { clocked, active, nodeName, verifiedBy, zoned } from "./journey";
import { askProvider, blocks, confirmed } from "./schedule";
import { clockText, gap, labelOf, parse, shiftLabel } from "./time";

/** Activities a day before the app already calls a plan busy. Copied from the existing feasibility check. */
export const paceLimit = { relaxed: 2, moderate: 4, packed: 6 } as const;
const kind = (s: Strength): IssueClass => s === "must" ? "confirmed_conflict" : "soft_preference";
const level = (s: Strength) => s === "must" ? "important" as const : "advisory" as const;

export type Restriction = {
  /** "review": wrong or unclear country, or needs the Nepal planner cannot check. No budget answer is shown. */
  state: "none" | "notice" | "review";
  message?: string;
};
/** Nepal terms in a text: the shortest runs of words that the existing recognition accepts. */
function nepalTerms(text: string[]): string[] {
  const found: [number, number][] = [];
  for (let size = 1; size <= 5; size++) for (let i = 0; i + size <= text.length; i++)
    if (!found.some(([a, b]) => a >= i && b <= i + size) && hasNepalEvidence(text.slice(i, i + size).join(" "))) found.push([i, i + size]);
  return found.map(([a, b]) => text.slice(a, b).join(" "));
}
const words = (t: string) => t.normalize("NFKD").toLowerCase().replace(/[\p{M}\p{Cf}]/gu, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** True when text names a different catalogue route, or a Nepal place that the accepted route's own entry does not mention. */
function leavesRoute(trek: Trek, value: string) {
  const terms = nepalTerms(words(value));
  if (!terms.length && !hasNepalEvidence(value)) return false;
  const named = savedNepalRoute(value, value, "Nepal", []);
  if (named?.trek ? named.trek.id !== trek.id : named?.warnings[0] === nepalClarification) return true;
  const own = ["Nepal", "NP", "NPL", "नेपाल", "Kathmandu", "Pokhara", trek.name, trek.id, trek.region, trek.description, ...trek.highlights].map(t => ` ${words(t).join(" ")} `);
  // An entry may mention another route only to compare itself, so a named route never counts as its own.
  const other = (t: string) => { const id = savedNepalRoute(t, t, "Nepal", [])?.trek?.id; return id !== undefined && id !== trek.id; };
  return !terms.length || terms.some(t => other(t) || !own.some(o => o.includes(` ${t} `)));
}
/** The planner's own wording for the accepted route, which may mention a neighbouring area. Only an exact copy counts. */
function plannerText(input: TripInputData, trek: Trek): Set<string> {
  try { return new Set(generateNepalItinerary(input, trek).flatMap(d => [d.theme, d.summary, ...d.items.flatMap(i => [i.title, i.description, i.tip, i.location])]).flatMap(t => t ? [t.trim()] : [])); } catch { return new Set(); }
}
/** The saved trip with every need, booking and time the plan adds, so the existing limits see all of them. */
export function withPlan(input: TripInputData, { party, trip, bookings, activities, legs, stays, transfers, transferAllowance }: TripPlan): TripInputData {
  const c = party.constraints, d = input.details, asks = [...(c.notes ?? []), ...(c.rest?.length || c.meals?.length || c.maxActivityMinutes || c.maxActivitiesPerDay ? ["Daily limits"] : [])];
  const held = bookings.some(b => b.status !== "cancelled") || [...activities, ...stays].some(x => confirmed(x.status));
  return { ...input, ...(/^\d/.test(trip.startOn) ? { departureDate: trip.startOn } : {}), kidAges: [...(input.kidAges ?? []), ...party.childAges], accessibility: [...(input.accessibility ?? []), ...(c.access ?? []).map(a => a.need)],
    details: { ...d, constraints: [...(d?.constraints ?? []), ...asks], infants: Math.max(d?.infants ?? 0, party.infants), restMinutes: d?.restMinutes || c.restMinutesPerDay?.minutes,
      bookings: d?.bookings?.length ? d.bookings : held ? [{ day: 1, start: 0, end: 1 }] : undefined, transitMinutes: d?.transitMinutes ?? transferAllowance?.minutes ?? transfers[0]?.minutes,
      arrivalMinute: d?.arrivalMinute ?? (active(legs).some(l => l.depart || l.arrive) ? 0 : undefined), overnightAfterDays: d?.overnightAfterDays?.length ? d.overnightAfterDays : trip.overnightAfterDays } };
}
/** Uses the existing Nepal recognition and limits unchanged. A different country label never clears it. */
export function nepalRestriction(input: TripInputData, ...places: unknown[]): Restriction {
  const labelled = [input.destinationCountry, input.specificDestination, ...(input.details?.destinations ?? []), ...places];
  if (!hasNepalEvidence(...labelled)) return { state: "none" };
  const limits = requestLimits(input), named = /^(nepal|np)$/i.test(input.destinationCountry?.trim() ?? "");
  if (!named || limits) return { state: "review", message: [nepalClarification, limits].filter(Boolean).join(" ") };
  // The existing planner decides which routes it can check. Anything it refuses is held here too.
  let trek: Trek;
  try { trek = recommendTrek(input); } catch (e) {
    if (!(e instanceof NepalSelectionError)) throw e;
    return { state: "review", message: `${nepalClarification} ${e.message}` };
  }
  // Accepting one route says nothing about another one named in the plan.
  const planner = plannerText(input, trek);
  if (labelled.some(t => typeof t === "string" && !planner.has(t.trim()) && leavesRoute(trek, t))) return { state: "review", message: nepalClarification };
  return { state: "notice", message: nepalClarification };
}

export function checkParty(raw: TripPlan): Issue[] {
  const plan = clocked(raw);
  const issues: Issue[] = [], { party } = plan, c = party.constraints;
  const say = (...a: Parameters<typeof issue>) => { issues.push(issue(...a)); };
  if (party.children > party.childAges.length) say("CHILD_AGES_MISSING", "missing_information", [], "Some child ages are missing, and they can change prices and rules.", { severity: "advisory", facts: { children: party.children, ages: party.childAges.length } });
  if (c.notes?.length) say("CUSTOMER_NOTES", "missing_information", [], `Check the plan against your notes: ${c.notes.join("; ")}.`, { severity: "advisory", needsInput: false });

  const live = plan.activities.filter(a => a.status !== "cancelled");
  for (const { need, strength } of c.access ?? []) {
    // Where the group sleeps and how it travels matter as much as what it visits.
    type Part = { id: string; title: string; bookingId?: string; suitability?: Suitability[]; who?: string[] };
    const booked = plan.bookings.filter(b => b.status !== "cancelled");
    const planned: Part[] = [...live.filter(a => a.kind === "activity" || a.suitability?.length || (a.kind === "meal" && a.place?.precision === "venue")),
      ...plan.stays.filter(s => s.status !== "cancelled").map(s => ({ ...s, title: "your stay" })), ...active(plan.legs).map(l => ({ ...l, title: `travel from ${nodeName(plan, l.from)} to ${nodeName(plan, l.to)}` }))];
    // An itinerary entry answers for its booking and carries the booking's evidence too.
    const relevant: Part[] = [...planned.map(p => ({ ...p, suitability: [...(p.suitability ?? []), ...(booked.find(b => b.id === p.bookingId)?.suitability ?? [])] })),
      ...booked.filter(b => !planned.some(x => x.bookingId === b.id)).map(b => ({ id: b.id, suitability: b.suitability, who: b.who, title: b.label ?? "your reservation" }))];
    /** When verified sources disagree, the one that says no counts. */
    const answer = (a: Part) => {
      const found = (a.suitability ?? []).filter(x => x.need.trim().toLowerCase() === need.trim().toLowerCase() && verifiedBy(plan, x.evidenceId));
      return found.find(x => !x.meets) ?? found[0];
    };
    for (const a of relevant) { const s = answer(a); // Nobody said whose need it is, so an item for part of the group may not concern that person.
      const who = a.who ?? booked.find(b => b.id === a.bookingId)?.who, part = !!who && who.length < party.adults + party.children + party.infants;
      if (s && !s.meets) say("ACCESS_NOT_MET", part && strength === "must" ? "potential_conflict" : kind(strength), [a.id, need], `${a.title} does not meet your need for ${need}.`, { severity: strength === "must" ? "blocking" : "advisory", evidence: [s.evidenceId] }); }
    const open = relevant.filter(a => !answer(a));
    if (!relevant.length) say("ACCESS_UNVERIFIED", "missing_information", [need], `Nothing has been checked for ${need} yet.`, { severity: strength === "must" ? "important" : "advisory", needsInput: false, facts: { need, places: 0 } });
    if (open.length) say("ACCESS_UNVERIFIED", "missing_information", [need, ...open.map(a => a.id)], `We can't confirm ${need} for ${open.length === 1 ? open[0].title : open.length + " places"}.`, { severity: strength === "must" ? "important" : "advisory", needsInput: false, facts: { need, places: open.length } });
  }
  // A booking counts too, unless its itinerary entry already gives the time.
  const visits = [...live.map(a => { const b = !a.start && !a.end && !a.durationMinutes ? plan.bookings.find(x => x.id === a.bookingId && x.status !== "cancelled") : undefined; return b ? { ...a, start: b.start, end: b.end } : a; }),
    ...plan.bookings.filter(b => b.type === "activity" && b.status !== "cancelled" && !live.some(a => a.bookingId === b.id)).map(b => ({ id: b.id, title: b.label ?? "Your reservation", kind: "activity", start: b.start, end: b.end, stopId: b.stopId ?? "", durationMinutes: undefined }))];
  if (c.maxActivityMinutes) for (const a of visits) {
    const g = a.start && a.end ? gap({ at: zoned(plan, a.start, a.stopId), node: a.stopId }, { at: zoned(plan, a.end, a.stopId), node: a.stopId }) : null, n = g?.exact ? g.min : a.durationMinutes;
    if (a.kind === "activity" && n && n > c.maxActivityMinutes.minutes) say("ACTIVITY_TOO_LONG", kind(c.maxActivityMinutes.strength), [a.id], `${a.title} lasts ${n} minutes, longer than the ${c.maxActivityMinutes.minutes} you asked for.`, { severity: level(c.maxActivityMinutes.strength), facts: { minutes: n, limit: c.maxActivityMinutes.minutes } });
  }

  /* Day by day, in local time. An item that runs past midnight counts on both days. */
  type Slot = { id: string; name: string; start: number; end: number; kind: string; meal: boolean; who?: string[] };
  const days = new Map<DateLabel, Slot[]>(), moments = new Map<DateLabel, { id: string; name: string; at: number; open: "start" | "end"; who?: string[] }[]>(), all = blocks(plan);
  for (const b of all) {
    const s = parse(b.start.at), e = parse(b.end.at);
    if (!s || !e || s.dated !== e.dated) continue;
    if (b.open) { if (b.kind !== "rest") moments.set(s.on, [...(moments.get(s.on) ?? []), { id: b.id, name: b.name, at: s.minute, open: b.open, who: b.who }]); continue; }
    const meal = live.some(a => (a.id === b.id || (a.bookingId === b.id && b.kind === "booking")) && a.kind === "meal") || plan.bookings.some(x => x.id === b.id && x.type === "restaurant");
    const put = (on: DateLabel, start: number, end: number) => { if (end > start) days.set(on, [...(days.get(on) ?? []), { id: b.id, name: b.name, start, end, kind: b.kind, meal, who: b.who }]); };
    // Across the date line the clock runs backwards, so the days in the air cannot be laid out.
    if (e.day < s.day) continue;
    if (s.day === e.day) put(s.on, s.minute, e.minute);
    else { put(s.on, s.minute, 1440); for (let n = 1; n < Math.min(e.day - s.day, 60); n++) put(shiftLabel(s.on, n), 0, 1440); put(e.on, 0, e.minute); }
  }
  // Entries with a day but no full time still count toward a busy day.
  const listed = new Map<DateLabel, Set<string>>(), count = (on: DateLabel, id: string) => { listed.set(on, (listed.get(on) ?? new Set()).add(id)); };
  for (const [on, slots] of days) for (const s of slots) if (s.kind !== "rest" && s.kind !== "leg" && !s.meal && live.find(a => a.id === s.id)?.kind !== "transport") count(on, s.id);
  for (const a of live) if (a.kind === "activity" && !all.some(b => !b.open && (b.id === a.id || b.id === a.bookingId))) { const on = a.on ?? (a.start && labelOf(a.start)); if (on) count(on, a.id); }
  // "10 PM to 6 AM" is the end of one day and the start of the next.
  const pieces = (w: { start: number; end: number }) => w.end > w.start ? [[w.start, w.end]] : [[w.start, 1440], [0, w.end]];
  for (const on of new Set([...days.keys(), ...moments.keys(), ...listed.keys()])) {
    const slots = days.get(on) ?? [], busy = slots.filter(s => s.kind !== "rest"), company = (a?: string[], b?: string[]) => together(party, a, b);
    /** A need of one traveler is not broken by a plan for the others. When who takes part is unclear, it may be. */
    const strict = (s: Strength, a?: string[], b?: string[]): IssueClass => company(a, b) === "unknown" && s === "must" ? "potential_conflict" : kind(s);
    for (const w of c.rest ?? []) for (const m of moments.get(on) ?? []) if (company(m.who, w.who) !== "apart" && pieces(w).some(([from, to]) => m.open === "end" ? m.at >= from && m.at < to : m.at > from && m.at <= to))
      say("REST_OVERLAP", strict(w.strength, m.who, w.who), [m.id, w.id, on], `${m.name} ${m.open === "end" ? "starts" : "ends"} during the ${w.label ?? "rest"} time you asked for.`, { severity: level(w.strength), facts: { on } });
    for (const w of c.rest ?? []) for (const s of busy) {
      const n = pieces(w).reduce((sum, [from, to]) => sum + Math.max(0, Math.min(s.end, to) - Math.max(s.start, from)), 0);
      if (n > 0 && company(s.who, w.who) !== "apart") say("REST_OVERLAP", strict(w.strength, s.who, w.who), [s.id, w.id, on], `${s.name} overlaps the ${w.label ?? "rest"} time you asked for by ${n} minutes.`, { severity: level(w.strength), facts: { minutes: n, on } });
    }
    // Daily totals describe one group. Once people split up, they are true for nobody.
    if ((party.split && slots.length) || slots.some(s => s.who && company(s.who, party.members?.map(m => m.id)) !== "unknown" && s.who.length < (party.members?.length ?? 0))) {
      if (c.meals?.length || c.restMinutesPerDay || c.maxActivitiesPerDay || c.pace) say("GROUP_SPLIT_UNSUPPORTED", "missing_information", [on], "The group splits up on this day, so meal, rest and pace limits can't be checked.", { severity: "advisory", needsInput: false, facts: { on } });
      continue;
    }
    if (slots.length) for (const raw of c.meals ?? []) {
      const w = raw.end > raw.start ? raw : { ...raw, end: 1440 };
      if (slots.some(s => s.meal && s.start < w.end && s.end > w.start)) continue;
      let free = 0, at = w.start;
      for (const s of busy.slice().sort((a, b) => a.start - b.start)) { free = Math.max(free, Math.min(s.start, w.end) - at); at = Math.max(at, s.end); }
      free = Math.max(free, w.end - at);
      if (free <= 0) say("MEAL_WINDOW_BUSY", kind(w.strength), [w.id, on], `No free time remains for ${w.label ?? "a meal"} between ${clockText(w.start)} and ${clockText(w.end)}.`, { severity: level(w.strength), facts: { on } });
    }
    const total = listed.get(on)?.size ?? 0, chosen = c.maxActivitiesPerDay, limit = chosen?.count ?? (c.pace ? paceLimit[c.pace] : undefined);
    if (limit !== undefined && total > limit) say("DAY_TOO_FULL", kind(chosen?.strength ?? "prefer"), [on], chosen
      ? `This day has ${total} activities, more than the ${limit} you asked for.` : `This day has ${total} activities, which is busy for a ${c.pace} pace.`, { severity: level(chosen?.strength ?? "prefer"), facts: { on, count: total, limit } });
    if (c.restMinutesPerDay) {
      // Reserved rest, or one unbroken gap between plans, counts. Time before the first or after the last plan does not.
      const rest = slots.filter(s => s.kind === "rest").reduce((n, s) => n + s.end - s.start, 0);
      let longest = 0, until = -1;
      for (const s of busy.slice().sort((a, b) => a.start - b.start)) { if (until >= 0) longest = Math.max(longest, s.start - until); until = Math.max(until, s.end); }
      const { minutes, strength } = c.restMinutesPerDay, has = Math.max(rest, longest);
      if (busy.length > 1 && has < minutes) say("REST_SHORT", kind(strength), [on], `This day keeps ${has} minutes free in one stretch or as rest. You asked for ${minutes}.`, { severity: level(strength), facts: { on, has, wanted: minutes } });
    }
  }
  return askProvider(tidy(issues), plan);
}
