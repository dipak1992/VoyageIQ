// Picks the one question most worth asking next. The order is a fixed list of rules, not a score.
import type { Category } from "@/lib/decision/categories";
import { labels } from "@/lib/decision/categories";
import type { Financial } from "./affordability";
import type { TripPlan } from "./contracts";
import { money as cash } from "@/experience/format";
import type { Currency } from "@/lib/decision/money";
import { nouns, type ClassifiedPrice } from "./evidence";
import type { Issue } from "./issues";

export const tiers = ["conflict", "budget", "main_cost", "rooms", "price_check", "other_cost", "deciding_estimate", "journey", "narrowing_estimate", "optional"] as const;
export type Tier = typeof tiers[number];
export type Question = {
  /** Stable, for example "COST:flights" or "TRANSPORT:stop-1+stop-2". */
  id: string;
  prompt: string; reason: string; tier: Tier;
  required: boolean;
  /** Which answer it can change. "none" is never asked next. */
  changes: "budget" | "schedule" | "none";
  category?: Category;
  /** Width of the estimate it would replace, in minor units. Null when nothing is known yet. */
  removes: number | null;
  affected: string[];
};
const main: Category[] = ["flights", "accommodation", "intercity", "food", "activities", "transport"];
const order: Category[] = [...main, "airport_transfer", "taxes", "visa_permits", "guide", "insurance", "emergency_buffer", "other"];

const unconfirmed: Record<string, string> = { "Confirm travelers": "travelers", "Confirm departureCity": "departure city", "Confirm budget": "budget", "Confirm currency": "currency",
  "Confirm days": "trip length", "Confirm destination": "destination", "Confirm rooms": "room count", "Confirm dates": "dates" };

const whereIs = (i: Issue) => `Which stop is ${String(i.facts.label).replace(/^Your/, "your")} in?`;
export type QuestionContext = { financial: Financial; prices: ClassifiedPrice[]; issues: Issue[]; plan: TripPlan; estimated?: Category[]; budgetConfirmed?: boolean;
  /** Room count from the saved trip, when the plan leaves it out. */
  rooms?: number;
  /** Questions the customer already passed on. They stay in the list and are not asked next. */
  skipped?: string[] };

export function askNext(ctx: QuestionContext): { next: Question | null; open: Question[] } {
  const { financial: f, prices, issues, plan, skipped = [] } = ctx;
  const list = new Map<string, Question>(), settled = f.state === "OVER_BUDGET" && f.basis !== "example";
  const add = (q: Omit<Question, "affected"> & { affected?: string[] }) => { if (!list.has(q.id)) list.set(q.id, { ...q, affected: q.affected ?? [] }); };
  const money = settled ? "none" as const : "budget" as const;
  const stayBooked = plan.stays.some(s => s.status === "customer_confirmed" || s.status === "provider_confirmed");
  const stops = plan.trip.stops, multi = stops.length > 1, route = stops.map(s => s.name).join(" to ");

  if (f.state === "UNABLE_TO_COMPARE" && ctx.budgetConfirmed === false) add({ id: "BUDGET", prompt: "What is your total budget, and in which currency?", reason: "Without a confirmed budget there is nothing to compare.", tier: "budget", required: true, changes: "budget", removes: null });

  /* Details the engine still needs confirmed. */
  const confirm = f.gaps.flatMap(g => g === "Confirm party, dates, budget and expense scope" ? ["travelers, dates and budget"] : unconfirmed[g] ? [unconfirmed[g]] : []);
  if (confirm.length) { const what = confirm.length > 1 ? "trip details" : confirm[0];
    add({ id: "CONFIRM", prompt: `${/s$|and/.test(what) ? "Are" : "Is"} your ${what} right?`, reason: "The answer stays incomplete until you confirm.", tier: "budget", required: true, changes: money, removes: null }); }
  if (f.gaps.includes("Check party size for this travel style")) add({ id: "PARTY", prompt: "How many people are traveling?", reason: "The number of travelers does not match the type of trip.", tier: "budget", required: true, changes: money, removes: null });
  if (f.gaps.includes("Confirm uncovered lodging nights")) add({ id: "NIGHTS", prompt: "Where will you spend the nights without a stay?", reason: "Some nights have no lodging cost.", tier: "other_cost", required: true, changes: money, removes: null });

  /* Missing prices. */
  const included = prices.filter(p => p.included), missing = [...new Set(included.filter(p => !p.amount).map(p => p.category))];
  for (const c of missing) {
    const other = included.find(p => p.category === c && p.original);
    const recorded = issues.find(i => i.code === "PRICE_NOT_IN_TOTAL" && i.facts.category === c && i.facts.stop === undefined);
    const name = labels[c].toLowerCase(), prompt = recorded ? `Should this trip use the ${cash(Number(recorded.facts.high), recorded.facts.currency as Currency)} you recorded for ${name}?` : other ? `What is your ${nouns[c]} cost in ${f.currency}?`
      : c === "flights" ? "Do you already know your total flight cost?" : c === "accommodation" ? "What is the total cost of your lodging?"
      : c === "intercity" && multi ? `Do you know the cost of getting from ${route}?` : `What do you expect to pay for ${name}?`;
    add({ id: "COST:" + c, prompt, reason: other ? `The amount is in ${other.original!.currency}, and no exchange rate is available.` : `The total leaves out ${name} until there is a price.`,
      tier: main.includes(c) ? "main_cost" : "other_cost", required: true, changes: money, category: c, removes: null, affected: included.filter(p => p.category === c).map(p => p.id) });
  }
  /* Rooms change lodging before a price is known. */
  const lodging = included.filter(p => p.category === "accommodation" && p.kind === "planning_estimate");
  if (!plan.party.rooms && !ctx.rooms && plan.trip.nights > 0 && (lodging.length || missing.includes("accommodation"))) {
    const spread = lodging.reduce((n, p) => n + (p.amount ? p.amount.high - p.amount.low : 0), 0);
    add({ id: "ROOMS", prompt: "How many hotel rooms will you need?", reason: lodging.length ? "The lodging estimate assumes two people in each room." : "The lodging cost depends on it.", tier: "rooms", required: true, changes: money, category: "accommodation", removes: spread || null });
  }
  /* Estimates. One firm price can settle the answer when the rest leaves room for it. */
  if (f.compared && f.complete) for (const u of f.uncertainties) {
    if (u.type !== "range") continue;
    const part = f.categories.find(c => c.category === u.category)!.amount;
    const decides = f.state === "COULD_EXCEED" && (f.compared.high - part.high + part.low <= f.budget || f.compared.low - part.low + part.high > f.budget);
    add({ id: "COST:" + u.category, prompt: u.category === "accommodation" ? stayBooked ? "What is the total cost of your booked stay?" : "Is the hotel already booked? If so, what is the total?" : u.category === "flights" ? "Do you already know your total flight cost?" : `Do you have a firmer amount for ${u.label.toLowerCase()}?`,
      reason: decides ? `A firm ${u.label.toLowerCase()} price could settle whether this fits.` : `${u.label} still has a range.`,
      tier: decides ? "deciding_estimate" : "narrowing_estimate", required: false, changes: decides ? "budget" : "none", category: u.category, removes: u.spread });
  }

  /* Prices to check and schedule gaps, from the issues already found. */
  for (const i of issues) {
    const category = i.facts.category as Category | undefined, about = i.affected;
    if (["PRICE_EXPIRED", "PRICE_STALE", "PRICE_DATES_CHANGED", "PRICE_PARTY_CHANGED", "PRICE_CONFLICT", "PRICE_DATE_INVALID", "PRICE_CANCELLED"].includes(i.code) && category)
      add({ id: "CHECK:" + category, prompt: `What is your ${nouns[category]} price now?`, reason: i.reason, tier: "price_check", required: true, changes: "budget", category, removes: null, affected: about });
    else if (i.code === "PRICE_NOT_IN_TOTAL" && i.facts.unlisted) add({ id: "INCLUDE:" + category, prompt: `Should this trip include the ${i.facts.currency ? cash(Number(i.facts.high), i.facts.currency as Currency) + " " : ""}you recorded for ${labels[category!].toLowerCase()}?`,
      reason: i.reason, tier: "price_check", required: true, changes: money, category, removes: null, affected: about });
    else if (i.code === "PRICE_NOT_IN_TOTAL" || i.class === "verified" || !i.needsInput) continue;
    else if (i.code === "BOOKING_OVERLAP") {
      // When a missing city or a repeated hour causes the doubt, that detail comes first. Moving a booking may not be needed.
      const lost = i.class === "potential_conflict" ? issues.find(x => x.code === "BOOKING_LOCATION_UNKNOWN" && x.affected.some(a => about.includes(a))) : undefined;
      if (lost) { add({ id: "WHERE:" + lost.affected.join("+"), prompt: whereIs(lost), reason: i.reason, tier: "conflict", required: true, changes: "schedule", removes: null, affected: about }); continue; }
      if (i.class === "potential_conflict") { add({ id: "FIX:" + i.id, prompt: `${i.reason} Can you check the details?`, reason: "The answer depends on the exact times.", tier: "conflict", required: true, changes: "schedule", removes: null, affected: about }); continue; }
      const open = plan.bookings.filter(b => about.includes(b.id) && !b.locked && !b.flexibility);
      const b = open[0];
      add(b ? { id: "FIXED:" + b.id, prompt: `Is ${b.label ?? "this reservation"} fixed, or can it move?`, reason: i.reason, tier: "conflict", required: true, changes: "schedule", removes: null, affected: about }
        : { id: "TIMES:" + about.join("+"), prompt: `Which of these two ${plan.bookings.filter(x => about.includes(x.id)).length > 1 ? "bookings" : "plans"} can you change?`, reason: i.reason, tier: "conflict", required: true, changes: "schedule", removes: null, affected: about });
    } else if (i.code === "INTERCITY_LEG_MISSING" || i.code === "TRANSPORT_MODE_UNKNOWN")
      add({ id: "TRANSPORT:" + about.join("+"), prompt: `How are you getting from ${i.facts.from} to ${i.facts.to}?`, reason: "The time and cost of this journey depend on it.", tier: "journey", required: true, changes: "schedule", removes: null, affected: about });
    else if (i.code === "RETURN_LEG_MISSING" || i.code === "OUTBOUND_LEG_MISSING")
      add({ id: `TRANSPORT:${i.code === "RETURN_LEG_MISSING" ? "return" : "outbound"}`, prompt: `How are you getting from ${i.facts.from} to ${i.facts.to}, and at what time?`, reason: "Plans on that day depend on it.", tier: "journey", required: false, changes: plan.activities.length ? "schedule" : "none", removes: null, affected: about });
    else if (i.code === "ARRIVAL_TIME_UNKNOWN" || i.code === "DEPARTURE_TIME_UNKNOWN") add({ id: "TIME:" + i.id, prompt: i.code === "ARRIVAL_TIME_UNKNOWN" ? `When does your ${i.facts.what} arrive in ${i.facts.place}?` : `When does your ${i.facts.what} leave ${i.facts.place}?`,
      reason: "Plans on that day depend on it.", tier: "journey", required: false, changes: plan.activities.length + plan.bookings.length ? "schedule" : "none", removes: null, affected: about });
    // A flight is not "in" a stop. Its journey is asked about instead.
    else if (i.code === "BOOKING_LOCATION_UNKNOWN" && plan.bookings.some(b => about.includes(b.id) && ["flight", "train"].includes(b.type))) continue;
    else if (i.code === "BOOKING_LOCATION_UNKNOWN") add({ id: "WHERE:" + about.join("+"), prompt: whereIs(i), reason: "You change city that day.", tier: "journey", required: false, changes: "schedule", removes: null, affected: about });
    else if (i.code === "PRICE_CANCELLATION_UNPROVEN") add({ id: "CANCELLED:" + about.join("+"), prompt: `Has your ${nouns[category!]} booking been cancelled?`, reason: i.reason, tier: "price_check", required: true, changes: "budget", category, removes: null, affected: about });
    else if (i.code === "BOOKING_SPAN_UNKNOWN") add({ id: "SPAN:" + String(i.facts.label), prompt: `Does ${String(i.facts.label).replace(/^Your/, "your")} take up the whole time, or only the start and end?`, reason: i.reason, tier: "journey", required: false, changes: "schedule", removes: null, affected: about });
    else if (i.code === "GROUP_ASSIGNMENT_UNKNOWN") add({ id: "WHO:" + about.join("+"), prompt: "Who is going to each of these plans?", reason: i.reason, tier: "journey", required: true, changes: "schedule", removes: null, affected: about });
    else if (i.code === "RETURN_UNKNOWN") add({ id: "RETURN", prompt: "Will you go home at the end of this trip?", reason: i.reason, tier: "journey", required: false, changes: "schedule", removes: null, affected: about });
    else if (i.code === "NIGHT_UNCOVERED") add({ id: "NIGHTS", prompt: "Where will you spend the nights without a stay?", reason: i.reason, tier: "journey", required: true, changes: "schedule", removes: null, affected: about });
    else if (i.code === "STAY_MISSING") add({ id: "STAY", prompt: "Is the hotel already booked?", reason: i.reason, tier: "optional", required: false, changes: "schedule", removes: null, affected: about });
    else if (i.code === "CHILD_AGES_MISSING") add({ id: "CHILD_AGES", prompt: "How old is each child?", reason: i.reason, tier: "optional", required: false, changes: "schedule", removes: null });
    else if (i.code === "NEPAL_REVIEW") add({ id: "LOCATION", prompt: "Which country is this place in?", reason: i.reason, tier: "conflict", required: true, changes: "schedule", removes: null, affected: about });
    else if (i.class === "confirmed_conflict" || i.class === "potential_conflict" || i.code === "TIME_AMBIGUOUS")
      add({ id: "FIX:" + i.id, prompt: `${i.reason} Can you check the details?`, reason: i.suggestion, tier: i.class === "confirmed_conflict" ? "conflict" : "journey", required: i.class === "confirmed_conflict", changes: i.area === "price" ? "budget" : "schedule", removes: null, affected: about });
  }
  const { party } = plan, c = party.constraints;
  if (party.children + party.infants > 0 && !c.rest?.length && !c.restMinutesPerDay)
    add({ id: "REST", prompt: "Would you like rest time kept free each day?", reason: "Only you know what suits your family.", tier: "optional", required: false, changes: "schedule", removes: null });

  const place = (q: Question) => q.category ? order.indexOf(q.category) : -1;
  const open = [...list.values()].sort((a, b) => Number(a.changes === "none") - Number(b.changes === "none") || tiers.indexOf(a.tier) - tiers.indexOf(b.tier) ||
    Number(b.required) - Number(a.required) || (b.removes ?? 0) - (a.removes ?? 0) || place(a) - place(b) || (a.id < b.id ? -1 : 1));
  return { next: open.find(q => q.changes !== "none" && !skipped.includes(q.id)) ?? null, open };
}
