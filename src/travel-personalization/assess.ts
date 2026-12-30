// Puts everything together: what stands from the existing engines, what this module found, one question and what may be proposed.
import type { Question } from "@/travel-intelligence";
import { type AssessPreferencesInput, PREFERENCES_VERSION, type PersonalQuestion, type PreferenceAssessment } from "./contracts";
import { check } from "./check";
import { loads } from "./pace";
import { mismatch, object } from "./read";
import { order, question, type Ask, type Found } from "./report";
import { suggest } from "./suggest";

/** Never changes its input, reads no clock and keeps nothing. */
export function assessPreferences(input: AssessPreferencesInput): PreferenceAssessment {
  let reason: string | null;
  try { reason = mismatch(input); } catch { reason = "input_shape"; }
  if (reason) return refuse(input, reason);
  try { return assess(input); } catch { return refuse(input, "plan_unreadable"); }
}
const label = (x: unknown) => typeof x === "string" && x.length <= 120 ? x : "";
/** Nothing is checked when the inputs do not belong together, and the reason is stated. */
function refuse(input: unknown, reason: string): PreferenceAssessment {
  const i = object(input) ? input : {}, trip = object(i.plan) && object(i.plan.trip) ? i.plan.trip : {}, text = "These results belong to another trip or version, or can't be read, so nothing was checked.";
  return { version: PREFERENCES_VERSION, tripId: label(trip.id), revision: label(trip.revision), assessedAt: label(i.now), status: "invalid_input", upstream: { holds: [], status: "not_checked", financial: "NOT_CHECKED", disputedCosts: false, conflicts: [], route: "not_checked", connections: "not_checked" },
    issues: [{ id: "INPUT_REFUSED", code: "INPUT_REFUSED", class: "missing_information", severity: "blocking", certainty: "unknown", priority: 1, affected: { items: [], legs: [], stays: [], members: [], days: [] }, text, impact: "Nothing about this trip is confirmed or ruled out.", times: [], basis: { facts: [reason], evidence: [] }, upstream: [] }],
    nextQuestion: null, questions: [], suggestions: [], withheld: [], repricing: [], days: [], group: [], coverage: { preferences: [], checks: [] }, refused: [{ id: "input", reason }] };
}

const urgent = ["conflict", "budget", "main_cost", "rooms", "price_check"], disputes = ["PRICE_CONFLICT", "PRICE_NOT_IN_TOTAL", "PRICE_CANCELLED", "PRICE_CANCELLATION_UNPROVEN"];
/** Wording from the existing engine that is built from fixed sentences. The rest can repeat a private title or note, so it is replaced. */
const fixedWording = /^(BUDGET|CONFIRM|PARTY|NIGHTS|COST:|ROOMS|CHECK:|INCLUDE:|TIMES:|TRANSPORT:|RETURN|STAY|WHO:|LOCATION)/, fixedReason = /^(BUDGET|CONFIRM|PARTY|COST:|ROOMS|TRANSPORT:|LOCATION|NIGHTS)/;
function passOn(q: Question): PersonalQuestion {
  return { id: q.id, from: "existing_engine", affected: q.affected, settles: [], prompt: fixedWording.test(q.id) ? q.prompt : "One plan in your trip needs a detail checked. Can you look at its time and place?", reason: fixedReason.test(q.id) ? q.reason : "The trip check needs this first." };
}

function assess(input: AssessPreferencesInput): PreferenceAssessment {
  const { plan, preferences, decision, route, combined, protection, supplier, now } = input, { context: c, profile } = check(plan, route, preferences.preferences, supplier?.facts, now);
  const settled = new Set(preferences.settled), asked = (q: { id: string }) => settled.has(q.id);
  /* What already stands. It is copied and never weakened. */
  const nepal = decision.restriction.state === "review" || combined.value.holds.includes("nepal_review") || route.unsupported.some(f => f.code === "RESTRICTED_PLACE"), kept = protection?.value;
  const holds = [...new Set<string>([...combined.value.holds, ...(nepal ? ["nepal_review"] : []), ...(kept && !kept.ok ? ["protection_blocked"] : kept?.review?.length ? ["protection_needs_answer"] : [])])].sort();
  // Money already paid that the budget does not count. Nobody here says where it belongs.
  const unmatched = (decision.financial?.paidUnmatched ?? 0) > 0 || (decision.financial?.paidRecorded ?? 0) > (decision.financial?.paid ?? 0);
  const baseline = [...decision.schedule.issues, ...decision.party.issues, ...decision.quality.issues, ...decision.evidence.issues], certain = combined.value.issues.filter(i => i.conclusion === "confirmed_conflict"), connections = route.coverage.checks.find(x => x.check === "connections")?.state ?? "not_checked";
  const upstream: PreferenceAssessment["upstream"] = { holds, status: combined.value.status, financial: decision.financial?.state ?? "NOT_CHECKED", disputedCosts: decision.evidence.issues.some(i => disputes.includes(i.code)) || unmatched, conflicts: certain.map(i => i.key).sort(), route: route.status, connections };
  const base = { version: PREFERENCES_VERSION, tripId: plan.trip.id, revision: plan.trip.revision!, assessedAt: now, upstream } as const, refused = [...profile.refused, ...c.facts.refused].map(({ id, reason }) => ({ id, reason }));
  const states = c.prefs.filter(p => p.kind !== "priorities").map(p => ({ id: p.id, kind: p.kind, ...c.states.read(p.id) })), skipped = profile.refused.flatMap(r => r.kind ? [{ id: r.id, kind: r.kind, state: "not_checked" as const, days: { checked: 0, of: 0 } }] : []);
  if (holds.length) {
    const q = holdQuestion(holds, decision.questions.open);
    return { ...base, status: "held", issues: [], nextQuestion: q, questions: [q], suggestions: [], withheld: [], repricing: [], days: [], group: [], coverage: { preferences: states.map(s => ({ ...s, state: "not_checked" as const, days: { checked: 0, of: s.days.of } })), checks: checks(c, connections, false) }, refused };
  }

  const found = ranked(c.report.issues(baseline), c.prefs), { offers, withheld } = suggest(c, input, found), linked = new Set(found.flatMap(f => f.issue.upstream));
  /* One question for each finding, and only one of all of them is asked next. */
  const own: { q: PersonalQuestion; priority: number }[] = [];
  for (const f of found) {
    const offer = offers.find(o => o.suggestion.resolves.includes(f.issue.id)), need = withheld.find(w => w.issue === f.issue.id)?.ask, unknown: Ask[] = f.issue.strength === "unknown" && f.issue.class !== "missing_information" ? [{ id: "STRENGTH:" + f.issue.preference, prompt: "Is this something you need, or something you would like?", reason: `${f.issue.text} The answer decides how much it matters.` }] : [];
    const ask = [...unknown, ...(offer ? [offer.ask] : []), ...(need ? [need] : []), ...f.asks].find(a => !asked(a));
    if (!ask) continue;
    f.issue.question = ask.prompt;
    const same = own.find(o => o.q.id === ask.id), about = [...f.issue.affected.items, ...f.issue.affected.legs, ...f.issue.affected.stays];
    if (same) { same.q.settles.push(f.issue.id); same.q.affected = [...new Set([...same.q.affected, ...about])].sort(); }
    else own.push({ q: question(ask, about, [f.issue.id]), priority: unknown.includes(ask) ? 4 : f.issue.priority });
  }
  own.sort((a, b) => a.priority - b.priority);
  // "Would you like rest time?" and "How old is each child?" come up only because there are children, so they are not passed on.
  // An age that a supplier's rule really needs has its own question.
  const open = decision.questions.open.filter(q => q.changes !== "none" && !["REST", "CHILD_AGES"].includes(q.id) && !asked(q) && !(q.id.startsWith("FIX:") && linked.has(q.id.slice(4)))), first = open.filter(q => q.required && urgent.includes(q.tier)).map(passOn);
  const payment: PersonalQuestion = { id: "PAYMENT", from: "existing_engine", prompt: "Which cost does the payment on one of your bookings belong to?", reason: "The budget answer can't settle that amount until you say.", affected: [], settles: [] };
  if (unmatched && !asked(payment) && !decision.questions.open.some(q => q.required && q.tier === "price_check")) first.push(payment);
  const clash = certain.filter(i => !(i.baseline.length && i.baseline.every(k => linked.has(k)))).map((i): PersonalQuestion => ({ id: "CLASH:" + i.key, from: "existing_engine", affected: i.affected, settles: [], prompt: "The trip check found a clash between plans. Can you check those times first?", reason: ["BOTH_CERTAIN", "ROUTE_CERTAIN"].includes(i.rule) ? i.text : "Other choices depend on it." })).filter(q => !asked(q));
  const covered = (q: PersonalQuestion) => first.some(f => q.affected.length > 0 && q.affected.every(x => f.affected.includes(x))), later = open.filter(q => !(q.required && urgent.includes(q.tier))).map(passOn), journey = route.nextQuestion && !asked(route.nextQuestion) ? [{ id: route.nextQuestion.id, from: "existing_engine" as const, prompt: route.nextQuestion.text, reason: "Part of a journey is not settled yet.", affected: [], settles: [] }] : [];
  const questions = [...first, ...clash.filter(q => !covered(q)), ...own.filter(o => o.priority <= 4).map(o => o.q), ...later, ...journey], nextQuestion = questions[0] ?? null;
  const issues = found.map(f => f.issue), has = (k: string) => issues.some(i => i.class === k), idle = !c.prefs.length && !c.items.length && !c.rides.length && !plan.stays.length && !issues.length;
  const status = has("confirmed_conflict") || combined.value.status === "conflict" || certain.length ? "conflict" : has("potential_conflict") || combined.value.status === "possible_conflict" ? "possible_conflict"
    : issues.some(i => i.class === "missing_information" && i.priority <= 4) || nextQuestion?.from === "existing_engine" ? "needs_information" : has("soft_preference") ? "preference_unmet" : idle ? "not_checked" : "no_conflict_in_checked_parts";
  return { ...base, status, issues, nextQuestion, questions, suggestions: offers.map(o => o.suggestion), withheld: withheld.map(({ issue, because, items }) => ({ issue, because, items })), repricing: c.report.repricing.filter((r, n, all) => all.findIndex(x => x.id === r.id) === n).sort((a, b) => a.id < b.id ? -1 : 1), ...loads(c),
    coverage: { preferences: [...states, ...skipped].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0), checks: checks(c, connections, true) }, refused };
}
/** The customer's own order decides only between wishes. A need always comes first. */
function ranked(found: Found[], prefs: ReturnType<typeof check>["context"]["prefs"]): Found[] {
  const p = prefs.find(x => x.kind === "priorities" && !x.contested), wanted = p?.kind === "priorities" ? p.value.order : [], place = (f: Found) => { const n = wanted.indexOf(f.draft.pref?.kind as never); return f.issue.priority < 5 || n < 0 ? 99 : n; };
  return [...found].sort((a, b) => a.issue.priority - b.issue.priority || place(a) - place(b) || order(a.issue, b.issue));
}
function holdQuestion(holds: string[], open: Question[]): PersonalQuestion {
  const place = open.find(q => q.id === "LOCATION");
  if (holds.includes("nepal_review")) return place ? passOn(place) : { id: "LOCATION", from: "existing_engine", prompt: "Which country is this place in?", reason: "A place in this trip has to be reviewed before anything else.", affected: [], settles: [] };
  if (holds.some(h => h.startsWith("protection"))) return { id: "PROTECTION", from: "existing_engine", prompt: "A proposed change touches something booked or paid for. Do you want to keep it as it is?", reason: "Nothing is suggested until that is settled.", affected: [], settles: [] };
  return { id: "ROUTE", from: "existing_engine", prompt: "The journeys in this trip can't be read. Can you check them?", reason: "Other answers depend on them.", affected: [], settles: [] };
}
/** Says what was looked at. "Checked" is never a promise that something is safe, open, available or suitable. */
function checks(c: ReturnType<typeof check>["context"], connections: string, ran: boolean): PreferenceAssessment["coverage"]["checks"] {
  const states = c.prefs.filter(p => p.kind !== "priorities").map(p => c.states.read(p.id)).filter(s => s.state !== "not_applicable"), part = (list: boolean[]) => !ran || !list.length ? "not_checked" as const : list.every(Boolean) ? "checked" as const : list.some(Boolean) ? "partly" as const : "not_checked" as const, codes = new Set(c.report.issues([]).map(f => f.issue.code)), stays = c.plan.stays.filter(s => s.status !== "cancelled");
  return [{ check: "requests", state: part([...states.flatMap(s => s.state === "unresolved" || s.state === "possible" ? [false, ...(s.days.checked ? [true] : [])] : [true]), ...c.refused.map(() => false)]) },
    { check: "rooms", state: part(stays.map(s => !!s.rooms && !["OCCUPANCY_UNKNOWN", "INFANT_RULE_UNKNOWN", "SUPPLIER_RULE_UNCLEAR"].some(k => codes.has(k as never)) && (s.maxGuestsPerRoom !== undefined || c.facts.of(s.id).some(f => f.kind === "occupancy")))) },
    { check: "age_rules", state: part([...c.items, ...c.rides].map(x => x.ids.some(id => c.facts.of(id).some(f => f.kind === "admission")) && !codes.has("ADMISSION_AGE_UNKNOWN") && !codes.has("SUPPLIER_RULE_UNCLEAR"))) },
    { check: "connections", state: ran && connections === "partly" ? "partly" : "left_to_existing_engine" }, ...["costs", "booking_changes", "opening_hours", "place_restrictions"].map(check => ({ check, state: "left_to_existing_engine" as const })),
    ...["company_between_plans", "rest_during_connections", "safety", "medical_suitability"].map(check => ({ check, state: "not_checked" as const }))];
}
