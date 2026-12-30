// Runs every check of this module on one plan. It is used for the trip, and again for each change before it is proposed.
import type { TripPlan } from "@/travel-intelligence";
import type { RouteAssessment } from "@/travel-routing";
import type { Preference, SupplierFact } from "./contracts";
import { dayOf } from "./clock";
import { access, accompanied, countUnclear, partyAsk, rooms, tickets } from "./fit";
import { activityCount, breaks, continuous } from "./pace";
import { crowd } from "./people";
import { readProfile, readSupplier, type Pref } from "./read";
import { loosen } from "./gaps";
import { Report } from "./report";
import { build } from "./timeline";
import { dayHours, mealWindow, onClock, restWindow, sources, States, type Context } from "./windows";

export type Checked = { context: Context; profile: ReturnType<typeof readProfile>; timeline: ReturnType<typeof sources> };
export function check(plan: TripPlan, route: RouteAssessment, preferences: readonly Preference[], supplied: readonly SupplierFact[] | undefined, now: string): Checked {
  const who = crowd(plan, route), { items, rides, dated } = build(plan, who, route, now), profile = readProfile(plan, preferences), facts = readSupplier(plan, supplied), report = new Report(dated);
  const context: Context = { plan, crowd: who, items, rides, dated, first: dayOf(plan.trip.startOn)!.day, last: dayOf(plan.trip.endOn)!.day, prefs: profile.prefs, refused: profile.refused, facts, now, report, states: new States() }, timeline = sources(context);
  const run: { [K in Pref["kind"]]?: (p: Extract<Pref, { kind: K }>) => void } = {
    rest_window: p => restWindow(context, timeline, p), meal_window: p => mealWindow(context, timeline, p), earliest_start: p => dayHours(context, timeline, p), latest_finish: p => dayHours(context, timeline, p),
    breaks: p => breaks(context, p), pace: p => activityCount(context, p), max_activities: p => activityCount(context, p), max_continuous: p => continuous(context, p), access: p => access(context, p), accompanied: p => accompanied(context, p),
  };
  for (const stated of context.prefs) { const p = onClock(context, stated); (run[p.kind] as ((p: Pref) => void) | undefined)?.(p); loosen(context, p); }
  rooms(context); tickets(context); unclear(context); partyCount(context);
  return { context, profile, timeline };
}
/** A request that can't be read or that contradicts another one is asked about. It is never dropped in silence. */
function unclear(c: Context) {
  for (const r of c.refused) c.report.add({ key: `PREFERENCE_UNCLEAR:${r.id}`, code: "PREFERENCE_UNCLEAR", certainty: "unknown", ...(r.essential ? {} : { pref: { id: r.id, strength: "optional" } as Pref }), text: "One of the requests on record couldn't be used, so nothing was checked against it.", impact: "What you asked for may be missing from this answer.", facts: [r.reason], asks: [{ id: "PREFERENCE:" + r.id, prompt: "Can you tell us again what you would like here, and for whom?", reason: "The request on record is unclear." }] });
  const pairs = new Map<string, Pref[]>();
  for (const p of c.prefs) if (p.contested) { const k = `${p.kind}+${p.who.join("+")}`; pairs.set(k, [...(pairs.get(k) ?? []), p]); }
  for (const [k, ps] of pairs) c.report.add({ key: `PREFERENCE_UNCLEAR:${k}`, code: "PREFERENCE_UNCLEAR", certainty: "unknown", pref: ps.find(p => p.strength === "essential") ?? ps[0], members: ps[0].who, text: "Your trip holds two different answers for the same request.", impact: "Both were checked, and neither is treated as certain.", facts: ps.map(p => p.id).sort(), asks: [{ id: "WHICH:" + ps.map(p => p.id).sort()[0], prompt: "You gave two different answers for this. Which one should we use?", reason: "The saved trip and a newer choice disagree." }] });
}
function partyCount(c: Context) {
  if (countUnclear(c)) c.report.add({ key: "PARTY_COUNT_UNCLEAR", code: "PARTY_COUNT_UNCLEAR", certainty: "unknown", text: "The number of travelers doesn't match the list of travelers.", impact: "Rooms and tickets can't be relied on until this is settled.", asks: [partyAsk] });
}
