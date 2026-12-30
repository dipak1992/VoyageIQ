// Finds repeats and claims with no source in generated plans. It reports problems and never writes replacements.
import type { Activity, ClaimType, TripPlan } from "./contracts";
import { textOf } from "./continuity";
import { plain } from "./geography";
import { issue, tidy, type Issue, type IssueCode } from "./issues";
import { verifiedBy } from "./journey";
import { daysBetween, labelOf } from "./time";

/* Each pattern is a claim, not a topic: "check availability" is advice and must pass. */
const advice = /\b(check|confirm|ask (about|if|whether|for)|verify|unconfirmed|unverified|unknown|may (be|have|not|vary|change|differ)|might|whether|subject to|depends?|not (yet )?(confirmed|verified|guaranteed|known))\b/i;
const claims: [ClaimType, IssueCode, RegExp, string][] = [
  ["rating", "RATING_UNSUPPORTED", /(\b[0-5](\.\d)?\s*((\/|out of)\s*5\b(?!\s+of\b)|(-|\s)?stars?\b|★)|★{2,}|\b(one|two|three|four|five)[- ]stars?\b|\b(top|highly|best)[- ]rated\b|\brated [0-5](\.\d)?\b|\baward[- ]winning\b|\bmichelin(?! (house|building|tyres?|tires?)\b)|\b\d[\d,]*\+? (reviews|ratings)\b)/i, "gives a rating or award"],
  ["availability", "AVAILABILITY_UNSUPPORTED", /\b((is|are|still) (open(?![- ](air|plan|space|water))|available)\b|opens? (at )?\d|open (now|all day|late)\b|opening hours are|(tickets?|tables?|rooms?|seats?|portions|menus?) (are )?available\b|open (daily|every day|24|until|from)\b|available (now|today|daily|every day)|availability (is )?(confirmed|guaranteed)|no booking needed|walk[- ]ins? welcome)/i, "states availability"],
  ["safety", "SAFETY_CLAIM_UNSUPPORTED", /\b(safe (for|with|area|neighbou?rhood|walk|beach|route)|(completely|totally|perfectly) safe|(child|kid|baby|family)[- ]safe|medically (safe|suitable|approved)|no (altitude|health) risk|suitable for (all ages|everyone|kids|children|babies|infants|toddlers|famil(y|ies)|people with|wheelchairs?)|(nut|gluten|dairy|allergen)[- ]free|step[- ]free|(wheelchair|stroller|pram)[- ](accessible|friendly)|fully accessible)\b/i, "makes a safety or access promise"],
  ["price", "PRICE_CLAIM_UNSUPPORTED", /\b(guaranteed (saving|price|lowest)\w*|(lowest|best|cheapest) (price|rate|fare)s?\b|live (price|fare|rate)s?\b|price (is )?(guaranteed|locked)|free (entry|admission|entrance)\b|(entry|admission|entrance) is free\b)|[$€£¥₹]\s?\d|\b\d+([.,]\d+)?\s?(dollars?|euros?|pounds?|yen|rupees?|usd|eur|gbp|jpy|inr|cad|aud)\b/i, "makes a price claim"],
];
const reserved = /\b((is|are|already|been|have) (reserved|booked)(?! for (?!you))|we('ve| have)? (booked|reserved)|pre-?booked|booked (at|for you)|(place|seat|spot|table|ticket)s? (is|are) (secured|held|paid)|reservation (is )?confirmed|confirmed (reservation|booking)|(table|ticket)s? (is |are )?(reserved|booked))\b/i;
/** True when the text makes any claim that needs a source, whether or not it is hedged. Used for model output. */
export const makesClaim = (text: string) => claims.some(([, , test]) => test.test(text)) || reserved.test(text);
const placeholder = /\b(recommended|popular|famous|favou?rite|authentic|best|top|must-try|renowned)\b/i;
const routine = /^(family )?(breakfast|lunch|dinner|snack|coffee|brunch|sleep|rest|free time|rest and free time|check in|check out|open time|bedtime|nap)$/;

/** A claim counts as advice only when the hedge sits in the same sentence. */
const unhedged = (text: string, test: RegExp) => text.split(/(?<=[.!?])\s+|\n/).some(s => test.test(s) && !advice.test(s));

function group<T>(list: T[], key: (x: T) => string): T[][] {
  const found = new Map<string, T[]>();
  for (const x of list) { const k = key(x); if (k) found.set(k, [...(found.get(k) ?? []), x]); }
  return [...found.values()];
}

export type QualityOptions = {
  /** Share of a day's entries that must match before two days count as one template. Internal tuning, never shown. */
  sameDayShare?: number;
};

export function checkQuality(plan: TripPlan, { sameDayShare = 0.75 }: QualityOptions = {}): Issue[] {
  const issues: Issue[] = [], say = (...a: Parameters<typeof issue>) => { issues.push(issue(...a)); };
  const live = plan.activities.filter(a => a.status !== "cancelled"), stops = plan.trip.stops;
  const names = [...stops.flatMap(s => [plain(s.name), plain(s.country)]), plain(plan.trip.origin)].filter(Boolean).sort((a, b) => b.length - a.length);
  /** Text with the trip's own place names removed, so "Lisbon · museum visit" and "Porto · museum visit" match. */
  const shape = (s?: string) => { let t = ` ${plain(s)} `; for (const n of names) t = t.replaceAll(` ${n} `, " "); return t.replace(/\s+/g, " ").trim(); };
  const essential = (a: Activity) => a.kind === "rest" || a.kind === "transport" || a.kind === "meal" || routine.test(shape(a.title));

  /* Repeated activities. */
  for (const same of group(live.filter(a => !essential(a) && !a.repeatReason), a => shape(a.title))) {
    if (same.length < 2) continue;
    const where = new Set(same.map(a => a.stopId));
    for (const at of where) { const here = same.filter(a => a.stopId === at); if (here.length > 1) say("ACTIVITY_DUPLICATE", "soft_preference", here.map(a => a.id), `${here[0].title} appears ${here.length} times.`, { facts: { times: here.length } }); }
    if (where.size > 1) say("TEMPLATE_ACROSS_STOPS", "soft_preference", same.map(a => a.id), `The same activity is suggested in ${where.size} different places.`, { facts: { stops: where.size } });
  }

  /* Whole days that repeat. */
  const day = (a: Activity) => a.on ?? (a.start ? labelOf(a.start) : "");
  const days = group(live, day).map(items => ({ on: day(items[0]), items, keys: new Set(items.filter(a => !essential(a) && !a.repeatReason).map(a => shape(a.title))) }))
    .filter(d => d.keys.size >= 2).sort((a, b) => daysBetween(b.on, a.on) ?? 0);
  days.forEach((d, i) => days.slice(i + 1).forEach(e => {
    const shared = [...d.keys].filter(k => e.keys.has(k)).length;
    if (shared / Math.max(d.keys.size, e.keys.size) >= sameDayShare) say("DAY_TEMPLATE_REPEATED", "soft_preference", [d.on, e.on], "Two days follow nearly the same plan.", { facts: { shared } });
  }));
  const arrivals = live.filter(a => /^(arriv(e|al)|last[- ]minute souvenirs|final neighbou?rhood|departure)\b/.test(shape(a.title)) && a.kind !== "transport");
  for (const same of group(arrivals, a => shape(a.title))) if (new Set(same.map(a => a.stopId)).size > 1) say("ARRIVAL_TEMPLATE_REPEATED", "soft_preference", same.map(a => a.id), "The same arrival or departure entry is used at more than one stop.");
  for (const same of group(live.filter(a => a.kind === "activity" && a.description), a => shape(a.description))) if (same.length > 2)
    say("GENERIC_DESCRIPTION", "soft_preference", same.map(a => a.id), `${same.length} activities share one description.`, { facts: { times: same.length } });
  // An ordinary meal is fine. A meal that promises somewhere special without naming it is not.
  const vague = live.filter(a => a.kind === "meal" && placeholder.test(a.title) && a.place?.precision !== "venue");
  if (vague.length) say("MEAL_PLACEHOLDER", "soft_preference", vague.map(a => a.id), "Some meals promise a recommended place without naming one.", { facts: { times: vague.length } });

  /* Claims that need a source. */
  for (const a of live) {
    const text = textOf(a), backed = (type: ClaimType) => a.claims?.some(c => c.type === type && verifiedBy(plan, c.evidenceId));
    for (const [type, code, test, says] of claims) if (unhedged(text, test) && !backed(type)) say(code, "potential_conflict", [a.id], `${a.title} ${says} without a source.`);
    if (a.verification === "verified" && !backed("place")) say("PLACE_UNVERIFIED", "potential_conflict", [a.id], `${a.title} is marked verified, but no source supports it.`);
    const booking = plan.bookings.find(b => b.id === a.bookingId && b.status !== "cancelled" && b.status !== "unconfirmed");
    if (!booking && (a.status === "customer_confirmed" || a.status === "provider_confirmed" || a.bookingId || unhedged(text, reserved)))
      say("RESERVATION_UNSUPPORTED", "potential_conflict", [a.id], `${a.title} is described as reserved, but there is no booking for it.`);
  }
  return tidy(issues);
}
