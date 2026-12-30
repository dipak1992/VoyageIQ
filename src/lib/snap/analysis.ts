import { z } from "zod";

const text = z.string().trim().min(1);

// Only the fields needed for the preview can leave the server. In particular,
// don't echo OCR, coordinates, arbitrary provider properties or confidence scores.
export const previewSchema = z.object({
  imageType: z.enum(["real_photo", "screenshot", "ai_generated", "illustration", "map"]),
  location: z.object({
    city: text, country: text, region: text.optional(), neighborhood: text.optional(), landmark: text.optional(),
  }),
  altLocations: z.array(z.object({ city: text, country: text })).optional(),
  activities: z.array(text), description: text, suggestedDays: z.number().int().min(1).max(60),
  suggestedInterests: z.array(text), suggestedSeason: text.optional(), suggestedPace: text.optional(),
  bestFor: text.optional(), vibe: text.optional(), activityFocus: text.optional(),
  detectedMood: text.optional(), detectedTimeOfDay: text.optional(), detectedSeason: text.optional(),
});
export type ImageAnalysis = z.infer<typeof previewSchema>;
