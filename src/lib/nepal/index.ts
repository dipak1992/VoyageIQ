// Route examples only. Never allow generated copy to override the catalogue.
import type { TripInputData, DestinationResult, DestinationScores, Accommodation } from "@/types/trip";
import { recommendTrek, type Trek } from "./treks";
import { scoreNepalTrip } from "./scoring";
import { generateNepalItinerary } from "./itinerary";
import { routeWarnings } from "./safety";
import { enrichDestinationWithConfidence } from "@/lib/trip-confidence";

export { recommendTrek } from "./treks";

export function isNepalTrip(input: TripInputData): boolean {
  return /^(nepal|np)$/i.test(input.destinationCountry?.trim() ?? "");
}

export async function runNepalPipeline(input: TripInputData): Promise<DestinationResult[]> {
  const trek = recommendTrek(input);
  const nepalScores = scoreNepalTrip(input, trek);
  const itinerary = generateNepalItinerary(input, trek);
  const warnings = routeWarnings(trek, input);
  const scores: DestinationScores = {
    tripFitScore: nepalScores.overallScore,
    budgetFitScore: nepalScores.budgetFit,
    travelEaseScore: Math.max(0, 1 - nepalScores.altitudeRisk * 0.6),
    interestMatchScore: nepalScores.experienceMatch,
    groupCompatScore:
      input.travelerType === "solo" || input.travelerType === "friends" ? 0.85 : 0.65,
    confidenceScore: 0.92,
  };

  const example = enrichDestinationWithConfidence({
    input,
    source: {
      name: trek.name, country: "Nepal", continent: "Asia",
      costIndex: 2, safetyIndex: 4, infrastructureIdx: trek.difficulty === "extreme" ? 2 : 3,
      bestMonths: trek.bestSeasons, knownFor: trek.highlights, daysAllocated: itinerary.length,
    },
    destination: {
      destinationSlug: `nepal-${trek.id}`, name: trek.name, country: "Nepal", continent: "Asia",
      rank: 1, daysAllocated: itinerary.length, imageUrl: getNepalImage(trek.id),
      scores, costIndex: 2, estimatedTotal: { min: 0, realistic: 0, premium: 0 },
      budgetBreakdown: [], itinerary, accommodations: [pickAccommodation(trek, "budget")],
      restaurants: [], nepalWarnings: warnings, explanation: warnings[0], whyThisDestination: warnings[0],
    },
  });
  return [example];
}

function pickAccommodation(trek: Trek, tier: "comfort" | "budget"): Accommodation {
  return {
    name: tier === "comfort" ? "Lodge category" : "Basic teahouse category",
    type: tier === "comfort" ? "hotel" : "hostel",
    pricePerNight: tier === "comfort" ? 15 : 10,
    neighborhood: trek.region,
    whyRecommended: "Illustrative nightly estimate. Check local rates and facilities directly.",
  };
}

function getNepalImage(trekId: string): string {
  const images: Record<string, string> = {
    ebc: "/art/summit.svg",
    "annapurna-circuit":
      "/art/summit.svg",
    langtang:
      "/art/summit.svg",
    "upper-mustang":
      "/art/summit.svg",
    "pokhara-chitwan":
      "/art/summit.svg",
    manaslu:
      "/art/summit.svg",
    abc:
      "/art/summit.svg",
    "mardi-himal":
      "/art/summit.svg",
    gokyo:
      "/art/river.svg",
    "three-passes":
      "/art/summit.svg",
    kanchenjunga:
      "/art/summit.svg",
    "tsum-valley":
      "/art/river.svg",
    rara:
      "/art/summit.svg",
    "poon-hill":
      "/art/summit.svg",
    "upper-dolpo":
      "/art/summit.svg",
  };
  return (
    images[trekId] ??
    "/art/summit.svg"
  );
}
