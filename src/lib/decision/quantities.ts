import type { Unit } from "./contract";
type Basic = { travelers: number; days: number; kids?: number; details?: { rooms?: number; infants?: number } };
export function costQuantities(input: Basic, nights: number): Record<Unit, number> {
  const { travelers, kids = 0, days, details } = input;
  const infants = details?.infants ?? 0;
  const rooms = details?.rooms ?? Math.ceil(travelers / 2);
  return { traveler: travelers, adult: travelers - kids - infants, child: kids, infant: infants,
    room: rooms, night: nights, "room-night": rooms * nights, "traveler-day": travelers * days,
    day: days, booking: 1, group: 1, trip: 1, vehicle: 1 };
}
