import { costQuantities } from "./quantities";
export { costQuantities };
import { z } from "zod";
import { currencies, minor } from "./money";
import { ordinal, localDate } from "./calendar";
import { categories, type Category } from "./categories";

export const units = ["traveler", "adult", "child", "infant", "room", "room-night", "night",
  "vehicle", "booking", "group", "day", "trip", "traveler-day"] as const;
const source = z.enum(["confirmed", "extracted", "suggested", "unknown"]);
const date = z.string().refine(value => {
  try { ordinal(value); return true; } catch { return false; }
}, "Invalid local date");
const minute = z.number().int().min(0).max(1440);
const category = z.enum(categories);
// Calculator rows are extended once, before transfer. An upper end, even
// when equal to the lower end, identifies a planning estimate.
const price = z.number().min(0).max(100_000_000);
const extra = z.object({
  key: z.enum(["other","adult","child","infant"]),
  price, estimateHigh: price.optional(), paid: price, example: z.literal(true).optional(),
}).strict();
const cost = z.object({
  paymentEntered: z.literal(true).optional(),
  estimateHigh: price.optional(), parts: z.array(extra).min(1).max(4).optional(),
  example:z.literal(true).optional(), category, currency: z.enum(currencies), price: z.number().min(0).max(100_000_000),
  unit: z.enum(units).default("trip"), quantity: z.number().int().positive().max(100).optional(),
  paid: z.number().min(0).default(0), asOf: date.optional(),
}).strict();

export const detailsSchema = z.object({
  attributed:z.literal(true).optional(),
  destinations: z.array(z.string().trim().min(1).max(80)).min(1).max(3).optional(),
  adults: z.number().int().min(1).max(20).optional(),
  infants: z.number().int().min(0).max(19).optional(),
  rooms: z.number().int().min(1).max(20).optional(),
  comfort: z.enum(["economy", "standard", "comfort"]).optional(),
  // Offset timestamps may straddle the date line. Each is evaluated in its own local zone.
  startInstant: z.object({ instant: z.string(), zone: z.string() }).optional(),
  endInstant: z.object({ instant: z.string(), zone: z.string() }).optional(),
  returnDate: date.optional(), checkIn: date.optional(), checkOut: date.optional(),
  overnightAfterDays: z.array(z.number().int().positive().max(59)).max(59).optional(),
  scope: z.enum(["total", "land", "remaining"]).optional(),
  mode: z.enum(["air", "ground", "local"]).optional(),
  flightType: z.enum(["one-way", "return"]).optional(), cabin: z.string().trim().min(1).max(40).optional(),
  included: z.array(category).max(categories.length).optional(), excluded: z.array(category).max(categories.length).optional(),
  // Each entry is the entire category, including any amount already paid.
  unknown: z.array(category).max(categories.length).optional(),
  costs: z.array(cost).max(categories.length).optional(),
  confirmed: z.boolean().optional(),
  sources: z.partialRecord(z.enum(["travelers", "departureCity", "budget", "currency", "days", "destination", "rooms", "dates"]), source).optional(),
  locked: z.array(category).max(categories.length).optional(),
  constraints: z.array(z.string().trim().min(1).max(120)).max(12).optional(),
  arrivalMinute: minute.optional(), departureMinute: minute.optional(),
  transitMinutes: minute.optional(), restMinutes: minute.optional(),
  bookings: z.array(z.object({ day: z.number().int().positive(), start: minute, end: minute })).max(100).optional(),
}).strict();
export type Details = z.output<typeof detailsSchema>;
export type Cost = NonNullable<Details["costs"]>[number];
export type Unit = typeof units[number];

type Basic = { days: number; departureDate?: string; travelers: number; kids?: number; kidAges?: number[];
  currency: string; budget: number; details?: Details };
export function validateDetails(input: Basic) {
  const d = input.details ?? {};
  if (!currencies.some(c => c === input.currency)) throw Error("Unknown currency");
  minor(input.budget, input.currency as typeof currencies[number]);
  if (d.destinations && (d.destinations.length > input.days ||
      new Set(d.destinations.map(name => name.toLowerCase())).size !== d.destinations.length))
    throw Error("Allow at least one day per distinct destination");
  const kids = input.kids ?? 0;
  const adults = input.travelers - kids - (d.infants ?? 0);
  if (adults < 1 || (d.adults !== undefined && d.adults !== adults) || (input.kidAges?.length ?? 0) > kids)
    throw Error("Check adults, children and infants");
  if (input.departureDate !== undefined) ordinal(input.departureDate);
  if (d.startInstant && localDate(d.startInstant.instant, d.startInstant.zone) !== input.departureDate)
    throw Error("Check local departure date");
  if (d.endInstant && localDate(d.endInstant.instant, d.endInstant.zone) !== d.returnDate)
    throw Error("Check local return date");
  if (d.startInstant && d.endInstant && Date.parse(d.startInstant.instant) > Date.parse(d.endInstant.instant))
    throw Error("Return cannot precede departure");
  if (d.returnDate && (!input.departureDate || ordinal(d.returnDate) - ordinal(input.departureDate) + 1 !== input.days))
    throw Error("Dates must match duration");
  const overnight = d.overnightAfterDays ?? [];
  if (overnight.some(n => n >= input.days) || new Set(overnight).size !== overnight.length) throw Error("Invalid overnight segment");
  if (!!d.checkIn !== !!d.checkOut) throw Error("Provide both stay dates");
  if (d.checkIn && d.checkOut) {
    const nights = ordinal(d.checkOut) - ordinal(d.checkIn);
    if (overnight.length && !input.departureDate) throw Error("Anchor the stay to a departure date");
    if (nights < 0 || nights + overnight.length >= input.days) throw Error("Invalid hotel dates");
    if (input.departureDate) {
      const first = ordinal(d.checkIn) - ordinal(input.departureDate);
      if (first < 0 || first + nights >= input.days || overnight.some(n => n > first && n <= first + nights))
        throw Error("Stay conflicts with travel dates");
    }
  }
  for (const booking of d.bookings ?? []) if (booking.start >= booking.end || booking.day > input.days) throw Error("Invalid booking time");
  const nights = d.checkIn && d.checkOut ? ordinal(d.checkOut) - ordinal(d.checkIn) : input.days - 1 - overnight.length;
  const quantities = costQuantities(input, nights);
  const seen = new Set<Category>();
  for (const c of d.costs ?? []) {
    if (seen.has(c.category)) throw Error("Enter a single total per category");
    if (d.unknown?.includes(c.category)) throw Error("An unknown price cannot also be confirmed");
    seen.add(c.category);
    const q = c.quantity ?? quantities[c.unit];
    if (!q || (["room", "room-night"].includes(c.unit) && !d.rooms) ||
        minor(c.paid, c.currency) > minor(c.price, c.currency) * q) throw Error("Check pricing units and amount paid");
    if (c.estimateHigh != null && (c.unit !== "trip" || minor(c.estimateHigh,c.currency) < minor(c.price,c.currency)))
      throw Error("Check the estimated range for the whole trip");
    if (c.parts) {
      const parts = c.parts;
      const sum = (pick: (part: typeof parts[number]) => number) =>
        parts.reduce((n, part) => n + minor(pick(part), c.currency), 0);
      if (c.category !== "other" || c.unit !== "trip" ||
          new Set(parts.map(p => p.key)).size !== parts.length ||
          parts.some(p => p.paid > p.price || (p.estimateHigh ?? p.price) < p.price) ||
          parts.some(p => p.estimateHigh != null) !== (c.estimateHigh != null) ||
          parts.some(p => p.example) !== !!c.example ||
          sum(p => p.price) !== minor(c.price,c.currency) ||
          sum(p => p.estimateHigh ?? p.price) !== minor(c.estimateHigh ?? c.price,c.currency) ||
          sum(p => p.paid) !== minor(c.paid,c.currency)) throw Error("Check the individual family costs");
    }
    if (c.quantity !== undefined && !["vehicle", "booking", "group"].includes(c.unit)) throw Error("Quantity is calculated");
  }
  if (d.included?.some(c => d.excluded?.includes(c)) || d.locked?.some(c => d.excluded?.includes(c) ||
      (d.included && !d.included.includes(c)))) throw Error("Conflicting expense scope");
}
