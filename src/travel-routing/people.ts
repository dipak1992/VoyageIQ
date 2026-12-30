// Who is on each leg and at each item. A leg names nobody itself: only its booking, or route evidence, can.
import type { Leg, TripPlan } from "@/travel-intelligence";
import type { RouteSegment } from "./contracts";
import { live } from "./input";

/** Stands for the whole group when no travelers are listed. */
export const GROUP = "group";
export type Riders = { ids: string[]; sure: boolean; /** Nobody is named, so it is taken as the whole group. Two such journeys at once more likely mean a split group. */ implied?: boolean; reason?: "split_group" | "unknown_traveler" | "no_member_list" | "disagreement" | "booking_missing" | "booking_cancelled" };
export type People = { all: string[]; listed: boolean; divided: boolean; of: Map<string, Riders> };

const transport = ["flight", "train", "transfer"];
export function people(plan: TripPlan, segments: Map<string, RouteSegment>): People {
  const ids = (plan.party.members ?? []).map(m => m.id).sort(), all = ids.length ? ids : [GROUP], known = new Set(ids), legs = live(plan.legs);
  const bookings = new Map(plan.bookings.map(b => [b.id, b])), linked = new Set(legs.map(l => l.bookingId));
  const some = (who?: string[]) => !!who && (!ids.length || who.length < ids.length || who.some(id => !known.has(id)));
  // Once one journey is only for some people, a journey that names nobody no longer says who is on it.
  const size = ids.length || plan.party.adults + plan.party.children + plan.party.infants;
  const divided = !!plan.party.split || live(plan.bookings).some(b => (linked.has(b.id) || transport.includes(b.type)) && some(b.who)) || [...segments.values()].some(s => some(s.memberIds));
  const riders = (l: Leg): Riders => {
    const b = l.bookingId === undefined ? undefined : bookings.get(l.bookingId), named = segments.get(l.id)?.memberIds;
    if (l.bookingId !== undefined && !b) return { ids: all, sure: false, reason: "booking_missing" };
    if (b?.status === "cancelled") return { ids: valid(b.who) ?? all, sure: false, reason: "booking_cancelled" };
    if (b?.who) {
      if (!ids.length) return { ids: all, sure: false, reason: "no_member_list" };
      const who = valid(b.who);
      if (!who) return { ids: all, sure: false, reason: "unknown_traveler" };
      if (named && [...named].sort().join("\n") !== who.join("\n")) return { ids: [...new Set([...who, ...named])].sort(), sure: false, reason: "disagreement" };
      return { ids: who, sure: true };
    }
    if (named) return { ids: [...named].sort(), sure: true };
    return divided && ids.length !== 1 ? { ids: all, sure: false, reason: "split_group" } : { ids: all, sure: true, ...(size > 1 ? { implied: true } : {}) };
  };
  function valid(who?: string[]) { const list = who && [...new Set(who)].sort(); return list?.length && list.every(id => known.has(id)) ? list : null; }
  return { all, listed: ids.length > 0, divided, of: new Map(legs.map(l => [l.id, riders(l)])) };
}
/** `each` false means nobody said who goes, so a clash is certain only when it holds for every possible traveler. */
export function attendees(p: People, who: string[] | undefined): { ids: string[]; each: boolean } {
  if (who) return who.length && p.listed && who.every(id => p.all.includes(id)) ? { ids: [...new Set(who)].sort(), each: true } : { ids: p.all, each: false };
  return { ids: p.all, each: !p.divided || (p.listed && p.all.length === 1) };
}
