// Checks the shape of the plan and the optional route evidence before anything reads them. It reports problems and changes nothing.
import { HOME, resolve, type Leg, type Moment, type TripPlan } from "@/travel-intelligence";
import { validZone, wallOf } from "./clock";
import { limits, ROUTE_VERSION, type RouteSegment } from "./contracts";
import { isVia } from "./places";

const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown): x is string => typeof x === "string" && !!x.trim();
export const live = <T extends { status: string }>(all: T[]) => all.filter(x => x.status !== "cancelled");

/** A short reason when the plan cannot be read, or null. */
export function planProblem(plan: unknown): { reason: string; large?: boolean } | null {
  if (!object(plan) || plan.version !== "st4a.2") return { reason: "plan_version" };
  if (!object(plan.trip) || !text(plan.trip.id) || !Array.isArray(plan.trip.stops) || !object(plan.party)) return { reason: "plan_shape" };
  const lists = ["legs", "stays", "activities", "bookings", "transfers", "evidence"] as const;
  if (lists.some(k => !Array.isArray(plan[k]))) return { reason: "plan_shape" };
  const p = plan as unknown as TripPlan, members = p.party.members ?? [];
  if (!Array.isArray(members)) return { reason: "plan_shape" };
  if (p.legs.length > limits.legs || p.activities.length + p.bookings.length > limits.items || members.length > limits.members || p.trip.stops.length > limits.stops) return { reason: "too_large", large: true };
  if ([...p.legs, ...p.stays, ...p.activities, ...p.bookings, ...p.trip.stops, ...members].some(x => !object(x) || !text(x.id))) return { reason: "missing_id" };
  for (const all of [p.legs, p.stays, p.activities, p.bookings, p.trip.stops, members]) if (new Set(all.map(x => x.id)).size !== all.length) return { reason: "repeated_id" };
  // A leg and its booking may not share a name, or a finding about one would seem to be about the other.
  const ids = [...p.legs, ...p.activities, ...p.bookings, ...p.stays].map(x => x.id);
  if (new Set(ids).size !== ids.length) return { reason: "repeated_id" };
  if (p.trip.stops.some(s => !text(s.name) || s.id === HOME || isVia(s.id))) return { reason: "stop_shape" };
  const known = new Set([HOME, ...p.trip.stops.map(s => s.id)]);
  if (p.legs.some(l => !text(l.from) || !text(l.to) || [l.from, l.to].some(n => isVia(n) ? !n.slice(4).trim() : !known.has(n)))) return { reason: "unknown_endpoint" };
  if (live([...p.activities, ...p.bookings]).some(x => x.stopId !== undefined && !known.has(x.stopId))) return { reason: "unknown_stop" };
  if ([...p.activities, ...p.bookings].some(x => x.who !== undefined && !Array.isArray(x.who))) return { reason: "plan_shape" };
  // Every nested part that is read later. A part may be absent, but not something else.
  const none = (x: unknown) => x === undefined || x === null, word = (x: unknown) => none(x) || typeof x === "string", words = (x: object, keys: string[]) => keys.every(k => word((x as Record<string, unknown>)[k])), listOf = (x: unknown, ok: (y: Record<string, unknown>) => boolean) => none(x) || (Array.isArray(x) && x.every(y => object(y) && ok(y)));
  if (p.evidence.some(e => !object(e)) || p.transfers.some(t => !object(t) || !text(t.from) || !text(t.to))) return { reason: "plan_shape" };
  if (p.trip.stops.some(s => !words(s, ["country", "region", "zone", "arriveOn", "leaveOn"]) || !listOf(s.aliases, a => text(a.name) && word(a.evidenceId))) || !words(p.trip, ["origin", "originZone"])) return { reason: "plan_shape" };
  for (const x of [...p.activities, ...p.bookings]) if (!none(x.place) && (!object(x.place) || !words(x.place, ["id", "name", "city", "region", "country"]))) return { reason: "plan_shape" };
  if (p.activities.some(a => !words(a, ["on", "bookingId"]) || (!none(a.openingHours) && (!object(a.openingHours) || !Array.isArray(a.openingHours.periods) || !listOf(a.openingHours.periods, () => true))))) return { reason: "plan_shape" };
  return null;
}

const fields = new Set(["journeyId", "sequence", "fromPlaceId", "toPlaceId", "fromZone", "toZone", "sourceRef", "memberIds"]), top = new Set(["version", "tripId", "revision", "segments"]);
const opaque = /^[\p{L}\p{N}][\p{L}\p{N} :._'-]{0,79}$/u;
export type Sidecar = {
  state: "absent" | "used" | "partly_used" | "rejected"; reason?: string;
  segments: Map<string, RouteSegment>;
  /** Legs whose facts were set aside, and why. */
  refused: { leg: string; reason: string }[];
  /** Journeys that give one place in the order twice, or run in a direction the legs do not. */
  tangled: { legs: string[]; reason: string }[];
  /** Journeys with a missing part. */
  broken: { legs: string[] }[];
};
/** Everything about the whole object is checked first. One wrong header and none of it is used. */
export function readSidecar(plan: TripPlan, raw: unknown, zoneOf: (node: string) => string | undefined): Sidecar {
  const none = { segments: new Map<string, RouteSegment>(), refused: [], tangled: [], broken: [] };
  if (raw === undefined || raw === null) return { state: "absent", ...none };
  const reject = (reason: string): Sidecar => ({ state: "rejected", reason, ...none });
  if (!object(raw) || !object(raw.segments)) return reject("shape");
  if (raw.version !== ROUTE_VERSION) return reject("version");
  if (Object.keys(raw).some(k => !top.has(k))) return reject("unexpected_field");
  if (raw.tripId !== plan.trip.id) return reject("trip_mismatch");
  if (!text(plan.trip.revision)) return reject("plan_has_no_revision");
  if (raw.revision !== plan.trip.revision) return reject("revision_mismatch");
  const entries = Object.entries(raw.segments).sort(([a], [b]) => a < b ? -1 : 1), legs = new Map(plan.legs.map(l => [l.id, l]));
  if (entries.some(([id]) => !legs.has(id))) return reject("unknown_leg");
  if (entries.some(([, s]) => !object(s) || Object.keys(s).some(k => !fields.has(k)))) return reject("unexpected_field");
  const refs = new Set([...plan.evidence, ...plan.bookings, ...plan.legs].map(x => x.id)), nodes = new Set([HOME, ...plan.trip.stops.map(s => s.id)]), people = new Set((plan.party.members ?? []).map(m => m.id));
  const segments = new Map<string, RouteSegment>(), refused: Sidecar["refused"] = [];
  for (const [id, value] of entries) {
    const leg = legs.get(id)!, s = value as RouteSegment, why = problem(leg, s);
    if (why) refused.push({ leg: id, reason: why });
    else if (leg.status !== "cancelled") segments.set(id, s);
  }
  function problem(leg: Leg, s: RouteSegment): string | null {
    if (leg.status === "cancelled") return "leg_cancelled";
    if ((s.journeyId === undefined) !== (s.sequence === undefined) || (s.sequence !== undefined && (!Number.isInteger(s.sequence) || s.sequence < 0 || s.sequence >= limits.legs))) return "sequence_shape";
    if ([s.journeyId, s.fromPlaceId, s.toPlaceId, s.sourceRef].some(x => x !== undefined && (typeof x !== "string" || !opaque.test(x)))) return "reference_shape";
    if ([s.fromZone, s.toZone].some(z => z !== undefined && !validZone(z))) return "zone_invalid";
    if (s.memberIds !== undefined && (!Array.isArray(s.memberIds) || !s.memberIds.length || new Set(s.memberIds).size !== s.memberIds.length || s.memberIds.some(m => typeof m !== "string" || !people.has(m)))) return "members_unknown";
    if (s.sourceRef !== undefined && !refs.has(s.sourceRef)) return "source_unknown";
    if (s.sourceRef !== undefined && s.sourceRef !== leg.id && s.sourceRef !== leg.bookingId &&
        !plan.evidence.some(e => e.id === s.sourceRef && (e.id === leg.evidenceId ||
          plan.bookings.some(b => b.id === leg.bookingId && b.evidenceId === e.id)))) return "source_unrelated";
    if (plan.evidence.some(e => e.id === s.sourceRef && e.verification === "conflicting")) return "source_conflicting";
    for (const [place, node] of [[s.fromPlaceId, leg.from], [s.toPlaceId, leg.to]] as const) if (place !== undefined && place !== node && (nodes.has(place) || isVia(place))) return "endpoint_mismatch";
    for (const [zone, at, node] of [[s.fromZone, leg.depart, leg.from], [s.toZone, leg.arrive, leg.to]] as const) if (zone && !sameClock(zone, at, zoneOf(node))) return "zone_mismatch";
    return null;
  }
  const tangled: Sidecar["tangled"] = [], broken: Sidecar["broken"] = [], journeys = new Map<string, [string, number][]>();
  for (const [id, s] of segments) if (s.journeyId !== undefined) journeys.set(s.journeyId, [...(journeys.get(s.journeyId) ?? []), [id, s.sequence!]]);
  for (const list of journeys.values()) {
    list.sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
    const ids = list.map(([id]) => id), at = (i: number) => legs.get(ids[i])!;
    if (list.some(([, n], i) => i > 0 && n === list[i - 1][1])) tangled.push({ legs: ids, reason: "sequence_repeated" });
    else if (list.some(([, n], i) => n !== i)) broken.push({ legs: ids });
    else if (ids.some((_, i) => i > 0 && at(i - 1).to !== at(i).from)) tangled.push({ legs: ids, reason: "sequence_does_not_join" });
  }
  // The order of a tangled journey proves nothing. Its other facts still stand.
  for (const t of tangled) for (const id of t.legs) { const kept = { ...segments.get(id)! }; delete kept.journeyId; delete kept.sequence; segments.set(id, kept); }
  return { state: refused.length || tangled.length ? "partly_used" : "used", segments, refused, tangled, broken };
}
/** Two zone names agree when they give the same clock at the time in question, or in winter and summer when there is no time. */
function sameClock(zone: string, at: Moment | undefined, place: string | undefined): boolean {
  const own = at?.zone ?? (at?.offset ? undefined : place), same = (a: Moment, b: Moment) => { const x = resolve(a), y = resolve(b); return x.ok && y.ok ? x.ms === y.ms : !x.ok && !y.ok && x.reason === y.reason; };
  const dated = !!at && !!wallOf(at.local)?.dated;
  if (dated && at.offset) { const r = resolve({ local: at.local, offset: at.offset, zone }); return r.ok && (!own || resolve({ local: at.local, offset: at.offset, zone: own }).ok); }
  if (!own || own === zone) return true;
  return dated ? same({ local: at.local, zone }, { local: at.local, zone: own }) : ["2027-01-15T12:00", "2027-07-15T12:00"].every(local => same({ local, zone }, { local, zone: own }));
}
