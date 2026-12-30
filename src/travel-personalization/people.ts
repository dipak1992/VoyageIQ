// Who takes part in what. An unknown list is never read as "everyone" once the group travels apart.
import { type Leg, type TripPlan } from "@/travel-intelligence";
import type { RouteAssessment } from "@/travel-routing";
import { live, people } from "./read";

/** `yes`: named, or the whole group. `maybe`: nobody said, or two records disagree. */
export type Who = { yes: string[]; maybe: string[] };
export type Crowd = { all: string[]; divided: boolean; who: (a?: string[], b?: string[]) => Who; riders: (l: Leg) => Who };
const transport = ["flight", "train", "transfer"];
export const share = (a: string[], b: string[]) => a.filter(x => b.includes(x));

export function crowd(plan: TripPlan, route: RouteAssessment): Crowd {
  const all = people(plan.party), known = new Set(plan.party.members?.map(m => m.id)), linked = new Set(live(plan.legs).map(l => l.bookingId)), bookings = new Map(plan.bookings.map(b => [b.id, b]));
  const valid = (who?: string[]) => who?.length && who.every(id => known.has(id)) ? [...new Set(who)].sort() : null;
  const doubted = new Set([...route.questions, ...route.possible].filter(f => f.code === "TRAVELERS_UNKNOWN" || f.code === "TRAVELERS_CONFLICT").flatMap(f => f.legs));
  const divided = all.length > 1 && (!!plan.party.split || live(plan.bookings).some(b => (linked.has(b.id) || transport.includes(b.type)) && !!b.who && valid(b.who)?.length !== all.length) || route.journeys.some(j => j.members.length > 0 && j.members.length < all.length && j.members.every(m => known.has(m))));
  const nobody: Who = divided ? { yes: [], maybe: all } : { yes: all, maybe: [] };
  const who = (a?: string[], b?: string[]): Who => {
    if (!a && !b) return nobody;
    const x = a && valid(a), y = b && valid(b);
    if ((a && !x) || (b && !y)) return { yes: [], maybe: all };
    if (!x || !y) return { yes: (x ?? y)!, maybe: [] };
    // The booking and its itinerary entry name different people. Only those on both lists are sure.
    return { yes: share(x, y), maybe: [...new Set([...x, ...y])].filter(m => !(x.includes(m) && y.includes(m))).sort() };
  };
  const riders = (l: Leg): Who => {
    const b = l.bookingId === undefined ? undefined : bookings.get(l.bookingId), named = b?.who && valid(b.who);
    if (l.bookingId !== undefined && (!b || b.status === "cancelled")) return { yes: [], maybe: named || all };
    if (doubted.has(l.id)) return { yes: [], maybe: all };
    if (b?.who) return named ? { yes: named, maybe: [] } : { yes: [], maybe: all };
    if (!divided) return nobody;
    // The route assessment may have settled it from route details.
    const on = [...new Set(route.journeys.filter(j => j.legs.includes(l.id)).flatMap(j => j.members))].filter(m => known.has(m)).sort();
    return on.length ? { yes: on, maybe: [] } : nobody;
  };
  return { all, divided, who, riders };
}
