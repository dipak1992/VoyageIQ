// Maps today's saved trips to the ST-4A plan. It copies what the customer supplied and leaves the rest unknown.
import type { ItineraryDay, TripInputData } from "@/types/trip";
import type { Snapshot } from "@/lib/decision/snapshot";
import { CONTRACT_VERSION, HOME, type Activity, type Booking, type DateLabel, type Leg, type Moment, type Stop, type TripPlan } from "./contracts";
import { plain } from "./geography";
import { zoned } from "./journey";
import { gap, hhmm, shiftLabel } from "./time";

export type PlanExtras = {
  id?: string; revision?: string;
  /** The saved days in order, across all stops. */
  itinerary?: ItineraryDay[];
  originZone?: string;
  /** Zone for each stop, by position. */
  zones?: (string | undefined)[];
};
const at = (on: DateLabel, minute: number): Moment => ({ local: `${on}T${hhmm(minute)}` });
const slot = /^(\d\d:\d\d)-(\d\d:\d\d)$/;

export function planFromSnapshot({ input, decision }: Snapshot, extras: PlanExtras = {}): TripPlan {
  const d = input.details ?? {}, start: DateLabel = input.departureDate ?? "day-1";
  const overnight = d.overnightAfterDays ?? [];
  // Overnight travel from day 1 means the first stop is reached on a later local day.
  let lead = 0;
  while (overnight.includes(lead + 1)) lead++;
  let first = 0;
  const stops: Stop[] = decision.allocations.map((a, i, all) => {
    const from = first;
    first += a.days;
    const zone = extras.zones?.[i];
    // A night of travel after the last day here means the group left that evening, not the next morning.
    // The app reads the departure time on the trip's last day, so the final stop always runs to the end.
    const final = i === all.length - 1;
    let leave = final ? input.days - 1 : first;
    const arrive = i ? from : Math.min(lead, a.days - 1);
    while (!final && leave > arrive && overnight.includes(leave)) leave--;
    return { id: `stop-${i + 1}`, name: a.name, country: a.country, ...(zone ? { zone } : {}), days: a.days, nights: a.nights,
      arriveOn: shiftLabel(start, arrive), leaveOn: shiftLabel(start, leave) };
  });
  const last = shiftLabel(start, input.days - 1);
  /** On the day the group changes city, the saved trip does not say which one a booking is in. */
  const moving = (day: number) => { let n = 0; return decision.allocations.slice(0, -1).some(a => (n += a.days) + 1 === day); };
  const stopOn = (day: number) => { let n = 0; return stops[decision.allocations.findIndex(a => (n += a.days) >= day)] ?? stops[stops.length - 1]; };

  // The app prices air travel by default. That default is not evidence of a flight, so only an explicit choice counts.
  const mode = d.mode === "air" ? "flight" as const : "unknown" as const, legs: Leg[] = [];
  const returnsHome = d.mode === "local" ? false : decision.flight.type === "return";
  if (d.mode !== "local") {
    if (d.mode || d.arrivalMinute !== undefined) legs.push({ id: "leg-out", from: HOME, to: stops[0].id, mode, status: "unconfirmed",
      ...(d.startInstant ? { depart: localAt(d.startInstant) } : {}), ...(d.arrivalMinute !== undefined ? { arrive: at(stops[0].arriveOn, d.arrivalMinute) } : {}) });
    if (returnsHome && (d.mode || d.departureMinute !== undefined)) legs.push({ id: "leg-home", from: stops[stops.length - 1].id, to: HOME, mode, status: "unconfirmed",
      ...(d.departureMinute !== undefined ? { depart: at(stops[stops.length - 1].leaveOn, d.departureMinute) } : {}) });
  }
  // Only the arrival time is saved. When its date cannot be right, the date is left for the customer to give.
  const out = legs.find(l => l.id === "leg-out");
  if (out?.depart && out.arrive) {
    const trial = { trip: { stops } } as TripPlan, g = gap({ at: out.depart, node: HOME }, { at: zoned(trial, out.arrive, out.to), node: out.to });
    if (g && g.max <= 0) delete out.arrive;
  }
  const seen = new Map<string, number>();
  const bookings: Booking[] = (d.bookings ?? []).map(b => {
    const key = `booking-${b.day}-${b.start}-${b.end}`, n = (seen.get(key) ?? 0) + 1, on = shiftLabel(start, b.day - 1);
    seen.set(key, n);
    return { id: n > 1 ? `${key}-${n}` : key, type: "other", label: "Your reservation", ...(moving(b.day) ? {} : { stopId: stopOn(b.day).id }),
      // The app already keeps these hours free.
      status: "customer_confirmed", locked: true, attendance: "whole", start: at(on, b.start), end: at(on, b.end) };
  });
  const activities: Activity[] = (extras.itinerary ?? []).flatMap((day, index) => {
    const stop = stopOn(index + 1), on = shiftLabel(start, index);
    return day.items.map((item, i): Activity => {
      const times = slot.exec(item.timeSlot), where = item.location?.trim();
      // "22:00-00:30" ends the next day when the duration agrees.
      const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), wraps = !!times && mins(times[2]) < mins(times[1]) && (!(item.duration > 0) || mins(times[2]) + 1440 - mins(times[1]) === item.duration);
      const town = !where || [stop.name, `${stop.name} ${stop.country}`].map(plain).includes(plain(where));
      return { id: item.id ?? `d${index + 1}-${i + 1}`, stopId: stop.id, kind: item.type, title: item.title, description: item.description,
        ...(item.tip ? { tip: item.tip } : {}), on, ...(times ? { start: { local: `${on}T${times[1]}` }, end: { local: `${wraps ? shiftLabel(on, 1) : on}T${times[2]}` } } : {}),
        ...(item.duration > 0 ? { durationMinutes: item.duration } : {}),
        ...(where ? { place: town ? { name: where, city: stop.name, country: stop.country, precision: "city" as const } : { name: where, precision: "area" as const } } : {}),
        status: "suggested", verification: "unverified" };
    });
  });
  const themes = (extras.itinerary ?? []).map(day => day.theme).filter((t): t is string => typeof t === "string" && !!t.trim());
  return { version: CONTRACT_VERSION,
    trip: { id: extras.id ?? "unsaved", ...(extras.revision ? { revision: extras.revision } : {}), origin: input.departureCity, ...(extras.originZone ? { originZone: extras.originZone } : {}),
      stops, startOn: start, endOn: last, days: input.days, nights: decision.nights, ...(overnight.length ? { overnightAfterDays: [...overnight] } : {}),
      returnsHome, ...(d.mode === "local" ? { local: true } : {}), ...(themes.length ? { themes } : {}) },
    party: { adults: decision.party.adults, children: decision.party.kids, infants: decision.party.infants, childAges: [...(input.kidAges ?? [])], ...(d.rooms ? { rooms: d.rooms } : {}),
      constraints: { pace: input.travelPace, ...(d.restMinutes ? { restMinutesPerDay: { minutes: d.restMinutes, strength: "must" as const } } : {}),
        ...(input.accessibility?.length ? { access: input.accessibility.map(need => ({ need, strength: "must" as const })) } : {}),
        ...(notes(input).length ? { notes: notes(input) } : {}) } },
    legs, bookings, activities, transfers: [], evidence: [],
    ...(d.transitMinutes !== undefined ? { transferAllowance: { minutes: d.transitMinutes, basis: "customer" as const } } : {}),
    // One pair of dates cannot be divided between several stops, so it is only used for a single stop.
    stays: d.checkIn && d.checkOut && stops.length === 1 ? [{ id: "stay-1", stopId: stops[0].id, checkIn: d.checkIn, checkOut: d.checkOut, ...(d.rooms ? { rooms: d.rooms } : {}), status: "unconfirmed" }] : [] };
}
const notes = (input: TripInputData) => [...(input.details?.constraints ?? []), ...(input.dietaryNeeds ?? []).map(n => "Food: " + n)];
function localAt({ instant, zone }: { instant: string; zone: string }): Moment {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(instant)).map(p => [p.type, p.value]));
  return { local: `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`, zone };
}
