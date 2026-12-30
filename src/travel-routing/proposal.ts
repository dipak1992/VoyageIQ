// Looks at a proposed plan beside the current one, for changes to journeys that a booking check alone can miss. It approves and stores nothing.
import { checkProtection, HOME, isProtected, type Authorization, type Leg, type ProtectionResult, type TripPlan } from "@/travel-intelligence";
import { live, planProblem } from "./input";
import { people } from "./people";
import { isVia } from "./places";

export type ProposalFinding = { code: "LEG_UNBOUND" | "LEG_REBOUND" | "ENDPOINT_CHANGED" | "TRAVELER_LOST" | "TRAVELER_CHANGED" | "JOURNEY_CONSTRAINT_CHANGED" | "STOP_REDEFINED" | "VENUE_CHANGED" | "ENTRY_TRAVELERS_DIFFER" | "ROUTE_EVIDENCE_CHANGED" | "PLAN_UNREADABLE"; affected: string[]; bookings: string[]; text: string };
export type ProposalResult = {
  /** True only when nothing here or in the protection check is waiting for an answer. It is still not an approval. */
  clear: boolean;
  /** The caller must stop and ask the customer. True for any open review, even when the protection check says ok. */
  needsAnswer: boolean;
  blocked: boolean;
  findings: ProposalFinding[];
  protection: ProtectionResult | null;
};
const text = (v: unknown): string => JSON.stringify(v ?? null, (_, x: unknown) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);
const firm = (s: string) => s === "customer_confirmed" || s === "provider_confirmed";

type Options = { authorized?: Authorization[]; routeBefore?: unknown; routeAfter?: unknown };
const unreadable = (): ProposalResult => ({ clear: false, needsAnswer: true, blocked: true, protection: null, findings: [{ code: "PLAN_UNREADABLE", affected: [], bookings: [], text: "The proposed plan could not be read." }] });
/** Anything that cannot be read is blocked, never passed. */
export function inspectProposal(before: TripPlan, after: TripPlan, options: Options = {}): ProposalResult {
  if (planProblem(before) || planProblem(after)) return unreadable();
  try { return inspect(before, after, options); } catch { return unreadable(); }
}
function inspect(before: TripPlan, after: TripPlan, options: Options): ProposalResult {
  const found: ProposalFinding[] = [], say = (code: ProposalFinding["code"], words: string, affected: string[], bookings: (string | undefined)[] = []) => { found.push({ code, affected: [...new Set(affected)].sort(), bookings: [...new Set(bookings.filter((b): b is string => !!b))].sort(), text: words }); };
  const protection = checkProtection(before, after, options.authorized ?? []);
  const held = new Set(before.bookings.filter(isProtected).map(b => b.id)), next = new Map(after.legs.map(l => [l.id, l])), fixed = (l: Leg) => firm(l.status) || (!!l.bookingId && held.has(l.bookingId));
  const was = people(before, new Map()), now = people(after, new Map());
  for (const old of live(before.legs)) {
    if (!fixed(old)) continue;
    const l = next.get(old.id);
    if (!l || l.status === "cancelled") { say("TRAVELER_LOST", "The proposal drops a booked journey.", [old.id], [old.bookingId]); continue; }
    if (old.bookingId !== l.bookingId) say(l.bookingId ? "LEG_REBOUND" : "LEG_UNBOUND", l.bookingId ? "The proposal ties a booked journey to another booking." : "The proposal separates a journey from its booking.", [old.id], [old.bookingId, l.bookingId]);
    if (old.from !== l.from || old.to !== l.to || old.mode !== l.mode) say("ENDPOINT_CHANGED", "The proposal changes where a booked journey goes, or how.", [old.id], [old.bookingId]);
    const constraint = (x: Leg) => text([x.connection, x.before, x.checkIn, x.after, x.durationMinutes]);
    if (constraint(old) !== constraint(l)) say("JOURNEY_CONSTRAINT_CHANGED", "The proposal changes the time allowed around a booked journey.", [old.id], [old.bookingId]);
    const a = was.of.get(old.id)!, b = now.of.get(old.id)!, lost = a.ids.filter(id => !b.ids.includes(id));
    if (lost.length) say("TRAVELER_LOST", "The proposal takes a traveler off a booked journey.", [old.id], [old.bookingId]);
    else if (text(a.ids) !== text(b.ids) || (a.sure && !b.sure)) say("TRAVELER_CHANGED", "The proposal changes who is on a booked journey.", [old.id], [old.bookingId]);
  }
  /* A journey can keep its stop id while the stop itself becomes another town. */
  for (const s of before.trip.stops) {
    const t = after.trip.stops.find(x => x.id === s.id), tied = [...live(before.legs).filter(l => fixed(l) && (l.from === s.id || l.to === s.id)).map(l => l.id), ...live(before.bookings).filter(b => held.has(b.id) && b.stopId === s.id).map(b => b.id), ...live(before.stays).filter(x => x.stopId === s.id && (firm(x.status) || held.has(x.bookingId ?? ""))).map(x => x.id)];
    if (tied.length && (!t || text([s.name, s.country, s.region, s.zone]) !== text([t.name, t.country, t.region, t.zone]))) say("STOP_REDEFINED", "The proposal changes a town that something booked depends on.", [s.id, ...tied], tied.filter(id => held.has(id)));
  }
  if (live(before.legs).some(l => fixed(l) && [l.from, l.to].includes(HOME)) && text([before.trip.origin, before.trip.originZone]) !== text([after.trip.origin, after.trip.originZone])) say("STOP_REDEFINED", "The proposal changes where the trip starts, and a booked journey depends on it.", live(before.legs).filter(l => fixed(l) && [l.from, l.to].includes(HOME)).map(l => l.id));
  for (const b of after.bookings) {
    const old = before.bookings.find(x => x.id === b.id);
    if (!old || !held.has(b.id) || b.status === "cancelled") continue;
    const entries = live(after.activities).filter(a => a.bookingId === b.id);
    for (const a of entries) {
      const prior = before.activities.find(x => x.id === a.id);
      if (text(old.place) !== text(b.place) || (prior && text(prior.place) !== text(a.place))) say("VENUE_CHANGED", "The proposal changes the venue of something booked.", [a.id], [b.id]);
      // An approval for new travelers on the booking does not say its entry follows.
      if (text([...(a.who ?? b.who ?? [])].sort()) !== text([...(b.who ?? a.who ?? [])].sort())) say("ENTRY_TRAVELERS_DIFFER", "A booking and its itinerary entry name different travelers.", [a.id], [b.id]);
    }
    if (!entries.length && text(old.place) !== text(b.place)) say("VENUE_CHANGED", "The proposal changes the venue of something booked.", [b.id], [b.id]);
  }
  /* The order, zones and travelers in the route evidence decide later checks, so a proposal may not rewrite them unseen. A new revision number alone is expected. */
  const facts = (x: unknown) => { const s = x && typeof x === "object" ? (x as { segments?: Record<string, unknown> }).segments ?? {} : {}; return Object.fromEntries(live(before.legs).filter(l => fixed(l) && s[l.id] !== undefined).map(l => [l.id, s[l.id]])); };
  const x = facts(options.routeBefore), y = facts(options.routeAfter), changed = Object.keys({ ...x, ...y }).filter(id => text(x[id]) !== text(y[id]));
  if (changed.length) say("ROUTE_EVIDENCE_CHANGED", "The proposal changes the route details of a booked journey.", changed);
  /* The time between two terminals is kept beside the legs, so a change there can hide a connection that is too short. */
  const ends = (leg: Leg) => [leg.id, ...[leg.from, leg.to].filter(isVia), ...[x[leg.id], y[leg.id]].flatMap(s => { const v = s as { fromPlaceId?: unknown; toPlaceId?: unknown } | undefined; return [v?.fromPlaceId, v?.toPlaceId]; })], moves = (p: TripPlan) => { const all = new Map<string, string[]>(); for (const t of p.transfers) all.set(t.from + "\n" + t.to, [...(all.get(t.from + "\n" + t.to) ?? []), text(t)].sort()); return new Map([...all].map(([k, l]) => [k, l.join()])); }, m0 = moves(before), m1 = moves(after);
  const moved = [...new Set([...m0.keys(), ...m1.keys()])].filter(k => m0.get(k) !== m1.get(k)).flatMap(k => live(before.legs).filter(l => fixed(l) && k.split("\n").some(id => ends(l).includes(id))).map(l => l.id));
  if (moved.length) say("JOURNEY_CONSTRAINT_CHANGED", "The proposal changes a transfer that a booked journey depends on.", moved);
  found.sort((a, b) => { const k = (f: ProposalFinding) => f.code + f.affected.join(); return k(a) < k(b) ? -1 : 1; });
  const needsAnswer = found.length > 0 || !protection.ok || !!protection.review?.length;
  return { clear: !needsAnswer, needsAnswer, blocked: !protection.ok, findings: found, protection };
}
