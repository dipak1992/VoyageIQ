import type { TripInputData } from "@/types/trip";
import type { Trek } from "./treks";
import type { NepalBudgetBreakdown } from "./budget";

export interface NepalScores {
  altitudeRisk: number;       // 0–1 (1 = highest risk)
  trekDifficulty: number;     // 0–1 (1 = hardest)
  budgetFit: number;          // 0–1 (1 = perfect fit)
  experienceMatch: number;    // 0–1 (1 = ideal traveler)
  overallScore: number;       // 0–1 composite
}

export function scoreNepalTrip(
  input: TripInputData,
  trek: Trek,
  budget: NepalBudgetBreakdown
): NepalScores {
  // Altitude risk — above 4000m significant, above 5000m extreme
  const altitudeRisk =
    trek.maxAltitudeM > 5000
      ? 0.9
      : trek.maxAltitudeM > 4000
      ? 0.65
      : trek.maxAltitudeM > 3000
      ? 0.35
      : 0.1;

  // Trek difficulty
  const difficultyMap: Record<string, number> = {
    moderate: 0.35,
    strenuous: 0.70,
    extreme: 1.0,
  };
  const trekDifficulty = difficultyMap[trek.difficulty] ?? 0.5;

  // Budget fit — how well user budget covers realistic trip cost
  const budgetFit = Math.min(
    1,
    input.budget / Math.max(budget.total.realistic, 1)
  );

  // Experience match — based on traveler type + fitness implied by days/interests
  let experienceMatch = 0.5;
  const hasAdventure = input.interests.some((i) =>
    ["hiking", "adventure", "trekking", "nature", "outdoors"].includes(i.toLowerCase())
  );
  if (hasAdventure) experienceMatch += 0.25;
  if (trek.difficulty === "moderate" && input.travelerType === "family") experienceMatch += 0.2;
  if (trek.difficulty === "strenuous" && input.travelerType === "solo") experienceMatch += 0.15;
  if (trek.bestSeasons.includes(input.season)) experienceMatch += 0.1;
  experienceMatch = Math.min(1, experienceMatch);

  // Overall — weighted composite
  const overallScore = Math.round(
    (budgetFit * 0.35 + experienceMatch * 0.30 + (1 - altitudeRisk * 0.5) * 0.20 + (1 - trekDifficulty * 0.3) * 0.15) * 100
  ) / 100;

  return {
    altitudeRisk: Math.round(altitudeRisk * 100) / 100,
    trekDifficulty: Math.round(trekDifficulty * 100) / 100,
    budgetFit: Math.round(Math.min(1, budgetFit) * 100) / 100,
    experienceMatch: Math.round(experienceMatch * 100) / 100,
    overallScore,
  };
}
