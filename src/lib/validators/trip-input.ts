import { z } from "zod";

export const tripInputSchema = z.object({
  budget: z.number().min(100).max(100000),
  currency: z.string().default("USD"),
  days: z.number().min(1).max(60),
  travelerType: z.enum(["solo", "couple", "family", "friends"]),
  travelers: z.number().min(1).max(20).default(1),
  kids: z.number().min(0).max(10).default(0),
  kidAges: z.array(z.number().min(0).max(17)).default([]),
  interests: z
    .array(z.string())
    .min(1, "Select at least one interest")
    .max(10),
  travelPace: z.enum(["relaxed", "moderate", "packed"]),
  season: z.enum(["spring", "summer", "fall", "winter"]),
  departureCity: z.string().min(1, "Departure city is required"),
  departureCountry: z.string().optional(),
  destinationCountry: z.string().optional(),
  specificDestination: z.string().max(100).optional(),
  flexibility: z.enum(["rigid", "moderate", "flexible"]).default("moderate"),
  dietaryNeeds: z.array(z.string()).default([]),
  accessibility: z.array(z.string()).default([]),
});

export type ValidatedTripInput = z.infer<typeof tripInputSchema>;

export const regenerateSchema = z.object({
  tripId: z.string().min(1),
  feedback: z.string().optional(),
  adjustments: tripInputSchema.partial().optional(),
});
