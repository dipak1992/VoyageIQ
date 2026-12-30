import { HOME, resolve, type TripPlan } from "@/travel-intelligence";
import { ROUTE_VERSION, type RouteEvidence, type RouteSegment } from "@/travel-routing";

export type Segment = RouteSegment;
const opaque = /^[a-zA-Z0-9][a-zA-Z0-9_:.\-]{0,79}$/;
function requireFact(ok: unknown): asserts ok {
  if (!ok) throw Error("Clarify the segments and travelers for this journey.");
}
const internal = (x: unknown): x is string =>
  typeof x === "string" && opaque.test(x) && !["constructor","prototype","__proto__"].includes(x);
const unique = (xs: string[]) => xs.every(internal) && new Set(xs).size === xs.length;

// This boundary accepts only server-owned, versioned evidence. A bare projection
// below is for records already bound to the active ledger by the transaction.
export function validateRoute(plan: TripPlan, raw: unknown): RouteEvidence {
  const r = raw as RouteEvidence;
  requireFact(r && typeof r === "object" && Object.keys(r).sort().join() === "revision,segments,tripId,version" &&
    r.version === ROUTE_VERSION && r.tripId === plan.trip.id && r.revision === plan.trip.revision);
  return project(plan, r.segments);
}

export function project(plan: TripPlan, records: Record<string, Segment>): RouteEvidence {
  const { id: tripId, revision, stops } = plan.trip;
  requireFact(plan.version === "st4a.2" && revision && tripId && records && typeof records === "object" && !Array.isArray(records));
  const members = (plan.party.members ?? []).map(m => m.id);
  requireFact(unique(members) && unique([...plan.legs,...plan.bookings,...plan.evidence].map(x=>x.id)) &&
    unique(stops.map(s=>s.id)) && stops.every(s=>s.id!==HOME && !s.id.startsWith("via:")));
  const groups = new Map<string, typeof plan.legs>();
  const segments: Record<string, Segment> = {};
  const active = plan.legs.filter(l=>l.status!=="cancelled");
  for (const [id, s] of Object.entries(records)) {
    const leg = active.find(l=>l.id===id);
    requireFact(leg && !("who" in leg) && ["flight","train"].includes(leg.mode) &&
      s && typeof s==="object" && Object.keys(s).every(k=>["journeyId","sequence","fromPlaceId","toPlaceId","fromZone","toZone","sourceRef","memberIds"].includes(k)) &&
      internal(s.journeyId) && internal(s.sourceRef) && Number.isSafeInteger(s.sequence) && s.sequence! >= 0);
    const b = plan.bookings.find(b=>b.id===leg.bookingId);
    requireFact(b && b.type===leg.mode && b.status!=="cancelled" && b.who?.length && unique(b.who) && b.who.every(m=>members.includes(m)));
    requireFact(s.memberIds===undefined || (Array.isArray(s.memberIds) && unique(s.memberIds) && s.memberIds.length===b.who.length && s.memberIds.every(m=>b.who!.includes(m))));
    const proof = plan.evidence.find(e=>e.id===s.sourceRef);
    requireFact(s.sourceRef===b.id || s.sourceRef===id || (proof && proof.verification==="verified" &&
      !["unknown","fictional_example"].includes(proof.source) && (proof.id===leg.evidenceId || proof.id===b.evidenceId)));
    for (const [node, place, zone, at] of [[leg.from,s.fromPlaceId,s.fromZone,leg.depart],[leg.to,s.toPlaceId,s.toZone,leg.arrive]] as const) {
      const stop = stops.find(x=>x.id===node);
      requireFact(node===HOME || stop || /^via:[\w-]+$/.test(node));
      if (place !== undefined && place!==node)
        requireFact(internal(place) && !stops.some(x=>x.id===place || x.name===place) &&
          (/^(airport|terminal|station):[\w.-]+$/.test(place) || /^(A[12]|HUB)$/.test(place)));
      const known = at?.zone ?? (node===HOME ? plan.trip.originZone : stop?.zone);
      if (zone !== undefined) {
        requireFact(typeof zone==="string" && (zone==="UTC" || zone.includes("/")) && (!known || known===zone));
        new Intl.DateTimeFormat("en",{timeZone:zone});
      }
      if (at && (zone || known || at.offset)) {
        if (at.local.startsWith("day-")) requireFact(!at.offset || !(zone || known));
        else requireFact(resolve({...at,zone:zone ?? known}).ok);
      }
    }
    segments[id] = { ...s, memberIds: [...b.who] };
    const list = groups.get(s.journeyId) ?? [];
    list.push(leg);
    groups.set(s.journeyId,list);
  }
  for (const leg of active) {
    if (leg.mode==="flight" || leg.mode==="train") requireFact(segments[leg.id]);
    if (!leg.to.startsWith("via:")) continue;
    for (const n of active.filter(n=>n.from===leg.to)) {
      const a=segments[leg.id], b=segments[n.id];
      requireFact(a && b && a.journeyId===b.journeyId && a.sequence!+1===b.sequence);
    }
  }
  for (const list of groups.values()) {
    list.sort((a,b)=>segments[a.id].sequence!-segments[b.id].sequence!);
    list.forEach((l,i)=>{
      const prev=list[i-1], a=prev && segments[prev.id], b=segments[l.id];
      requireFact(b.sequence===i && (!prev || (prev.to===l.from &&
        (!a.toZone || !b.fromZone || a.toZone===b.fromZone))));
    });
  }
  return {version:ROUTE_VERSION,tripId,revision,segments};
}
