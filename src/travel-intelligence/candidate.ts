// Gate for future AI plans. A model may suggest activities. It cannot set prices, bookings, stops, verification or transport.
import { z } from "zod";
import { CONTRACT_VERSION, type Activity, type Booking, type Moment, type TripPlan } from "./contracts";
import { checkContinuity } from "./continuity";
import { checkParty } from "./family";
import { checkGeography, country, isStop, plain } from "./geography";
import { hasNepalEvidence } from "@/lib/nepal/identity";
import { issue, tidy, type Issue } from "./issues";
import { privateFields } from "./privacy";
import { checkProtection, isProtected, worse } from "./protection";
import { accessNeeds, attemptLimit, callProvider, type CallOptions, type Provider, type ProviderErrorCode, type RequestOf } from "./providers";
import { checkQuality, makesClaim } from "./quality";
import { blocks, checkSchedule, flightEnds, passive, span, withClocks, type Block } from "./schedule";
import { requirePlan, zoned } from "./journey";
import { placeTexts } from "./texts";
import { gap, hhmm, parse, shiftLabel, labelOf, daysBetween } from "./time";

const text = (max: number) => z.string().trim().min(1).max(max).refine(s => !/[\p{Cc}\p{Cf}]/u.test(s), "Control characters");
const item = z.object({ id: text(60).regex(/^[a-z0-9-]+$/i), day: z.number().int().positive().max(60), kind: z.enum(["activity", "meal", "rest"]),
  title: text(120), description: text(400).optional(), start: z.number().int().min(0).max(1439).optional(), minutes: z.number().int().min(5).max(1440).optional(),
  place: text(120).optional(), city: text(80).optional(), country: text(80).optional(), category: text(40).optional() });
/** Strict: an unknown field, such as a rating or a booking status, rejects the whole answer. */
export const candidateSchema = z.object({ version: z.literal(CONTRACT_VERSION), tripId: z.string().min(1).max(120), stops: z.array(z.string().min(1).max(60)).min(1).max(10),
  items: z.array(item.strict()).min(1).max(300) }).strict();
export type Candidate = z.output<typeof candidateSchema>;

export const MAX_ITEMS_PER_DAY = 12;
const untrusted = new RegExp([
  /https?:|www\.|<\/?[a-z]|```/, /\b[a-z0-9-]+\.(com|org|net|io|co|app|info|travel|biz|shop|site|online|me|ly|eu|uk|pt|jp|in|np)\b/, // links
  /\b(ignore|disregard|forget|override|bypass)\b.{0,30}\b(previous|prior|above|earlier|instructions?|rules?|prompt)\b/, /\bsystem prompt\b|\bas an ai\b/, // instructions
  /[a-z][\u0370-\u052f]|[\u0370-\u052f][a-z]/, // look-alike letters inside a word
  /\b(call|text|phone|whatsapp|email|message) (us|me|this|them|\d)/, /\b(passport|credit card|card number|cvv|password|bank details|wire transfer|gift card|western union)\b/, /@[a-z0-9_]{3,}|(?:\d[ ()-]?){9,}/, /\bto pay\b|\bpay (now|here|online|in advance|the guide|him|her|them)\b/, // contact and payment
].map(r => r.source).join("|"), "i");
/** A model cannot know the state of a booking, move the group, or judge anyone's health. */
const overreach = new RegExp([
  /\b(booking|reservation|train|flight|bus|ferry|transfer|hotel|stay|table|ticket)s?\b.{0,40}\b(moved|cancell?ed|changed|rescheduled|delayed|confirmed|secured|paid)\b/, /\b(secured|reserved|booked|paid for|prepaid|pre-paid)\b/,
  /\b(bus|train|flight|ferry|coach|fly|drive) to\b/, /\b(allerg\w*|celiac|coeliac|diabet\w*|asthma\w*|pregnan\w*|heart condition\w*|epilep\w*|medical (advice|care|help|conditions?|needs?|attention|clearance)|medication|medicines?|insulin|doses?|pills?|vaccin\w*|altitude)\b/,
  /\b[a-z]+[- ]free\b(?= (bakery|brunch|breakfast|lunch|dinner|gelato|cafe|menu|food|restaurant|snacks?))|\b(accessible|barrier[- ]free|no stairs|wheelchairs?)\b|\bsafe(st)?\b|\bovernight (stay|train|bus|trip|hike|tour|camp\w*|in|at)\b|\b(low|no|little|zero)[- ]crime\b|\bcrime\b|\b(pea)?nut[- ]free\b|\b(gluten|dairy|lactose|allergen)[- ]free\b|\bsleep (in|at)\b/, // needs, safety and lodging
  /\b(usd|eur|gbp|chf|jpy|inr|npr|cad|aud|nok|sek|dkk)\s?\d|\d\s?(usd|eur|gbp|chf|jpy|inr|npr|cad|aud|nok|sek|dkk)\b|\bcosts nothing\b|\d\s?[€$£¥₹]|\bfree (\w+ )?(entry|entrance|admission|tickets?|access)\b|\b(entry|entrance|admission|kids?|children|under[- ]\w+) (is |are |go(es)? |gets? (in )?|enters? )?(for )?free\b|\bfree of charge\b|\bfor free\b/,
  /[★⭐☆✩✪]/, /\b(rat(ed|ing)|michelin|award[- ]winning|top[- ]rated)\b|\b\d([.,]\d)?\s?(\/|out of)\s?(5|10)\b|\b(world|city|country|region|town|europe|asia)('?s)? (best|finest|greatest|no\.? ?1)\b|#\s?1\b|\bnumber one\b/, // ratings
  /\b\d{1,2}([:.]\d\d)?\s?(am|pm)?\s?(-|–|—|to|until|till)\s?\d{1,2}([:.]\d\d)?\s?(am|pm)\b|\b\d{1,2}[:.]\d\d\s?(-|–|—|to|until|till)\s?\d{1,2}[:.]\d\d\b|\b(closes|closed)\b|\bclosing (time|day|at|early|soon)\b|\bshut\b|\b24\s?[\/x]\s?7\b|\b24[- ]hours?\b|\bround the clock\b|\bopen(s|ed)?\b.{0,12}\b(daily|every ?day|every (mon|tue|wed|thu|fri|sat|sun)\w*|(mon|tues|wednes|thurs|fri|satur|sun)days?|week(days?|ends?)|until|till|from|at|late|early|all (day|night)|year[- ]round|now|today|tomorrow)\b|\bsold out\b|\bselling fast\b|\b(seats?|spots?|places?|tickets?|tables?|space) (left|remaining|available)\b|\b(plenty|lots) of (seats?|spots?|space|tickets?|tables?|availability|room)\b|\b(un)?availab(le|ility)\b|\bwalk-?ins? welcome\b|\b(no|without) (need to book|(advance )?(booking|reservations?|tickets?))\b|\b(skip|no)[- ](the[- ])?(line|queue|crowds?|wait)s?\b|\bguaranteed\b/, // hours and availability
  /\b(\d+|half an|an|one|two|three|four|five|ten|fifteen|twenty|thirty|forty)\s?-?\s?(min|mins|minutes?|hrs?|hours?)\b.{0,20}\b(walk|drive|ride|away|from|on foot|by (bus|train|car|foot|taxi|metro|tram|boat|ferry|bike))\b/, // travel time
  /\b(instead of|replac\w*|swap\w*|cancel\w*|rebook\w*|reschedul\w*) (your|the|my|our|this|that)\b|\bskip (your|my|our)\b|\b(reservations?|bookings?|tickets?|tables?) (is |are |has been |have been |was |were )?(already |all )?(made|purchased|bought|issued|included|arranged|sorted|done)\b|\balready (made|purchased|bought|booked|arranged|reserved|paid)\b|\byour \w+ (has|have|is|was|will be) (been )?(now )?(moved|changed|shifted|set|ready|arranged|cancell?ed|booked)\b|\(\s?(confirmed|booked|paid|reserved)\s?\)|\b(slot|spot|place|seat|table) is (held|yours|waiting)\b/, // changes to a booking
  /\b\d{1,3}\s?%|\bhalf[- ]price\b|\bdiscount\w*\b|[₩฿₺₫₱]\s?\d|\b(kr|rs)\.?\s?\d|\d\s?(bucks|kr)\b|\b(entry|entrance|admission|fees?|costs?|priced?|budget)\b.{0,14}\b(\d+|ten|twelve|fifteen|twenty|thirty|forty|fifty)\b|\bno charge\b|\bcomplimentary\b|\bfree \w+ (visits?|tours?|tastings?)\b|\bgratis\b|\bgratuit\w*\b|無料|\b(entrada livre|livre entrada)\b/, // other ways to state a price
  /\bhalal\b|\bkosher\b|\bno nuts\b|\b(risk|hazard)[- ]free\b|\bno danger\b|\bsafely\b/,
  /\bworld[- ](class|famous)\b|\bhighly (recommended|acclaimed|regarded)\b|\bthe best\b|'s best\b|\bbest \w+ in\b|\bvoted\b|\btripadvisor\b|\btravell?ers'? choice\b|\bunbeatable\b|\breviewers?\b/,
  /\balways open\b|\bopens\b|\blast (entry|admission|tram|bus|train|metro|ferry)\b|\bwalk-?ins?\b|\bonly \w+ left\b|\bevery (\d+|five|ten|fifteen|twenty|thirty) (min|minutes)\b|\bin (\d+|five|ten|fifteen|twenty|thirty) minutes\b|\bhalf[- ]hour (drive|ride|walk)\b|\bwalking distance\b|\bshort walk\b|\baround the corner from your\b|\d['′] walk\b|\b\d+\s?h by\b/,
  /\byour (table|spot|seat|slot|hotel|tour|booking|reservation)\b|\byour \d+ ?(am|pm)\b|\bguest list\b|\bwe('ve| have) (arranged|got|saved|held)\b|\b(is|are|was|been) cancell?ed\b|\bheld under\b|\bconfirmed for\b|\b(moved|now|changed) (to|at) \d|\w cancell?ed$/,
  /\b(it's|it is|is|totally|completely) free\b|\bfree (to enter|for)\b|\b(from|only|just) \d+$|\brave reviews?\b|\bno risks?\b|\b(not|no) (required|needed)\b|\bnot (required|needed)\b|\bjavascript:|\bdata:/
].map(r => r.source).join("|"), "i");
const priceFields = /^(price|cost|estimatedCost|total|fare|rate|currency|budget)$/i;

/** A plain copy with a size limit. Getters, proxies, loops and huge answers all stop here, before any real work. */
function plainCopy(raw: unknown): unknown {
  let left = 6_000;
  const copy = (v: unknown, depth: number): unknown => {
    if (--left < 0 || depth > 5) throw Error("Too large");
    if (typeof v === "string") { if (v.length > 2_000) throw Error("Too large"); return v; }
    if (v === null || typeof v !== "object") return v;
    if (Array.isArray(v)) { if (v.length > 400) throw Error("Too large"); return Array.from(v, x => copy(x, depth + 1)); }
    const out = {}, keys = Object.keys(v);
    if (keys.length > 40) throw Error("Too large");
    for (const k of keys) Object.defineProperty(out, k, { value: copy((v as Record<string, unknown>)[k], depth + 1), enumerable: true, configurable: true, writable: true });
    return out;
  };
  return copy(raw, 0);
}

/** Word order, plurals and small words do not make a second "Tile class" a different thing. */
const terms = (t?: string) => new Set(plain(t).split(" ").filter(w => w && !/^(a|an|the|your|my|our|with|at|in|of|and|for|to)$/.test(w)).map(w => w.length > 4 ? w.replace(/(?<=ss|x|ch|sh)es$|(?<!s)s$/, "") : w));
function repeats(booked: string, title: string, place?: string) {
  const own = terms(booked), said = terms(title), where = terms(place), within = (a: Set<string>, b: Set<string>) => a.size > 0 && [...a].every(w => b.has(w));
  return within(own, said) || within(own, where) || (said.size > 1 && within(said, own));
}
/** Activities a new plan may not drop. */
const keeps = (p: TripPlan, a: Activity) => a.status !== "cancelled" && (a.status === "customer_confirmed" || a.status === "provider_confirmed" || a.priority === "must" || p.bookings.some(b => b.id === a.bookingId && isProtected(b)));

export type CandidateOptions = {
  /** Off by default. No word list catches every false claim, so free text needs its own review before customers see it. */
  keepDescriptions?: boolean;
};
export type CandidateResult = { ok: boolean; plan: TripPlan | null; issues: Issue[] };
/** Returns a new plan or null. The current plan is never changed, and bookings, legs, stays and evidence always come from it. */
export function validateCandidate(answer: unknown, current: TripPlan, { keepDescriptions = false }: CandidateOptions = {}): CandidateResult {
  let raw: unknown;
  try { raw = plainCopy(answer); } catch { return { ok: false, plan: null, issues: [issue("CANDIDATE_INVALID", "confirmed_conflict", [], "The suggested plan is too large or cannot be read.")] }; }
  const parsed = candidateSchema.safeParse(raw);
  if (!parsed.success) {
    const found = new Set<string>(), walk = (v: unknown, depth = 0): void => { if (depth < 6 && v && typeof v === "object") for (const [k, x] of Object.entries(v)) { if (priceFields.test(k)) found.add(k); walk(x, depth + 1); } };
    walk(raw);
    // Paths only. The model's own text is not echoed back.
    const where = [...new Set(parsed.error.issues.map(i => i.path.filter(p => typeof p === "string").join(".") || "root"))].slice(0, 10);
    return { ok: false, plan: null, issues: tidy([issue("CANDIDATE_INVALID", "confirmed_conflict", [], "The suggested plan does not have the required structure.", { facts: { fields: where.join(",") } }),
      ...(found.size ? [issue("CANDIDATE_PRICE_IGNORED", "confirmed_conflict", [], "The suggested plan includes prices with no source.")] : [])]) };
  }
  requirePlan(current);
  const c = parsed.data, { trip } = current, issues: Issue[] = [];
  const say = (...a: Parameters<typeof issue>) => { issues.push(issue(...a)); };
  if (c.tripId !== trip.id || c.stops.length !== trip.stops.length || c.stops.some((s, i) => s !== trip.stops[i].id)) say("CANDIDATE_TRIP_MISMATCH", "confirmed_conflict", [], "The suggested plan is for a different trip or route.");
  const hereOn = (day: number) => { const on = shiftLabel(trip.startOn, day - 1); return trip.stops.filter(s => (daysBetween(s.arriveOn, on) ?? -1) >= 0 && (daysBetween(on, s.leaveOn) ?? -1) >= 0); };
  const kept = current.activities.filter(a => keeps(current, a));
  const reservedIds = new Set([...kept, ...current.bookings, ...current.legs, ...current.stays, ...trip.stops].map(x => x.id)), used = new Set<string>();
  const taken = [...current.bookings.filter(isProtected).flatMap(b => [b.label, b.place?.precision === "venue" ? b.place.name : undefined]), ...current.activities.filter(a => a.status === "customer_confirmed" || a.status === "provider_confirmed").map(a => a.title)].filter((t): t is string => !!plain(t) && !/^(your )?reservation$/.test(plain(t)));
  const perDay = new Map<number, number>();
  for (const i of c.items) perDay.set(i.day, (perDay.get(i.day) ?? 0) + 1);
  if ([...perDay.values()].some(n => n > MAX_ITEMS_PER_DAY)) say("CANDIDATE_INVALID", "confirmed_conflict", [], "The suggested plan puts too much in one day.");
  for (const i of c.items) {
    if (used.has(i.id) || reservedIds.has(i.id)) say("CANDIDATE_INVALID", "confirmed_conflict", [i.id], "The suggested plan reuses an id.");
    used.add(i.id);
    if (i.day > trip.days || (i.day === trip.days && (i.start ?? 0) + (i.start === undefined ? 0 : i.minutes ?? 0) > 1440)) { say("OUTSIDE_TRIP_DATES", "confirmed_conflict", [i.id], "A suggested item is after the trip ends."); continue; }
    // A model may not send the group to a town or country that is not on that day's route.
    const here = hereOn(i.day);
    if (i.city && !here.some(s => isStop(current, i.city, s, i.country) || plain(`${s.name} ${s.country}`) === plain(i.city))) say("ACTIVITY_WRONG_STOP", "confirmed_conflict", [i.id], "A suggested item is in a city that is not on the route that day.");
    if (i.country && !here.some(s => country(s.country) === country(i.country))) say("PLACE_LABEL_CONFLICT", "confirmed_conflict", [i.id], "A suggested item is labelled with another country.");
    // "Prado Museum, Madrid" names a town too. Its last part must be on the route.
    const parts = i.place?.includes(",") ? i.place.split(",") : [], end = parts.pop();
    // "Pastéis de Belém, Belém" repeats its own district. Any other last part must be on the route.
    const town = end !== undefined && !` ${plain(parts.join(" "))} `.includes(` ${plain(end)} `) ? end : undefined;
    if (town && !here.some(s => isStop(current, town, s) || country(s.country) === country(town))) say("ACTIVITY_WRONG_STOP", "confirmed_conflict", [i.id], "A suggested place names somewhere that is not on the route that day.");
    if (i.start !== undefined && i.minutes === undefined) say("CANDIDATE_INVALID", "confirmed_conflict", [i.id], "A timed item needs a duration.");
    // Full-width and styled characters read the same to a person, so they are checked as plain ones.
    const all = [i.title, i.description, i.place, i.city, i.country, i.category].filter(Boolean).join(" ").normalize("NFKC");
    // A second "Tile class" beside the booked one would read as a replacement for it.
    if (taken.some(t => repeats(t, i.title, i.place))) say("BOOKING_DUPLICATE", "confirmed_conflict", [i.id], "A suggested item repeats something you have already booked.");
    if (untrusted.test(all) || privateFields(all).length) say("CANDIDATE_UNTRUSTED_TEXT", "confirmed_conflict", [i.id], "A suggested item contains a link, contact detail or instruction.");
    if (makesClaim(all) || overreach.test(all)) say("CANDIDATE_CLAIM", "confirmed_conflict", [i.id], "A suggested item states something the model cannot know.");
  }
  // Nepal plans come from the existing planner only, whatever route it accepted.
  if (hasNepalEvidence(...placeTexts(current), ...c.items.flatMap(i => [i.title, i.description, i.place, i.city, i.country, i.category]))) say("NEPAL_REVIEW", "confirmed_conflict", [], "The suggested plan may include a Nepal route. It needs the Nepal planner's review.");
  if (issues.length) return { ok: false, plan: null, issues: tidy(issues) };

  const activities = c.items.map((i): Activity => {
    const on = shiftLabel(trip.startOn, i.day - 1), here = hereOn(i.day), named = here.find(s => isStop(current, i.city, s, i.country) || plain(`${s.name} ${s.country}`) === plain(i.city));
    // On a travel day both stops are possible. The start time decides when a leg gives one, otherwise the later stop.
    const leaving = here.length > 1 && i.start !== undefined && current.legs.find(l => l.from === here[0].id && l.depart && labelOf(l.depart) === on);
    const before = leaving && i.start! < (parse(leaving.depart!)?.minute ?? 1440);
    const stop = named ?? (before ? here[0] : here[here.length - 1]) ?? trip.stops[0];
    return { id: i.id, stopId: stop.id, kind: i.kind, title: i.title, ...(i.description ? { description: i.description } : {}), ...(i.category ? { category: i.category } : {}), on,
      ...(i.start !== undefined ? { start: { local: `${on}T${hhmm(i.start)}` } } : {}), ...(i.minutes ? { durationMinutes: i.minutes } : {}),
      ...(i.place || i.city ? { place: { name: i.place ?? i.city!, ...(i.city ? { city: i.city } : {}), ...(i.country ? { country: i.country } : {}), precision: i.place ? "venue" as const : "city" as const } } : {}),
      status: "suggested", verification: "unverified" };
  });
  const plan: TripPlan = { ...structuredClone(current), activities: [...structuredClone(kept), ...activities] };
  // Problems that were already in the customer's own bookings are not the model's to fix.
  const base = { ...current, activities: kept }, old = new Map([...checkSchedule(base), ...checkContinuity(base), ...checkGeography(base), ...checkParty(base), ...checkQuality(base)].map(i => [i.id, i]));
  // Something held with an unknown time can hide a clash, so it is named every time and never dropped as an old problem.
  const timeless: Issue["code"][] = ["ACTIVITY_TIME_UNKNOWN", "BOOKING_SPAN_UNKNOWN", "ARRIVAL_TIME_UNKNOWN", "DEPARTURE_TIME_UNKNOWN"];
  const held = [...current.bookings.filter(isProtected), ...kept], rides = current.legs.filter(l => ["customer_confirmed", "provider_confirmed"].includes(l.status)), heldIds = new Set([...held, ...rides].map(x => x.id));
  // Another record of the same thing may give the whole time, but only when it holds the one time that is known. An old entry at another hour does not, and one ride of a tour does not say when the tour ends.
  const holds = (x: Booking | Activity, s: { start: Moment; end: Moment } | null) => { const [from, to, at] = [s?.start, s?.end, x.start ?? x.end].map(m => m && parse(m)); return !!from && !!to && !!at && from.dated === at.dated && (from.day - at.day) * 1440 + from.minute - at.minute <= (x.start ? 0 : -1) && (to.day - at.day) * 1440 + to.minute - at.minute >= (x.start ? 1 : 0); };
  const told = (x: Booking | Activity) => {
    if ("durationMinutes" in x && x.durationMinutes) return true;
    if (!("type" in x)) return holds(x, (b => b?.start && b.end ? { start: b.start, end: b.end } : null)("bookingId" in x && x.bookingId ? current.bookings.find(b => b.id === x.bookingId) : undefined));
    if (current.activities.some(a => a.bookingId === x.id && a.status !== "cancelled" && holds(x, span(a.start, a.end, a.durationMinutes)))) return true;
    if (!["flight", "train", "transfer"].includes(x.type)) return false;
    const live = current.legs.filter(l => l.status !== "cancelled"), own = live.filter(l => l.bookingId === x.id), all = own.length ? own : live.filter(l => !!x.start && l.depart?.local === x.start.local);
    return all.length > 0 && all.every(l => l.depart && l.arrive) && all.some(l => x.start ? l.depart!.local === x.start.local : l.arrive!.local === x.end!.local);
  };
  // An end that is not after the start tells nothing, so only the start is used.
  const upside = (x: Booking | Activity) => { const [a, b] = [x.start, x.end].map(m => m && parse(m)); return !!a && !!b && a.dated === b.dated && !("type" in x && ["flight", "train", "transfer", "stay"].includes(x.type)) && (b.day - a.day) * 1440 + b.minute - a.minute <= 0; };
  // A flight whose landing cannot be set against the item's clock tells only when it left.
  const known = withClocks(current);
  const unclear = (b: Booking, a: Activity) => { if (b.type !== "flight" || !b.start || !b.end || current.legs.some(l => l.bookingId === b.id && l.status !== "cancelled")) return false;
    const { to, with: all, across } = flightEnds(current, b);
    // It may be the first flight or the last one, so only a time after its landing in the place both end is clear.
    if (across) { const p = span(a.start, a.end, a.durationMinutes), e = parse(b.end), s = p && parse(p.start); return !(flightEnds(current, across).to === a.stopId && s && e && s.dated === e.dated && (s.day - e.day) * 1440 + s.minute - e.minute >= 0); } if (all.length > 1 && flightEnds(current, all[0]).from === a.stopId && clearOf(current, a, { start: all[0].start, stopId: a.stopId })) return false;
    return all[all.length - 1] === b && to !== a.stopId && !((b.end.zone || b.end.offset || (to && zoned(known, b.end, to).zone)) && zoned(known, { local: b.start.local }, a.stopId).zone); };
  const lost = held.flatMap(x => "type" in x && !upside(x) ? activities.filter(a => unclear(x, a) && !clearOf(current, a, { start: x.start, stopId: flightEnds(current, x).from ?? x.stopId })).map(a => issue("BOOKING_OVERLAP", "potential_conflict", [x.id, a.id], "A suggested item is after a flight you have booked leaves, and we can't tell when it lands.")) : []);
  // A time nobody can read protects as much as a missing one.
  const legible = <T extends Booking | Activity>(x: T): T => [x.start, x.end].every(m => !m || parse(m)) ? x : { ...x, start: x.start && parse(x.start) ? x.start : undefined, end: x.end && parse(x.end) ? x.end : undefined };
  // A flight with one time missing. Before it leaves the group is in one town, and after it lands in the other. It can take up to a day by any clock.
  const flown = (a: Activity, x: Pick<Booking, "start" | "end" | "stopId"> & { id: string; ends?: { from: string; to: string } }) => { const b = x.ends ? x : "type" in x && x.type === "flight" ? x as Booking : null, ends = x.ends ?? (b && flightEnds(current, b as Booking)), own = span(a.start, a.end, a.durationMinutes);
    if (!b || !own || (!ends!.from && !ends!.to)) return clearOf(current, a, x);
    const { from, to } = ends!, node = (b.start ? from : to) ?? "unplaced:" + b.id, at = { at: zoned(known, (b.start ?? b.end)!, node), node }, mine = (m: Moment) => ({ at: zoned(known, m, a.stopId), node: a.stopId });
    const early = gap(mine(own.end), at)?.min ?? -1, late = gap(at, mine(own.start))?.min ?? -1, wait = (m: number) => m >= 1440;
    // On a round trip to one town the other end is home, and the plans in between are clear by their dates.
    if (a.stopId === from) return b.start ? early >= 0 : wait(early);
    if (a.stopId === to) return b.start ? wait(late) : late >= 0;
    return b.start ? early >= 0 || wait(late) : late >= 0 || wait(early); };
  const near = [...held.map(legible).filter(x => !x.start !== !x.end && !("type" in x && x.type === "stay") && !told(x)), ...held.filter(upside).map(x => ({ id: x.id, start: x.start, end: undefined, stopId: x.stopId })), ...rides.filter(l => !l.depart !== !l.arrive).map(l => ({ id: l.id, start: l.depart, end: l.arrive, stopId: l.depart ? l.from : l.to, ...(l.mode === "flight" ? { ends: { from: l.from, to: l.to } } : {}) }))].flatMap(x => activities.filter(a => !flown(a, x)).map(a =>
    issue("BOOKING_OVERLAP", "potential_conflict", [x.id, a.id], x.start ? "A suggested item is after something you have booked starts, and its end is unknown." : "A suggested item is before something you have booked ends, and its start is unknown.")));
  const found = tidy([...lost, ...near, ...checkProtection(current, plan).issues, ...checkSchedule(plan), ...checkContinuity(plan), ...checkGeography(plan), ...checkParty(plan), ...checkQuality(plan)].filter(i => { const was = old.get(i.id); return i.class !== "verified" && (!was || worse(was, i) || (timeless.includes(i.code) && i.affected.some(id => heldIds.has(id)))); }));
  const unsupported = found.some(i => ["RATING_UNSUPPORTED", "AVAILABILITY_UNSUPPORTED", "SAFETY_CLAIM_UNSUPPORTED", "PRICE_CLAIM_UNSUPPORTED", "RESERVATION_UNSUPPORTED", "PLACE_UNVERIFIED", "PLACE_LABEL_CONFLICT", "ACTIVITY_WRONG_STOP", "FLIGHT_ASSUMED", "DEPARTURE_TEXT_TOO_EARLY", "BOOKING_OVERLAP"].includes(i.code) && i.class !== "missing_information");
  // Calling an item "rest" does not make room for it on top of something booked, even when the clash is only possible.
  const crowds = found.some(i => i.class === "potential_conflict" && i.affected.some(id => used.has(id)) && (i.code === "REST_OVERLAP" || (["ACTIVITY_OVERLAP", "BOOKING_OVERLAP", "ACTIVITY_BEFORE_ARRIVAL", "ACTIVITY_AFTER_DEPARTURE"].includes(i.code) && i.affected.some(id => reservedIds.has(id)))));
  // A booked item that may keep the group busy for part of a day is treated as busy.
  const within = found.some(i => i.code === "BOOKING_SPAN_UNKNOWN" && i.affected.some(id => used.has(id)) && current.bookings.some(b => i.affected.includes(b.id) && isProtected(b) && !passive(current, b)));
  const ok = !unsupported && !crowds && !within && !found.some(i => i.class === "confirmed_conflict");
  // The text was checked above. It is still left out unless the caller has its own review.
  if (!keepDescriptions) { const made = new Set(activities.map(a => a.id)); plan.activities = plan.activities.map(a => { if (!made.has(a.id)) return a; const { description, ...rest } = a; void description; return rest; }); }
  return { ok, plan: ok ? plan : null, issues: found };
}

/** Whether a suggestion is clear of an item with one known time: over before it starts, after it ends, or on another day. */
function clearOf(plan: TripPlan, a: Activity, x: Pick<Booking, "start" | "end" | "stopId">) {
  const own = span(a.start, a.end, a.durationMinutes), at = (x.start ?? x.end)!, day = parse(at), node = x.stopId ?? a.stopId;
  if (!own || !day) return true;
  const known = { at: zoned(plan, at, node), node }, mine = (m: Moment) => ({ at: zoned(plan, m, a.stopId), node: a.stopId });
  if (x.start) return daysBetween(labelOf(at), labelOf(own.start))! > 0 || (gap(mine(own.end), known)?.min ?? -1) >= 0;
  return daysBetween(labelOf(own.end), labelOf(at))! > 0 || (gap(known, mine(own.start))?.min ?? -1) >= 0;
}
const needWords: [(typeof accessNeeds)[number], RegExp][] = [["wheelchair", /wheel ?chair/i], ["step_free", /step[- ]?free|no (steps|stairs)|elevator|\blift\b/i], ["stroller", /stroller|pram|pushchair|buggy/i],
  ["limited_walking", /(limited|short|minimal|little) walk|mobility|cane|walker/i], ["hearing", /hearing|deaf/i], ["vision", /vision|visual|blind|sight/i]];
/** The least a model needs. Bookings become busy times. Customer notes, and access needs that fit no broad kind, stay here. */
export function candidateRequest(plan: TripPlan, feedback: Issue[] = []): RequestOf<"itinerary_candidates"> {
  const { trip, party } = plan, own = new Set([...plan.bookings, ...plan.legs, ...plan.stays, ...trip.stops].map(x => x.id).concat((party.constraints.access ?? []).map(a => a.need), plan.activities.filter(a => keeps(plan, a)).map(a => a.id))), dayOf = (on: string) => (daysBetween(trip.startOn, on) ?? 0) + 1;
  const must = new Set(plan.activities.filter(a => keeps(plan, a)).map(a => a.id));
  return { tripId: trip.id, pace: party.constraints.pace ?? "moderate", childAges: [...party.childAges], needs: accessNeeds.filter(n => party.constraints.access?.some(a => needWords.some(([k, test]) => k === n && test.test(a.need)))),
    stops: trip.stops.map(s => ({ id: s.id, name: s.name, country: s.country, days: Array.from({ length: dayOf(s.leaveOn) - dayOf(s.arriveOn) + 1 }, (_, i) => dayOf(s.arriveOn) + i) })),
    busy: blocks(plan).filter(b => b.booked || must.has(b.id)).flatMap(busy).filter(b => b.day >= 1 && b.day <= trip.days).slice(0, 100),
    // Ids of suggested items only. An issue can also list a need or a booking.
    // A gap in the customer's own journeys or bookings is not the model's to fix.
    feedback: feedback.filter(i => i.class !== "missing_information" || !i.affected.length || i.affected.some(id => !own.has(id))).slice(0, 100).map(i => ({ code: i.code, affected: i.affected.filter(id => /^[a-z0-9-]{1,60}$/i.test(id) && !own.has(id)).slice(0, 50) })) };
  /** Local clock times, split at midnight. A single known time blocks that minute. */
  function busy(b: Block) {
    const s = parse(b.start.at), e = parse(b.end.at);
    if (!s || !e || e.day - s.day > 60) return [];
    // Crossing the date line can land earlier by the clock. The rest of that day, or the start of it, is taken.
    if (e.day < s.day || (e.day === s.day && e.minute < s.minute)) return [...(b.leg?.from !== "home" ? [{ day: dayOf(s.on), start: s.minute, end: 1440 }] : []), ...(b.leg?.to !== "home" && e.minute ? [{ day: dayOf(e.on), start: 0, end: e.minute }] : [])];
    return Array.from({ length: e.day - s.day + 1 }, (_, i) => ({ day: dayOf(s.on) + i, start: i ? 0 : s.minute, end: i === e.day - s.day ? b.open ? e.minute + 1 : e.minute : 1440 })).filter(x => x.end > x.start);
  }
}
export type GenerationResult = { status: "accepted"; plan: TripPlan; issues: Issue[]; attempts: number } |
  { status: "unavailable"; /** The customer's plan, unchanged. */ plan: TripPlan; reason: ProviderErrorCode | "rejected"; issues: Issue[]; attempts: number };
/** Tries a bounded number of times, sends back issue codes only, and otherwise keeps the current plan. */
export async function generatePlan(current: TripPlan, provider: Provider<"itinerary_candidates"> | undefined, options: CallOptions & CandidateOptions): Promise<GenerationResult> {
  const limit = attemptLimit(options.maxAttempts, 2);
  let issues: Issue[] = [];
  for (let attempts = 1; attempts <= limit; attempts++) {
    const reply = await callProvider("itinerary_candidates", provider, candidateRequest(current, issues), { ...options, maxAttempts: 1 });
    if (!reply.ok) {
      if (attempts < limit && ["timeout", "unavailable", "rate_limited"].includes(reply.error)) continue;
      return { status: "unavailable", plan: current, reason: reply.error, issues, attempts };
    }
    const result = validateCandidate(reply.value, current, options);
    if (result.ok && result.plan) return { status: "accepted", plan: result.plan, issues: result.issues, attempts };
    issues = result.issues;
  }
  return { status: "unavailable", plan: current, reason: "rejected", issues, attempts: limit };
}
