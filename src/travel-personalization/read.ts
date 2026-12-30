// Decides what may be used. Every input has to belong to the same trip and revision, and a stated need is never dropped without saying so.
import { paceLimit, type Evidence, type Party, type TripPlan } from "@/travel-intelligence";
import { accessKinds, limits, preferenceKinds, PROFILE_VERSION, SUPPLIER_VERSION, type AssessPreferencesInput, type Preference, type PreferenceKind, type PreferenceValue, type SupplierFact } from "./contracts";
import { dayOf, realZone } from "./clock";

export const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown): x is string => typeof x === "string" && !!x.trim() && x.length <= 120;
const stamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/;
export const instant = (x: unknown): number | null => { const ms = typeof x === "string" && stamp.test(x) ? Date.parse(x) : NaN; return Number.isFinite(ms) ? ms : null; };
/** Stands for the whole group when the plan lists no travelers. */
export const GROUP = "group";
export const live = <T extends { status: string }>(all: T[]) => all.filter(x => x.status !== "cancelled");
export const people = (party: Party) => party.members?.length ? party.members.map(m => m.id).sort() : [GROUP];

/** Why the inputs cannot be used together, or null. */
export function mismatch(input: AssessPreferencesInput): string | null {
  if (!object(input)) return "input_shape";
  const { plan, preferences, decision, route, combined, protection, supplier, now } = input;
  if (instant(now) === null) return "now_invalid";
  if (!object(plan) || plan.version !== "st4a.2" || !object(plan.trip) || !object(plan.party) || !object(plan.party.constraints) || ![plan.trip.stops, plan.legs, plan.stays, plan.activities, plan.bookings, plan.transfers, plan.evidence].every(x => Array.isArray(x) && x.every(object))) return "plan_unreadable";
  const { id, revision } = plan.trip;
  if (!text(id) || !text(revision)) return "revision_missing";
  const same = (x: unknown) => object(x) && x.tripId === id && x.revision === revision;
  if (!object(preferences) || preferences.version !== PROFILE_VERSION || !Array.isArray(preferences.preferences) || preferences.preferences.length > limits.preferences || (preferences.settled !== undefined && !(Array.isArray(preferences.settled) && preferences.settled.every(text)))) return "preferences_unreadable";
  if (!same(preferences)) return "preferences_for_another_revision";
  if (!object(decision) || decision.version !== "st4a.2" || !object(decision.schedule) || !object(decision.party) || !object(decision.restriction) || !object(decision.questions)) return "decision_unreadable";
  if (!same(decision)) return "decision_for_another_revision";
  if (!object(route) || route.version !== "st4c.assessment.v1" || !Array.isArray(route.legs) || !Array.isArray(route.items)) return "route_unreadable";
  // An unreadable plan has a route result with no revision. It is refused here for that reason, not as stale.
  if (route.status === "invalid_input") return "plan_unreadable";
  if (!same(route)) return "route_for_another_revision";
  if (!object(combined) || !object(combined.value) || !Array.isArray(combined.value.holds) || !Array.isArray(combined.value.issues)) return "combined_unreadable";
  if (!same(combined)) return "combined_for_another_revision";
  if (protection !== undefined && (!object(protection) || !object(protection.value) || typeof protection.value.ok !== "boolean")) return "protection_unreadable";
  if (protection !== undefined && !same(protection)) return "protection_for_another_revision";
  if (supplier !== undefined && (!object(supplier) || supplier.version !== SUPPLIER_VERSION || !Array.isArray(supplier.facts) || supplier.facts.length > limits.facts)) return "supplier_unreadable";
  if (supplier !== undefined && !same(supplier)) return "supplier_for_another_revision";
  const at = instant(now)!;
  if ([decision.assessedAt, route.assessedAt].some(x => { const ms = instant(x); return ms === null || ms > at; })) return "assessed_after_now";
  // A result can carry the right name and still come from another version of the plan. Then its journeys or findings are not these.
  if (route.legs.map(l => l.id).sort().join("\n") !== live(plan.legs).map(l => l.id).sort().join("\n")) return "route_for_another_plan";
  const items = new Set([...plan.activities, ...plan.bookings].map(x => x.id));
  if (route.items.some(i => !items.has(i.id))) return "route_for_another_plan";
  const base = new Set([...decision.schedule.issues, ...decision.party.issues].map(i => i.id)), own = new Set([...route.conflicts, ...route.possible, ...route.questions, ...route.unsupported].map(f => f.id));
  if (combined.value.issues.some(i => i.baseline.some(k => !base.has(k)) || i.route.some(k => !own.has(k)))) return "combined_from_other_results";
  /* The combined result has to speak for everything the two results found. Otherwise a known clash would vanish here. */
  if ((combined.value.status === "held") !== combined.value.holds.length > 0) return "combined_from_other_results";
  if (!combined.value.holds.includes("nepal_review")) {
    const told = new Set([...combined.value.issues.flatMap(i => [...i.baseline, ...i.route]), ...(Array.isArray(combined.value.answered) ? combined.value.answered : [])]);
    if ([...decision.schedule.issues, ...decision.party.issues].some(i => i.code !== "NEPAL_REVIEW" && i.class !== "verified" && i.class !== "soft_preference" && !told.has(i.id))) return "combined_from_other_results";
    if ([...route.conflicts, ...route.possible, ...route.questions, ...route.unsupported].some(f => f.code !== "RESTRICTED_PLACE" && !told.has(f.id))) return "combined_from_other_results";
  }
  return null;
}

export type Pref = { id: string; who: string[]; everyone: boolean; strength: "essential" | "optional" | "unknown"; source: "customer" | "trip"; zone?: string;
  /** The saved trip and the newer choice disagree. Nothing is certain until the customer says which one holds. */
  contested: boolean; on: (day: number) => boolean; days?: string } & PreferenceValue;
export type Refused = { id: string; reason: string; kind?: PreferenceKind; essential: boolean };
export type Profile = { prefs: Pref[]; declined: { id: string; kind: PreferenceKind; who: string[] }[]; open: { id: string; kind: PreferenceKind }[]; refused: Refused[] };

const minute = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 1440, whole = (x: unknown, max: number) => Number.isInteger(x) && (x as number) > 0 && (x as number) <= max;
const flag = (x: unknown) => x === undefined || typeof x === "boolean", ids = (x: unknown): x is string[] => Array.isArray(x) && x.length > 0 && x.every(text);
/** Only the listed fields are read. An unknown field makes the record unclear, because it may change the meaning. */
const shapes: Record<PreferenceKind, [string[], (v: Record<string, unknown>) => boolean]> = {
  rest_window: [["start", "end", "as", "onBoard"], v => minute(v.start) && minute(v.end) && v.start !== v.end && flag(v.onBoard) && (v.as === undefined || ["nap", "rest", "break"].includes(v.as as string))],
  meal_window: [["start", "end", "meal", "minutes", "onBoard"], v => minute(v.start) && minute(v.end) && (v.start as number) < (v.end as number) && flag(v.onBoard) && (v.meal === undefined || ["breakfast", "lunch", "dinner"].includes(v.meal as string)) && (v.minutes === undefined || (whole(v.minutes, 1440) && (v.minutes as number) <= (v.end as number) - (v.start as number)))],
  earliest_start: [["minute"], v => minute(v.minute)], latest_finish: [["minute"], v => Number.isInteger(v.minute) && (v.minute as number) >= 240 && (v.minute as number) <= 1800],
  pace: [["pace"], v => typeof v.pace === "string" && Object.hasOwn(paceLimit, v.pace)],
  breaks: [["count", "minutes"], v => whole(v.count, 20) && whole(v.minutes, 720)], max_activities: [["count"], v => Number.isInteger(v.count) && (v.count as number) >= 0 && (v.count as number) <= 50], max_continuous: [["minutes"], v => whole(v.minutes, 1440)],
  access: [["need"], v => (accessKinds as readonly string[]).includes(v.need as string)],
  rooms: [["rooms", "together"], v => (v.rooms !== undefined || v.together !== undefined) && (v.rooms === undefined || whole(v.rooms, 50)) && (v.together === undefined || (Array.isArray(v.together) && v.together.length > 0 && v.together.every(ids)))],
  accompanied: [["by"], v => ids(v.by)], priorities: [["order"], v => Array.isArray(v.order) && v.order.length > 0 && v.order.every(k => preferenceKinds.includes(k as PreferenceKind))],
};
/** One value for one group on one day. Two different ones cannot both be meant. */
const single: PreferenceKind[] = ["earliest_start", "latest_finish", "pace", "breaks", "max_activities", "max_continuous", "rooms", "priorities"];
const say = (x: unknown): string => JSON.stringify(x, (_, v: unknown) => object(v) ? Object.fromEntries(Object.entries(v).filter(([, y]) => y !== undefined).sort(([a], [b]) => a < b ? -1 : 1)) : v);

export function readProfile(plan: TripPlan, list: readonly Preference[]): Profile {
  const all = people(plan.party), known = new Set(plan.party.members?.map(m => m.id)), axis = dayOf(plan.trip.startOn), last = dayOf(plan.trip.endOn), out: Profile = { prefs: [], declined: [], open: [], refused: [] };
  const seen = new Map<string, number>();
  for (const p of list) if (object(p) && text(p.id)) seen.set(p.id as string, (seen.get(p.id as string) ?? 0) + 1);
  for (const [n, raw] of list.entries()) {
    const p = raw as unknown as Record<string, unknown>, id = object(p) && text(p.id) ? p.id : `record-${n + 1}`, kind = object(p) && preferenceKinds.includes(p.kind as PreferenceKind) ? p.kind as PreferenceKind : undefined;
    const refuse = (reason: string) => { out.refused.push({ id, reason, ...(kind ? { kind } : {}), essential: object(p) && p.answer === "stated" && p.strength !== "optional" }); };
    if (!object(p) || !text(p.id) || !kind || p.source !== "customer") { refuse("record_unreadable"); continue; }
    if (seen.get(p.id)! > 1) { refuse("repeated_id"); continue; }
    if (Object.keys(p).some(k => !["id", "kind", "scope", "who", "when", "zone", "source", "answer", "strength", "value"].includes(k))) { refuse("unknown_field"); continue; }
    if (!["stated", "declined", "unknown"].includes(p.answer as string) || !["group", "members"].includes(p.scope as string)) { refuse("record_unreadable"); continue; }
    if (p.scope === "group" ? p.who !== undefined : !ids(p.who)) { refuse("who_unclear"); continue; }
    const who = p.scope === "group" ? all : [...new Set(p.who as string[])].sort();
    if (p.scope === "members" && (!known.size || who.some(m => !known.has(m)))) { refuse(known.size ? "unknown_traveler" : "no_traveler_list"); continue; }
    if (p.answer === "declined") { out.declined.push({ id, kind, who }); continue; }
    if (p.answer === "unknown") { out.open.push({ id, kind }); continue; }
    const value = p.value, [fields, valid] = shapes[kind];
    if (!object(value) || Object.keys(value).some(k => !fields.includes(k)) || !valid(value)) { refuse("value_unreadable"); continue; }
    if (!["essential", "optional", "unknown"].includes(p.strength as string)) { refuse("strength_unreadable"); continue; }
    if (p.zone !== undefined && !(text(p.zone) && realZone(p.zone))) { refuse("zone_unreadable"); continue; }
    const named = kind === "accompanied" ? value.by as string[] : kind === "rooms" ? ((value.together ?? []) as string[][]).flat() : [];
    if (named.some(m => !known.has(m))) { refuse("unknown_traveler"); continue; }
    const when = p.when as { days?: unknown; from?: unknown; to?: unknown } | undefined;
    if (when !== undefined && (!object(when) || Object.keys(when).some(k => !["days", "from", "to"].includes(k)) || (when.days !== undefined && !ids(when.days)))) { refuse("days_unreadable"); continue; }
    const labels = when ? [...(when.days as string[] | undefined ?? []), ...[when.from, when.to].filter(x => x !== undefined)] : [], read = labels.map(dayOf);
    if (read.some(d => !d)) { refuse("days_unreadable"); continue; }
    if (read.some(d => d!.dated !== axis?.dated)) { refuse("mixed_dates"); continue; }
    const days = when?.days ? new Set((when.days as string[]).map(d => dayOf(d)!.day)) : null, from = when?.from === undefined ? -Infinity : dayOf(when.from)!.day, to = when?.to === undefined ? Infinity : dayOf(when.to)!.day, on = (d: number) => (!days || days.has(d)) && d >= from && d <= to;
    // Two days on either side leave room for travel across the date line.
    const span = axis && last ? Array.from({ length: last.day - axis.day + 5 }, (_, i) => axis.day - 2 + i) : [];
    if (when && span.length && !span.some(on)) { refuse("outside_trip"); continue; }
    out.prefs.push({ id, kind, value, who, everyone: who.length === all.length, strength: p.strength, source: "customer", contested: false, on, ...(when && span.some(d => !on(d)) ? { days: span.filter(on).join() } : {}), ...(p.zone ? { zone: p.zone } : {}) } as Pref);
  }
  merge(plan, out, all);
  out.prefs.sort((a, b) => a.id < b.id ? -1 : 1); out.refused.sort((a, b) => a.id < b.id ? -1 : 1);
  return out;
}
/** Needs already in the saved trip. They are read where they are, not copied, so there is one record of each. */
function merge(plan: TripPlan, out: Profile, all: string[]) {
  const c = plan.party.constraints, known = new Set(plan.party.members?.map(m => m.id)), always = () => true, strength = (s: string) => s === "must" ? "essential" as const : "optional" as const;
  const add = (id: string, s: string, value: PreferenceValue, who?: string[]) => {
    if (who && (!who.length || who.some(m => !known.has(m)))) { out.refused.push({ id, reason: "unknown_traveler", kind: value.kind, essential: s === "must" }); return; }
    const own: Pref = { id, who: who ? [...new Set(who)].sort() : all, everyone: !who || new Set(who).size === all.length, strength: strength(s), source: "trip", contested: false, on: always, ...value };
    const group = own.who.join(), alike = (p: { id: string; kind: PreferenceKind; who: string[] }) => p.kind === own.kind && (p.id === own.id || (single.includes(own.kind) && p.who.join() === group));
    // The same request twice is one request, and the stronger of the two counts.
    const same = out.prefs.find(p => p.source === "customer" && p.kind === own.kind && !p.days && !p.zone && p.who.join() === group && core(p) === core(own));
    if (same) { if (own.strength === "essential") same.strength = "essential"; return; }
    const twin = out.prefs.find(p => p.source === "customer" && alike(p));
    // A newer choice never quietly replaces a need the trip already holds.
    if (twin || out.declined.some(p => alike(p) || (p.kind === own.kind && p.who.join() === group))) { own.contested = true; if (twin) twin.contested = true; }
    // Two records may not share a name.
    out.prefs.push(twin?.id === own.id ? { ...own, id: "trip:" + own.id } : own);
  };
  for (const w of c.rest ?? []) add(w.id, w.strength, { kind: "rest_window", value: { start: w.start, end: w.end } }, w.who);
  for (const w of c.meals ?? []) add(w.id, w.strength, { kind: "meal_window", value: { start: w.start, end: w.end > w.start ? w.end : 1440 } }, w.who);
  if (c.restMinutesPerDay) add("trip:rest_minutes", c.restMinutesPerDay.strength, { kind: "breaks", value: { count: 1, minutes: c.restMinutesPerDay.minutes } });
  if (c.maxActivitiesPerDay) add("trip:max_activities", c.maxActivitiesPerDay.strength, { kind: "max_activities", value: { count: c.maxActivitiesPerDay.count } });
  // The saved pace is left out. The planner always fills one in, so nobody can tell whether the customer chose it. The existing engine still looks at it.
  for (const a of c.access ?? []) add("trip:access:" + needKey(a.need), a.strength, { kind: "access", value: { need: a.need } });
  // The same people cannot have two different limits for the same days.
  for (const a of out.prefs) for (const b of out.prefs) if (a !== b && a.source === "customer" && b.source === "customer" && a.kind === b.kind && single.includes(a.kind) && a.who.join() === b.who.join() && a.days === b.days && say(a.value) !== say(b.value)) a.contested = true;
}
/** What a request asks for, without the details a saved trip cannot hold. */
const core = (p: PreferenceValue) => p.kind === "access" ? needKey(p.value.need) : p.kind === "rest_window" || p.kind === "meal_window" ? `${p.value.start}-${p.value.end}` : say(p.value);
/** "Step-free access" and "step_free" are one need. Nothing else is taken to mean the same. */
export const needKey = (need: string) => need.normalize("NFKC").trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/ (access|accessible)$/, "").replace(/ /g, "_");

/* ── Evidence ── */
export type Proof = { state: "current"; evidence: Evidence } | { state: "missing" | "unverified" | "disputed" | "expired" | "other_dates" | "other_place" | "other_group" };
/** What a fact is used for. `names` are the names of the place. `travelers` is given only where the size of the group matters. */
export type Use = { dates?: { from: string; to: string }; names: string[]; travelers?: number };
/** An estimate or an old record stays one, even if somebody marked it as verified. */
const firsthand = ["provider_fact", "provider_quote", "customer_booking", "customer_actual"];
/** "Lisbon, Portugal" names Lisbon. "Portugal" alone names every town there. */
const nameOf = (s: string) => s.split(",")[0].normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** The source covers this place. A country stands for all its towns only when nothing but countries is named: "Kyoto" and "Japan" together mean Kyoto. */
function covers(plan: TripPlan, places: string[], names: string[]) {
  const said = places.map(nameOf), here = names.map(nameOf), lands = new Set(plan.trip.stops.map(s => nameOf(s.country)));
  const cities = new Set(plan.trip.stops.filter(s => nameOf(s.name) === nameOf(s.country)).map(s => nameOf(s.name)));
  return here.some(n => n && said.includes(n) && (cities.has(n) || !lands.has(n) || said.every(x => lands.has(x))));
}
/** A fact counts only with a verified, first-hand source that covers this place, these dates and this group, and has not run out. */
export function proofOf(plan: TripPlan, id: string | undefined, now: string, use: Use): Proof {
  const e = plan.evidence.find(x => x.id === id);
  if (!e) return { state: "missing" };
  if (e.verification === "conflicting") return { state: "disputed" };
  if (e.verification !== "verified" || !firsthand.includes(e.source)) return { state: "unverified" };
  if (e.expiresAt !== undefined && !((instant(e.expiresAt) ?? -Infinity) > instant(now)!)) return { state: "expired" };
  if (e.places?.length && !covers(plan, e.places, use.names)) return { state: "other_place" };
  if (e.party && use.travelers !== undefined && e.party.travelers !== use.travelers) return { state: "other_group" };
  if (e.travelDates) {
    // Without a day of its own, a plan can fall anywhere in the trip.
    const dates = use.dates ?? { from: plan.trip.startOn, to: plan.trip.endOn }, [a, b, x, y] = [e.travelDates.from, e.travelDates.to, dates.from, dates.to].map(dayOf);
    if (!a || !b || !x || !y || a.dated !== x.dated || x.day < a.day || y.day > b.day) return { state: "other_dates" };
  }
  return { state: "current", evidence: e };
}
export type Facts = { of: (item: string) => SupplierFact[]; refused: Refused[] };
export function readSupplier(plan: TripPlan, facts: readonly SupplierFact[] | undefined): Facts {
  const targets = new Set([...plan.activities, ...plan.bookings, ...plan.stays, ...plan.legs].map(x => x.id)), good = new Map<string, SupplierFact[]>(), refused: Refused[] = [], times = new Map<string, number>();
  for (const f of facts ?? []) if (object(f) && text(f.id)) times.set(f.id, (times.get(f.id) ?? 0) + 1);
  const amount = (x: unknown, max = 1000) => x === undefined || (Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max);
  const valid: Record<string, [string[], (f: Record<string, unknown>) => boolean]> = {
    occupancy: [["maxGuestsPerRoom", "infantsCount"], f => amount(f.maxGuestsPerRoom, 50) && f.maxGuestsPerRoom !== 0 && flag(f.infantsCount)],
    admission: [["minAge", "maxAge", "ticketFromAge"], f => amount(f.minAge, 130) && amount(f.maxAge, 130) && amount(f.ticketFromAge, 130) && !((f.minAge as number) > (f.maxAge as number))],
    price_scope: [["travelers", "rooms", "taxes"], f => amount(f.travelers) && amount(f.rooms) && (f.taxes === undefined || f.taxes === "included" || f.taxes === "not_included")],
  };
  for (const [n, raw] of (facts ?? []).entries()) {
    const f = raw as unknown as Record<string, unknown>, id = object(f) && text(f.id) ? f.id : `fact-${n + 1}`, shape = object(f) && typeof f.kind === "string" && Object.hasOwn(valid, f.kind) ? valid[f.kind] : undefined;
    const reason = !object(f) || !text(f.id) || !text(f.appliesTo) || !text(f.evidenceId) || !shape || Object.keys(f).some(k => !["id", "appliesTo", "evidenceId", "kind", ...shape[0]].includes(k)) || !shape[1](f) ? "fact_unreadable" : times.get(f.id)! > 1 ? "repeated_id" : !targets.has(f.appliesTo) ? "unknown_item" : "";
    if (reason) { refused.push({ id, reason, essential: false }); continue; }
    good.set(raw.appliesTo, [...(good.get(raw.appliesTo) ?? []), raw]);
  }
  return { of: item => good.get(item) ?? [], refused: refused.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : a.reason < b.reason ? -1 : a.reason > b.reason ? 1 : 0) };
}
