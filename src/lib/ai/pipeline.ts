import type {
  TripInputData,
  DestinationResult,
  ItineraryDay,
  Accommodation,
  Restaurant,
} from "@/types/trip";
import { aiJsonRequest, AI_MODEL_FAST } from "./client";
import { calcTripFitScore } from "@/lib/scoring/engine";
import { calculateBudget } from "@/lib/budget/engine";

// ─── AI Response (lightweight — destinations + recs only) ──

interface AIDestination {
  slug: string;
  name: string;
  country: string;
  continent: string;
  costIndex: number;
  safetyIndex: number;
  infrastructureIdx: number;
  bestMonths: string[];
  peakMonths: string[];
  whyThisDestination: string;
  daysRecommended: number;
  highlights: string[];
  accommodation: { name: string; type: string; pricePerNight: number; neighborhood: string; whyRecommended: string };
  topRestaurants: Array<{ name: string; cuisine: string; priceLevel: number; meal: string; neighborhood: string }>;
  explanation: string;
}

// ─── Main Pipeline (Single Fast AI Call) ───────────────────

export async function runTripPipeline(
  input: TripInputData
): Promise<DestinationResult[]> {
  // ONE fast Haiku call — just get destination picks + basic recs
  const aiResult = await aiJsonRequest<{ destinations: AIDestination[] }>(
    buildSystemPrompt(),
    buildUserPrompt(input),
    { model: AI_MODEL_FAST, maxTokens: 1500 }
  );

  if (!aiResult.destinations || aiResult.destinations.length === 0) {
    throw new Error("AI failed to generate trip");
  }

  const destinations = aiResult.destinations.slice(0, 3);

  // Allocate days
  const totalRecommended = destinations.reduce(
    (sum, d) => sum + d.daysRecommended,
    0
  );

  // Enrich locally with scoring, budget, and itinerary generation
  const results: DestinationResult[] = destinations.map((dest, i) => {
    const daysAllocated = Math.max(
      1,
      Math.round(input.days * (dest.daysRecommended / totalRecommended))
    );

    const scores = calcTripFitScore(input, {
      costIndex: dest.costIndex,
      safetyIndex: dest.safetyIndex,
      infrastructureIdx: dest.infrastructureIdx,
      bestMonths: dest.bestMonths,
      peakMonths: dest.peakMonths,
      continent: dest.continent,
      interests: dest.highlights ?? [],
    });

    const budget = calculateBudget({
      input,
      costIndex: dest.costIndex,
      destContinent: dest.continent,
      peakMonths: dest.peakMonths,
      daysAtDestination: daysAllocated,
    });

    // Build itinerary locally using AI highlights
    const itinerary = buildItinerary(dest, daysAllocated, input);

    // Map accommodation
    const accommodations: Accommodation[] = dest.accommodation
      ? [
          {
            name: dest.accommodation.name,
            type: (dest.accommodation.type || "hotel") as Accommodation["type"],
            pricePerNight: dest.accommodation.pricePerNight || 80,
            rating: 4.3,
            neighborhood: dest.accommodation.neighborhood,
            whyRecommended: dest.accommodation.whyRecommended || "Great location and value.",
          },
        ]
      : [
          {
            name: `Boutique Stay ${dest.name}`,
            type: "hotel",
            pricePerNight: 80,
            rating: 4.3,
            neighborhood: `${dest.name} Center`,
            whyRecommended: "Well-located with great reviews.",
          },
        ];

    // Map restaurants
    const restaurants: Restaurant[] = (dest.topRestaurants ?? []).map((r) => ({
      name: r.name,
      cuisine: r.cuisine || "Local",
      priceLevel: (Math.min(4, Math.max(1, r.priceLevel || 2)) as 1 | 2 | 3 | 4),
      meal: (r.meal || "dinner") as Restaurant["meal"],
      whyRecommended: `Top-rated ${r.cuisine || "local"} spot in ${r.neighborhood || dest.name}.`,
      neighborhood: r.neighborhood,
    }));

    return {
      destinationSlug: dest.slug,
      name: dest.name,
      country: dest.country,
      continent: dest.continent,
      rank: i + 1,
      daysAllocated,
      scores,
      estimatedTotal: {
        min: budget.totalMin,
        realistic: budget.totalRealistic,
        premium: budget.totalPremium,
      },
      budgetBreakdown: budget.items,
      itinerary,
      accommodations,
      restaurants,
      explanation: dest.explanation ?? dest.whyThisDestination,
      whyThisDestination: dest.whyThisDestination,
    };
  });

  results.sort((a, b) => b.scores.tripFitScore - a.scores.tripFitScore);
  results.forEach((r, i) => (r.rank = i + 1));

  return results;
}

// ─── Local Itinerary Builder ───────────────────────────────

function buildItinerary(
  dest: AIDestination,
  days: number,
  input: TripInputData
): ItineraryDay[] {
  const highlights = dest.highlights ?? [
    `Explore ${dest.name} city center`,
    `Visit top attractions`,
    `Local food experience`,
    `Cultural immersion`,
    `Shopping and souvenirs`,
    `Hidden gems`,
  ];

  const themes = [
    "Arrival & First Impressions",
    "Deep Cultural Immersion",
    "Local Flavors & Hidden Gems",
    "Adventure & Exploration",
    "Relaxation & Farewell",
  ];

  const paceItems = input.travelPace === "relaxed" ? 3 : input.travelPace === "packed" ? 5 : 4;

  return Array.from({ length: days }, (_, d) => {
    const theme = themes[d % themes.length];
    const dayHighlights = highlights.slice(
      (d * 2) % highlights.length,
      (d * 2) % highlights.length + 3
    );

    const items = [];
    const timeSlots = [
      { time: "09:00-11:00", type: "activity" as const, cost: 15 },
      { time: "11:30-13:00", type: "meal" as const, cost: 20 },
      { time: "14:00-16:30", type: "activity" as const, cost: 25 },
      { time: "17:00-18:30", type: "activity" as const, cost: 10 },
      { time: "19:00-21:00", type: "meal" as const, cost: 35 },
    ];

    for (let j = 0; j < Math.min(paceItems, timeSlots.length); j++) {
      const slot = timeSlots[j];
      const highlight = dayHighlights[j % dayHighlights.length] || `Explore ${dest.name}`;

      items.push({
        orderIndex: j,
        timeSlot: slot.time,
        type: slot.type,
        title: slot.type === "meal"
          ? j === 1
            ? `Lunch — Local ${dest.country} cuisine`
            : `Dinner at a recommended spot`
          : highlight,
        description:
          slot.type === "meal"
            ? `Enjoy authentic ${dest.country} flavors at a locally loved restaurant in ${dest.name}.`
            : `${highlight} — a must-do experience for ${input.travelerType} travelers visiting ${dest.name}.`,
        location: `${dest.name}, ${dest.country}`,
        estimatedCost: Math.round(slot.cost * (dest.costIndex / 3)),
        duration: slot.type === "meal" ? 90 : 150,
        tip:
          d === 0 && j === 0
            ? "Start early to beat the crowds"
            : j === paceItems - 1
              ? "Book reservations ahead during peak season"
              : undefined,
      });
    }

    return {
      dayNumber: d + 1,
      theme,
      summary: `${theme} in ${dest.name} — ${dayHighlights[0] || "exploring the city"}`,
      items,
    };
  });
}

// ─── Prompts (Compact) ─────────────────────────────────────

function buildSystemPrompt(): string {
  return `You are a travel advisor. Pick 3 best destinations and return concise JSON. Be brief — short descriptions only. Return ONLY valid JSON, no markdown.`;
}

function buildUserPrompt(input: TripInputData): string {
  return `Pick 3 destinations for:
Budget:$${input.budget} ${input.currency}, ${input.travelers} traveler(s), ${input.days} days
Type:${input.travelerType}, Pace:${input.travelPace}, Season:${input.season}
Interests:${input.interests.join(",")}
From:${input.departureCity}${input.departureCountry ? `,${input.departureCountry}` : ""}
${input.dietaryNeeds.length ? `Diet:${input.dietaryNeeds.join(",")}` : ""}

Return JSON:
{"destinations":[{"slug":"city-country","name":"City","country":"Country","continent":"Continent","costIndex":1-5,"safetyIndex":1-5,"infrastructureIdx":1-5,"bestMonths":["jan"],"peakMonths":["jul"],"whyThisDestination":"1-2 sentences","daysRecommended":${Math.ceil(input.days / 3)},"highlights":["Top attraction 1","Top attraction 2","Must-try food","Cultural experience","Scenic spot","Local market"],"accommodation":{"name":"Hotel Name","type":"hotel","pricePerNight":85,"neighborhood":"Area","whyRecommended":"Why"},"topRestaurants":[{"name":"Name","cuisine":"Type","priceLevel":2,"meal":"dinner","neighborhood":"Area"}],"explanation":"2 sentence personalized explanation"}]}`;
}
