import type {
  TripInputData,
  DestinationResult,
  ItineraryDay,
  Accommodation,
  Restaurant,
} from "@/types/trip";
import { aiJsonRequest, AI_MODEL, AI_MODEL_FAST } from "./client";
import {
  destinationSelectionSystemPrompt,
  destinationSelectionUserPrompt,
  itinerarySystemPrompt,
  itineraryUserPrompt,
  explanationSystemPrompt,
  explanationUserPrompt,
} from "./prompts";
import { calcTripFitScore } from "@/lib/scoring/engine";
import { calculateBudget } from "@/lib/budget/engine";

// ─── Pipeline Types ─────────────────────────────────────────

interface SelectedDestination {
  slug: string;
  name: string;
  country: string;
  continent: string;
  costIndex: number;
  safetyIndex: number;
  infrastructureIdx: number;
  bestMonths: string[];
  peakMonths: string[];
  knownFor: string[];
  whyThisDestination: string;
  daysRecommended: number;
  travelDifficulty: string;
}

interface ItineraryResponse {
  days: ItineraryDay[];
  accommodations: Accommodation[];
  restaurants: Restaurant[];
}

interface ExplanationResponse {
  explanations: Array<{
    destination: string;
    explanation: string;
  }>;
}

// ─── Main Pipeline ──────────────────────────────────────────

export async function runTripPipeline(
  input: TripInputData
): Promise<DestinationResult[]> {
  // Step 1: Select destinations via AI
  const selectedDestinations = await selectDestinations(input);

  // Step 2: Allocate days across destinations
  const withDays = allocateDays(selectedDestinations, input.days);

  // Step 3: Calculate scores for each destination
  const scored = withDays.map((dest) => ({
    ...dest,
    scores: calcTripFitScore(input, {
      costIndex: dest.costIndex,
      safetyIndex: dest.safetyIndex,
      infrastructureIdx: dest.infrastructureIdx,
      bestMonths: dest.bestMonths,
      peakMonths: dest.peakMonths,
      continent: dest.continent,
      interests: dest.knownFor,
    }),
  }));

  // Step 4: Calculate budgets
  const withBudgets = scored.map((dest) => ({
    ...dest,
    budget: calculateBudget({
      input,
      costIndex: dest.costIndex,
      destContinent: dest.continent,
      peakMonths: dest.peakMonths,
      daysAtDestination: dest.daysAllocated,
    }),
  }));

  // Step 5: Generate itineraries in parallel
  const itineraryPromises = withBudgets.map((dest) =>
    generateItinerary(input, {
      name: dest.name,
      country: dest.country,
      daysAllocated: dest.daysAllocated,
    })
  );
  const itineraries = await Promise.all(itineraryPromises);

  // Step 6: Generate explanations
  const explanations = await generateExplanations(
    input,
    scored.map((d) => ({
      name: d.name,
      country: d.country,
      scores: d.scores as unknown as Record<string, number>,
    }))
  );

  // Step 7: Assemble final results
  const results: DestinationResult[] = withBudgets.map((dest, i) => ({
    destinationSlug: dest.slug,
    name: dest.name,
    country: dest.country,
    continent: dest.continent,
    rank: i + 1,
    daysAllocated: dest.daysAllocated,

    scores: dest.scores,

    estimatedTotal: {
      min: dest.budget.totalMin,
      realistic: dest.budget.totalRealistic,
      premium: dest.budget.totalPremium,
    },
    budgetBreakdown: dest.budget.items,

    itinerary: itineraries[i]?.days ?? [],
    accommodations: itineraries[i]?.accommodations ?? [],
    restaurants: itineraries[i]?.restaurants ?? [],

    explanation:
      explanations.find(
        (e) => e.destination.toLowerCase() === dest.name.toLowerCase()
      )?.explanation ?? dest.whyThisDestination,
    whyThisDestination: dest.whyThisDestination,
  }));

  // Sort by trip fit score descending
  results.sort((a, b) => b.scores.tripFitScore - a.scores.tripFitScore);
  results.forEach((r, i) => (r.rank = i + 1));

  return results;
}

// ─── Step 1: Destination Selection ──────────────────────────

async function selectDestinations(
  input: TripInputData
): Promise<SelectedDestination[]> {
  const result = await aiJsonRequest<{ destinations: SelectedDestination[] }>(
    destinationSelectionSystemPrompt(),
    destinationSelectionUserPrompt(input),
    { model: AI_MODEL, maxTokens: 2048 }
  );

  if (!result.destinations || result.destinations.length === 0) {
    throw new Error("AI failed to select destinations");
  }

  return result.destinations.slice(0, 3);
}

// ─── Step 2: Day Allocation ─────────────────────────────────

function allocateDays(
  destinations: SelectedDestination[],
  totalDays: number
): (SelectedDestination & { daysAllocated: number })[] {
  const totalRecommended = destinations.reduce(
    (sum, d) => sum + d.daysRecommended,
    0
  );

  return destinations.map((dest) => {
    const ratio = dest.daysRecommended / totalRecommended;
    const allocated = Math.max(1, Math.round(totalDays * ratio));
    return { ...dest, daysAllocated: allocated };
  });
}

// ─── Step 5: Itinerary Generation ───────────────────────────

async function generateItinerary(
  input: TripInputData,
  destination: { name: string; country: string; daysAllocated: number }
): Promise<ItineraryResponse> {
  try {
    return await aiJsonRequest<ItineraryResponse>(
      itinerarySystemPrompt(),
      itineraryUserPrompt(input, destination),
      { model: AI_MODEL, maxTokens: 4096 }
    );
  } catch {
    // Fallback: return empty itinerary rather than failing entire pipeline
    return { days: [], accommodations: [], restaurants: [] };
  }
}

// ─── Step 6: Explanation Generation ─────────────────────────

async function generateExplanations(
  input: TripInputData,
  destinations: Array<{
    name: string;
    country: string;
    scores: Record<string, number>;
  }>
): Promise<Array<{ destination: string; explanation: string }>> {
  try {
    const result = await aiJsonRequest<ExplanationResponse>(
      explanationSystemPrompt(),
      explanationUserPrompt(input, destinations),
      { model: AI_MODEL_FAST, maxTokens: 1024 }
    );
    return result.explanations ?? [];
  } catch {
    return destinations.map((d) => ({
      destination: d.name,
      explanation: "A great destination matching your travel preferences.",
    }));
  }
}
