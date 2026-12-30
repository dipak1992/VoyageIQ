// One call that joins money, schedule, suitability and evidence. Each keeps its own status: there is no combined score.
import type { Category } from "@/lib/decision/categories";
import { labels } from "@/lib/decision/categories";
import type { Currency, Rate } from "@/lib/decision/money";
import type { Snapshot } from "@/lib/decision/snapshot";
import { list, money, plural } from "@/experience/format";
import { planFromSnapshot } from "./adapters";
import { explainAffordability, type Financial } from "./affordability";
import { CONTRACT_VERSION, type PriceEvidence, type TripPlan } from "./contracts";
import { checkContinuity } from "./continuity";
import { classifyPrices, nouns, type ClassifiedPrice, type Dispute, type EvidenceSummary, type FreshnessPolicy, type PriceContext } from "./evidence";
import { checkParty, nepalRestriction, withPlan, type Restriction } from "./family";
import { checkGeography } from "./geography";
import { issue, tidy, type Issue } from "./issues";
import { journey, type JourneyStop, requirePlan } from "./journey";
import type { Priced } from "./pricing";
import type { Capability } from "./providers";
import { isProtected } from "./protection";
import { checkQuality, type QualityOptions } from "./quality";
import { askNext, type Question } from "./questions";
import { checkSchedule, stayStop } from "./schedule";
import { placeTexts, savedTexts } from "./texts";
import { labelOf } from "./time";

export type AssessInput = {
  snapshot: Snapshot | Priced;
  /** Leave out to use only what the saved trip holds. */
  plan?: TripPlan;
  evidence?: PriceEvidence[];
  previous?: PriceContext["previous"];
  policy?: FreshnessPolicy;
  /** Exchange rates for bookings and payments in a currency that no cost uses. The total does not change. */
  rates?: Rate[];
  quality?: QualityOptions;
  /** Offset timestamp. The engine never reads a clock. */
  now: string;
  skipped?: string[];
};
export type CheckStatus = "CONFLICT" | "POSSIBLE_CONFLICT" | "NEEDS_INFORMATION" | "NO_CONFLICT_FOUND" | "NOT_CHECKED";
export type Explanation = { id: string; text: string; /** Issue ids, price ids or financial fields that support the text. */ basis: string[] };
export type ProviderNeed = { capability: Capability; reason: string; affected: string[]; blockedBy: string[] };
export type TravelDecision = {
  version: typeof CONTRACT_VERSION; engineVersion: string;
  tripId: string; revision?: string; assessedAt: string;
  restriction: Restriction;
  /** Null when a place restriction must be settled first, as in the current app. */
  financial: Financial | null;
  schedule: { status: CheckStatus; issues: Issue[] };
  party: { status: CheckStatus; issues: Issue[] };
  quality: { issues: Issue[] };
  evidence: { summary: EvidenceSummary; prices: ClassifiedPrice[]; issues: Issue[] };
  journey: Pick<JourneyStop, "stopId" | "name" | "role" | "onward">[];
  constraints: { id: string; text: string }[];
  questions: { next: Question | null; open: Question[] };
  nextAction: { text: string; basis: string[] };
  explanations: Explanation[];
  providerNeeds: ProviderNeed[];
};

export function status(issues: Issue[], checked = true): CheckStatus {
  if (!checked) return "NOT_CHECKED";
  if (issues.some(i => i.class === "confirmed_conflict")) return "CONFLICT";
  if (issues.some(i => i.class === "potential_conflict")) return "POSSIBLE_CONFLICT";
  return issues.some(i => i.class === "missing_information") ? "NEEDS_INFORMATION" : "NO_CONFLICT_FOUND";
}

export function assessTrip({ snapshot, plan: supplied, evidence = [], previous, policy, rates, quality, now, skipped }: AssessInput): TravelDecision {
  const { input, decision } = snapshot, plan = supplied ?? planFromSnapshot(snapshot);
  requirePlan(plan);
  const { trip } = plan;
  const names = decision.allocations.map(a => a.name);
  if (trip.days !== decision.days || trip.stops.map(s => s.name).join("|") !== names.join("|")) throw Error("The plan and the prices describe different trips");
  const { travelers, adults, kids, infants } = decision.party, p = plan.party;
  if (p.adults !== adults || p.children !== kids || p.infants !== infants) throw Error("The plan and the prices describe different groups");
  const estimated = "estimated" in snapshot ? snapshot.estimated : [];
  const dates = trip.startOn.startsWith("day-") ? {} : { from: trip.startOn, to: trip.endOn };
  const priced = classifyPrices({ decision, estimated, evidence, rates, bookings: plan.bookings.map(b => { const legs = plan.legs.filter(l => l.bookingId === b.id && l.status !== "cancelled"); const at = b.type === "stay" ? stayStop(plan, b)?.id : b.stopId, stop = plan.trip.stops.findIndex(s => s.id === at); return { ...b, ...(stop >= 0 ? { stop } : {}), ...(b.start && b.end ? { dates: { from: labelOf(b.start), to: labelOf(b.end) } } : {}), ...(legs.length ? { hop: legs.every(l => plan.trip.stops.some(s => s.id === l.from) && plan.trip.stops.some(s => s.id === l.to)) } : {}) }; }), policy, now, travel: dates, locked: input.details?.locked, previous });
  const financial = explainAffordability(decision, priced.prices, priced.summary, rates);

  // Every text that could name a place, so a mention cannot hide in a description, a label or a note.
  const places = [...placeTexts(plan, evidence), ...savedTexts(input), ...decision.allocations.flatMap(a => [a.name, a.country])];
  const restriction = nepalRestriction(withPlan(input, plan), ...places);
  const nepal = restriction.state === "none" ? [] : [issue("NEPAL_REVIEW", restriction.state === "review" ? "confirmed_conflict" : "missing_information", [], restriction.message!, { needsInput: restriction.state === "review" })];
  const schedule = tidy([...checkSchedule(plan), ...checkContinuity(plan), ...checkGeography(plan)]);
  const party = tidy([...checkParty(plan), ...nepal]);
  const repeats = checkQuality(plan, quality);
  const stops = journey(plan);
  const held = restriction.state === "review";
  const budgetConfirmed = decision.comparable;
  const questions = held ? restricted(party) : askNext({ financial, prices: priced.prices, issues: tidy([...schedule, ...party, ...priced.issues]), plan, estimated, budgetConfirmed, rooms: input.details?.rooms, skipped });
  const explanations = held ? [{ id: "RESTRICTION", text: restriction.message!, basis: ["NEPAL_REVIEW"] }]
    : explain(financial, priced.prices, tidy([...schedule, ...party, ...priced.issues]), plan);

  return { version: CONTRACT_VERSION, engineVersion: decision.version, tripId: trip.id, ...(trip.revision ? { revision: trip.revision } : {}), assessedAt: now, restriction,
    financial: held ? null : financial,
    // Stops and dates always exist, but a clean result means little before anything is scheduled.
    schedule: { status: status(schedule, plan.activities.length + plan.legs.length + plan.bookings.length + plan.stays.length > 0 || trip.stops.length > 1), issues: schedule },
    party: { status: status(party), issues: party }, quality: { issues: repeats },
    evidence: { summary: priced.summary, prices: priced.prices, issues: priced.issues },
    journey: stops.map(({ stopId, name, role, onward }) => ({ stopId, name, role, onward })),
    constraints: confirmedConstraints(plan, priced.prices, input.details?.locked ?? [], travelers),
    questions, nextAction: nextAction(held, restriction, financial, questions.next, schedule, party), explanations,
    providerNeeds: held ? [] : needs(priced.prices, schedule, party, dates, plan) };
}

const restricted = (issues: Issue[]): { next: Question | null; open: Question[] } => {
  const i = issues.find(x => x.code === "NEPAL_REVIEW")!;
  const q: Question = { id: "LOCATION", prompt: "Which country is this place in?", reason: i.reason, tier: "conflict", required: true, changes: "schedule", removes: null, affected: [] };
  return { next: q, open: [q] };
};
function nextAction(held: boolean, r: Restriction, f: Financial, q: Question | null, schedule: Issue[], party: Issue[]) {
  if (held) return { text: "Confirm the location and review it in the Nepal planner.", basis: ["NEPAL_REVIEW"] };
  const clash = [...schedule.filter(i => i.severity === "blocking"), ...party].find(i => i.class === "confirmed_conflict" && i.code !== "NEPAL_REVIEW");
  if (clash) return { text: clash.suggestion, basis: [clash.id] };
  if (q && f.state !== "OVER_BUDGET") return { text: q.prompt, basis: ["question:" + q.id] };
  // Points to the largest cost to look at. It does not claim that the cost can be reduced.
  if (f.state === "OVER_BUDGET") return { text: f.largest ? `Look at ${f.largest.label.toLowerCase()} first. ${f.largest.certain ? "That is" : "It could be"} your largest cost${f.complete ? "" : " priced so far"}.` : "Review your costs and budget.", basis: f.largest ? ["price:" + f.largest.category] : ["financial.state"] };
  return { text: r.state === "notice" ? "Review the Nepal route restrictions before booking." : "Check current prices and opening times before booking.", basis: ["financial.state"] };
}

const amount = (r: { low: number; high: number }, c: Currency) => r.low === r.high ? money(r.low, c) : `${money(r.low, c)} to ${money(r.high, c)}`;
/** A clash that only may happen is said out loud too, in words that keep the doubt. */
const clashes: Issue["code"][] = ["BOOKING_OVERLAP", "ACTIVITY_OVERLAP", "ACTIVITY_BEFORE_ARRIVAL", "ACTIVITY_AFTER_DEPARTURE"];
/** Every sentence is built from structured results. No text from a customer note, provider or model is repeated as fact. */
export function explain(f: Financial, prices: ClassifiedPrice[], issues: Issue[], plan: TripPlan): Explanation[] {
  const out: Explanation[] = [], c = f.currency, say = (id: string, text: string, ...basis: string[]) => { out.push({ id, text, basis }); };
  const costs = [...new Set((f.disputed ?? []).flatMap(id => nouns[id.split("@")[0] as Category] ?? []))];
  const s = f.shortfall, left = f.budgetLeft, trip = f.scope === "remaining" ? "What is left to pay" : "Your trip";
  const route = plan.trip.stops.slice(1).map((x, i) => [plan.trip.stops[i], x]);
  // Naming the journey says more than "intercity travel", so that line replaces the general one.
  const journeys = prices.some(p => p.category === "intercity" && p.included && !p.original) ? route : [];
  // An amount in another currency has a price. It is reported as a missing rate instead.
  const unpriced = prices.filter(p => p.included && !p.original && !(p.category === "intercity" && journeys.length)), open = [...new Set(unpriced.map(p => p.label.toLowerCase()))];
  const lacking = prices.some(p => p.included && !p.amount) ? "some details are still missing" : "some details still need confirming";
  if (f.basis === "example") say("EXAMPLE", "This uses fictional example prices. They are not offers.", "evidence.examples");
  if (f.state === "OVER_BUDGET" && s) say("VERDICT", s.max === null ? `${trip} is at least ${money(s.min, c)} over budget, and ${lacking}.`
    : s.min === s.max ? `${trip} is ${money(s.min, c)} over budget.` : `${trip} is at least ${money(s.min, c)} over budget and could exceed it by ${money(s.max, c)}.`, "financial.shortfall");
  else if (f.state === "COULD_EXCEED" && s && left) say("VERDICT", left.max === 0 ? `${trip} matches your budget at the low end and could exceed it by ${money(s.max!, c)}.`
    : `${trip} could leave ${money(left.max, c)} or go ${money(s.max!, c)} over budget.`, "financial.shortfall", "financial.budgetLeft");
  else if (f.state === "FITS_ASSUMPTIONS" && left) say("VERDICT", `${trip} fits the budget on the prices supplied, with ${left.min === left.max ? money(left.min, c) : `${money(left.min, c)} to ${money(left.max, c)}`} left.`, "financial.budgetLeft");
  else if (f.state === "UNABLE_TO_COMPARE" && f.disputed?.length) say("VERDICT", `We can't say whether this trip fits until you confirm ${list([...(costs.length ? [`your ${list(costs)} cost`] : []), ...(f.disputed.includes("paid") ? ["what you have already paid"] : [])])}.`, "financial.disputed");
  else if (f.state === "UNABLE_TO_COMPARE") say("VERDICT", "We can't compare this trip with your budget yet.", "financial.gaps");
  else say("VERDICT", s && s.min > 0 ? `The costs priced so far are ${money(s.min, c)} more than your budget, and ${lacking}.` : "We can't say yet whether this trip fits.", "financial.gaps");
  for (const p of prices) if (f.disputed?.includes(p.id) && p.original) { const shown = (x: Dispute) => { const u = x.uses ?? p.original!.range; return x.currency !== p.original!.currency || x.amount!.low !== u.low || x.amount!.high !== u.high; }, d = (p.disputedBy ?? []).filter(x => x.amount && !x.cancelled && !x.noted && shown(x)).pop();
    if (d) say("DISPUTED:" + p.id, `You recorded ${amount(d.amount!, d.currency)} for ${p.label.toLowerCase()}. This total uses ${amount(d.uses ?? p.original.range, p.original.currency)}.`, "price:" + p.id, d.evidenceId); }
  if (open.length) say("MISSING", `We still need a price for ${list(open)}.`, ...unpriced.map(p => "price:" + p.id));
  if (f.largest?.sharePermille) say("LARGEST", `${f.largest.label} ${/s$/.test(f.largest.label) ? "account" : "accounts"} for ${Math.round(f.largest.sharePermille / 10)}% of the total.`, "price:" + f.largest.category);
  const range = f.uncertainties.find(u => u.type === "range");
  if (range?.type === "range") say("WIDEST", `${range.label} ${/s$/.test(range.label) ? "have" : "has"} the widest range, at ${money(range.spread, c)} between low and high.`, "price:" + range.category);
  if (f.paidRecorded) say("PAID", `You recorded ${f.paidUnmatched ? "at least " : ""}${money(f.paidRecorded, c)} in payments, but this budget counts ${f.paid ? `only ${money(f.paid, c)}` : "none of them"} as paid.`, "financial.paidRecorded");
  else if (f.paidUnmatched) say("PAID", `${f.paid ? `This budget counts ${money(f.paid, c)} as paid` : "This budget counts nothing as paid"}. Another ${money(f.paidUnmatched, c)} is recorded separately, and we don't know if it is included.`, "financial.paidUnmatched");
  else if (f.paid && f.outstanding && f.paidElsewhere.length) say("PAID", `This budget counts ${money(f.paid, c)} as paid.`, "financial.paid");
  else if (f.paid && f.outstanding) say("PAID", `You have paid ${money(f.paid, c)}${f.paidOutside.length ? " toward the costs in this budget" : ""}. ${f.complete ? "" : "At least "}${amount(f.outstanding, c)} is still to pay.`, "financial.paid", "financial.outstanding");
  for (const p of f.paidOutside) say("PAID_OUTSIDE:" + p.category, `You have also paid ${money(p.minor, p.currency)} for ${p.label.toLowerCase()}, which is outside this budget.`, "financial.paidOutside");
  const elsewhere = new Map<Currency, number>();
  for (const p of f.paidElsewhere) elsewhere.set(p.currency, (elsewhere.get(p.currency) ?? 0) + p.minor);
  for (const [currency, minor] of elsewhere) say("PAID_" + currency, `You have also paid ${money(minor, currency)}, which this budget does not count because there is no exchange rate.`, "financial.paidElsewhere");
  for (const [a, b] of journeys) say("INTERCITY:" + a.id + "+" + b.id, `We still need the cost of getting from ${a.name} to ${b.name}.`, "price:intercity");
  const told = new Set(journeys.map(([a, b]) => "INTERCITY_LEG_MISSING:" + [a.id, b.id].sort().join("+")));
  for (const i of issues) if (!told.has(i.id) && (i.class === "confirmed_conflict" || i.area === "price" || (i.class === "potential_conflict" && clashes.includes(i.code)) || (i.class === "missing_information" && i.severity === "important" && i.area !== "schedule"))) say("ISSUE:" + i.id, i.reason, i.id);
  return out;
}

function confirmedConstraints(plan: TripPlan, prices: ClassifiedPrice[], locked: Category[], travelers: number) {
  const out = [{ id: "party", text: plural(travelers, "traveler") + (plan.party.rooms ? ` in ${plural(plan.party.rooms, "room")}` : "") }];
  for (const b of plan.bookings.filter(isProtected)) out.push({ id: b.id, text: `${b.label ?? "Reservation"} stays as booked.` });
  for (const l of plan.legs) if (l.status === "customer_confirmed" || l.status === "provider_confirmed") out.push({ id: l.id, text: "Confirmed transport stays as booked." });
  for (const c of locked) out.push({ id: "locked:" + c, text: `${labels[c]} cost is protected.` });
  for (const p of prices) if (p.reservation && p.included) out.push({ id: "price:" + p.id, text: `${p.label} amount is from your booking.` });
  const c = plan.party.constraints;
  for (const w of [...(c.rest ?? []), ...(c.meals ?? [])]) if (w.strength === "must") out.push({ id: w.id, text: `${w.label ?? "Reserved time"} is kept free.` });
  for (const a of c.access ?? []) if (a.strength === "must") out.push({ id: "need:" + a.need, text: `Needs ${a.need}.` });
  return out;
}

function needs(prices: ClassifiedPrice[], schedule: Issue[], party: Issue[], dates: { from?: string }, plan: TripPlan): ProviderNeed[] {
  const out: ProviderNeed[] = [], undated = dates.from ? [] : ["travel dates"];
  const want = (test: (p: ClassifiedPrice) => boolean) => prices.filter(p => p.included && test(p)).map(p => p.id);
  const add = (capability: Capability, reason: string, affected: string[], blockedBy: string[] = []) => { if (affected.length) out.push({ capability, reason, affected, blockedBy }); };
  const soft = (c: Category) => want(p => p.category === c && (!p.original || p.kind === "planning_estimate" || p.freshness === "expired" || p.freshness === "stale"));
  add("flight_pricing", "No current fare for these dates and travelers.", soft("flights"), undated);
  add("accommodation_pricing", "Lodging uses a typical range or an old quote.", soft("accommodation"), [...undated, ...(plan.party.rooms ? [] : ["room count"])]);
  add("ground_transport", "No price or timetable between stops.", [...soft("intercity"), ...schedule.filter(i => i.code === "INTERCITY_LEG_MISSING").map(i => i.id)], undated);
  add("currency_conversion", "An entered amount has no exchange rate.", want(p => !!p.original && !p.amount));
  const from = (code: string, all: Issue[]) => all.filter(i => i.code === code).flatMap(i => i.affected);
  add("routing", "Travel time between activities is unknown.", [...from("TRANSFER_DURATION_UNKNOWN", schedule), ...from("TERMINAL_TRANSFER_UNKNOWN", schedule)]);
  add("opening_hours", "Opening times are unknown.", from("OPENING_HOURS_UNKNOWN", schedule), undated);
  add("place_verification", "A stated need has no evidence yet.", from("ACCESS_UNVERIFIED", party));
  return out;
}
