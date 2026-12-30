import { obligations } from "../st4b/financial";
import { z } from "zod";
import { currencies } from "../decision/money";
import { resolve } from "@/travel-intelligence";

// Revision-bound supplier facts, never parsed from a browser request.
// An alternative replaces only this stop. It must share its approach and onward route.
const count = z.number().int().min(0).max(1440);
const cost = z.number().int().min(0).max(100000000);
const point = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
const media = z.strictObject({
  src: z.string().regex(/^\/art\/(bay|desert|harbor|islands|old-town|river|summit|temple)\.svg$/),
  alt: z.string().max(100),
  kind: z.literal("illustration"),
});
const place = z.strictObject({ point: point.optional(), media: media.optional() });
const transfer = z.strictObject({ minutes: count, buffer: count });
const alternative = z.strictObject({
  title: z.string().trim().min(1).max(100),
  start: count,
  duration: count.positive(),
  verifiedOpenOn: z.iso.date(),
  open: count,
  close: count,
  expires: z.iso.datetime({ offset: true }),
  sameTransferPoint: z.literal(true),
  partySize: z.number().int().positive(),
  currency: z.enum(currencies),
  costMinor: cost,
  access: z.array(z.string()),
  walk: count,
});
export const evidenceSchema = z.strictObject({
  version: z.literal(1),
  source: z.enum(["verified", "fixture"]),
  obligations: obligations.optional(),
  destinations: z.record(z.string(), place.extend({ zone: z.string().max(64).optional() })),
  items: z.record(
    z.string(),
    place.extend({
      locked: z.boolean().optional(),
      booked: z.boolean().optional(),
      paid: z.boolean().optional(),
      completed: z.boolean().optional(),
      outdoor: z.boolean().optional(),
      walkingMinutes: count.optional(),
      flexibleWindow: z.strictObject({ on: z.iso.date(), open: count, close: count }).optional(),
      transfer: transfer.optional(),
      expires: z.iso.datetime({ offset: true }).optional(),
      // An exact removable, unpaid portion of the saved whole-party activities line.
      allocatedMinor: cost.optional(),
      alternatives: z.array(alternative).max(8).optional(),
    }),
  ),
});
export type Evidence = z.infer<typeof evidenceSchema>;
export const validZone = (zone?: string) =>
  zone && resolve({ local: "2027-04-01T12:00", zone }).ok ? zone : undefined;
export function zoneFor(city: string, country: string, supplied?: string) {
  if (supplied) return validZone(supplied);
  const zones: Record<string, string> = {
    "Lisbon, Portugal": "Europe/Lisbon",
    "Porto, Portugal": "Europe/Lisbon",
    "Tokyo, Japan": "Asia/Tokyo",
    "Kyoto, Japan": "Asia/Tokyo",
    "Osaka, Japan": "Asia/Tokyo",
  };
  return zones[city + ", " + country];
}
