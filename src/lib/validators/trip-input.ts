import { detailsSchema, validateDetails } from "@/lib/decision/contract";
import { currencies } from "@/lib/decision/money";
import { z } from "zod";

const fields = z.object({
  details: detailsSchema.optional(),
  departureDate: z.string().optional(),
  budget: z.number().positive().max(100_000_000),
  currency: z.enum(currencies),
  days: z.number().int().min(1).max(60),
  travelerType: z.enum(["solo", "couple", "family", "friends"]),
  travelers: z.number().int().min(1).max(20),
  kids: z.number().int().min(0).max(19).default(0),
  kidAges: z.array(z.number().int().min(0).max(17)).default([]),
  interests: z
    .array(z.string())
    .min(1, "Select at least one interest")
    .max(10),
  travelPace: z.enum(["relaxed", "moderate", "packed"]),
  season: z.enum(["spring", "summer", "fall", "winter"]),
  departureCity: z.string().trim().min(1, "Departure city is required"),
  departureCountry: z.string().optional(),
  destinationCountry: z.string().optional(),
  specificDestination: z.string().max(100).optional(),
  flexibility: z.enum(["rigid", "moderate", "flexible"]).default("moderate"),
  dietaryNeeds: z.array(z.string()).default([]),
  accessibility: z.array(z.string()).default([]),
});

export const tripInputSchema = fields.superRefine((input, ctx) => {
  try { validateDetails(input); } catch (error) {
    ctx.addIssue({ code: "custom", message: error instanceof Error ? error.message : "Invalid trip" });
  }
});

export type ValidatedTripInput = z.infer<typeof tripInputSchema>;

export const regenerateSchema = z.object({
  tripId: z.string().min(1),
  feedback: z.string().optional(),
  adjustments: z.record(z.string(), z.unknown()).optional(),
});
