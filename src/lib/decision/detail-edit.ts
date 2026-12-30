import type { ItineraryItem } from "@/types/trip";
import { z } from "zod";
import { checkGenericRoute, routePlaces } from "@/lib/nepal/identity";
import { Conflict } from "@/lib/commerce/core";
import { tripInputSchema } from "@/lib/validators/trip-input";
import type { Snapshot } from "./snapshot";
import { calendarToday, pastDeparture, ordinal, shiftDate } from "./calendar";
import { calculate } from "./engine";

const edit = z.strictObject({
  departureCity: z.string().trim().min(1).max(120),
  travelers: z.number().int().positive().max(20),
  kids: z.number().int().nonnegative().max(19),
  kidAges: z.array(z.number().int().min(0).max(17)).max(19),
  confirm: z.literal(true),
  details: z.strictObject({
    adults: z.number().int().positive().max(20),
    infants: z.number().int().nonnegative().max(19),
    rooms: z.number().int().positive().max(20).optional(),
    destinations: z.array(z.string().trim().min(1).max(80)).min(1).max(3),
  }),
});

type SavedStop = {
  destinationSlug: string;
  destination: { name: string; country: string };
  daysAllocated: number;
  itineraryDays: {
    theme: string; dayNumber: number; summary: string;
    items: { title: string; location: string | null; orderIndex: number; type: string;
      duration: number; timeSlot: string; description: string; estimatedCost: number }[];
  }[];
};

// Only an existing ordered set can carry its own itinerary and historical price evidence.
// Derive scope, charges, currency, exclusions and protections exclusively from the saved input.
export function editDetails(saved: Snapshot, raw: unknown, stops: SavedStop[]) {
  const parsed = edit.safeParse(raw);
  if (!parsed.success) throw new Conflict("Confirm the route, party, rooms and existing costs.", 400);
  const { departureCity, travelers, kids, kidAges, details: patch } = parsed.data;
  const { input, decision } = saved;
  const previous = input.details ?? {};
  const route = patch.destinations;
  checkGenericRoute(input, ...route, ...stops.flatMap(s => [s.destinationSlug,
    s.destination.name, s.destination.country, ...routePlaces(s.itineraryDays)]),
    ...decision.allocations.flatMap(a => [a.name, a.country]));
  if (route.length !== stops.length || stops.length !== decision.allocations.length ||
      new Set(route).size !== route.length || stops.some((s,i) => {
        const a = decision.allocations[i];
        return a.name !== s.destination.name || a.country !== s.destination.country ||
          a.days !== s.daysAllocated || !route.includes(a.name);
      })) throw new Conflict("Reorder the saved stops only. Check a new trip to add or replace destinations.");
  if (kidAges.length !== kids || (decision.nights && !patch.rooms))
    throw new Conflict("Enter every child’s age and confirm rooms.",400);
  const moved = route.some((place,i) => stops[i].destination.name !== place);
  const party = travelers !== input.travelers || kids !== (input.kids ?? 0) ||
    patch.infants !== (previous.infants ?? 0) || JSON.stringify(kidAges) !== JSON.stringify(input.kidAges ?? []);
  const origin = departureCity !== input.departureCity;
  const occupancy = patch.rooms !== previous.rooms;
  if (!moved && !party && !origin && !occupancy) return null;
  if ((moved && (previous.checkIn || previous.overnightAfterDays?.length)) ||
      previous.constraints?.length || previous.bookings?.length ||
      previous.locked?.some(c => moved || party || (occupancy && c === "accommodation") ||
        (origin && ["flights","airport_transfer","intercity"].includes(c))))
    throw new Conflict("A protected arrangement conflicts with this change. Keep the booking or check a new trip.");
  const updated = tripInputSchema.safeParse({
    ...input, departureCity, travelers, kids, kidAges,
    ...(origin && { departureCountry: undefined }),
    ...(party && { travelerType: kids || patch.infants ? "family" : travelers === 1 ? "solo" : travelers === 2 ? "couple" : "friends" }),
    ...(moved && { specificDestination: route.join(", ").length <= 100 ? route.join(", ") : undefined }),
    details: {
      ...previous, ...patch,
      destinations: moved ? route : previous.destinations,
      sources: { ...previous.sources, travelers:"confirmed", departureCity:"confirmed",
        ...(patch.rooms && {rooms: "confirmed"}), ...(moved && {destination:"confirmed"}) },
    },
  });
  if (!updated.success) throw new Conflict("Check party, ages and room counts against prices already paid.",400);
  const ordered = route.map(name => stops.findIndex(s=>s.destination.name === name));
  const itineraryStops = ordered.map(i => {
    const s = stops[i];
    return {
      ...decision.allocations[i], daysAllocated:s.daysAllocated,
      itinerary: s.itineraryDays.length ? s.itineraryDays.map(d=>({
        ...d, items:d.items.map(item=>({
          ...item, location:item.location ?? undefined,
          type: item.type === "activity" || item.type === "meal" || item.type === "transport" ?
            item.type as ItineraryItem["type"] : "rest" as const,
        })),
      })) : undefined,
    };
  });
  // A quote covered the previous party, departure and route only. Never carry it to a new flight.
  const fare = !origin && !moved && !party && decision.lines.find(l => l.source==="provider" && l.category==="flights");
  const revised = calculate(updated.data, itineraryStops, decision.lines.flatMap(l=>l.rate ? [l.rate] : []),
    () => fare && fare.original && fare.asOf
      ? { range:fare.original, currency:fare.currency, provider:fare.explanation, asOf:fare.asOf } : null);
  return {
    snapshot: { input:updated.data, decision:revised },
    route: moved ? ordered.map(i => stops[i].destinationSlug) : undefined,
  };
}

const datePatch = z.strictObject({
  departureDate:z.string(), confirm:z.literal(true), timeZone:z.string().max(80).optional(),
});

// Never merge submitted plan fields here. Rebuild from the owner's current snapshot.
export function editDates(saved: Snapshot, raw: unknown, stops: SavedStop[]) {
  const parsed = datePatch.safeParse(raw);
  if (!parsed.success) throw new Conflict("Confirm the new date and review all prices.",400);
  const {departureDate,timeZone} = parsed.data;
  const {input,decision} = saved;
  const details = input.details ?? {};
  checkGenericRoute(input,...stops.flatMap(s=>[s.destinationSlug,s.destination.name,s.destination.country,
    ...routePlaces(s.itineraryDays)]),...decision.allocations.flatMap(a=>[a.name,a.country]));
  if (details.bookings?.length || details.locked?.length || details.constraints?.length ||
      details.startInstant || details.endInstant || (details.checkIn && !input.departureDate))
    throw new Conflict("A protected booking or timed arrangement conflicts with these dates. Your original trip is unchanged.",400);
  try {
    const start = ordinal(departureDate);
    if (pastDeparture(departureDate,calendarToday(timeZone))) throw Error();
    if (departureDate===input.departureDate) return null;
    const delta = input.departureDate ? start-ordinal(input.departureDate) : 0;
    const month = Number(departureDate.slice(5,7));
    const updated = tripInputSchema.parse({...input, departureDate,
      season:month<3 || month===12?"winter":month<6?"spring":month<9?"summer":"fall",
      details:{...details, sources:{...details.sources, dates:"confirmed"},
        returnDate:shiftDate(departureDate,input.days-1),
        checkIn:details.checkIn && shiftDate(details.checkIn,delta),
        checkOut:details.checkOut && shiftDate(details.checkOut,delta),
      }});
    // Drop provider fare evidence. Retain the recorded rates and explicitly reconfirmed costs.
    const revised = calculate(updated, decision.allocations.map(a=>({...a,daysAllocated:a.days})),
      decision.lines.flatMap(l=>l.rate?[l.rate]:[]),()=>null);
    if (revised.nights!==decision.nights) throw Error();
    revised.feasibility=decision.feasibility;
    return {snapshot:{input:updated,decision:revised},shiftDates:true};
  } catch {
    throw new Conflict("Use today or a later local date and keep the existing stay length.",400);
  }
}
