import type { TripInputData, DestinationScores } from "@/types/trip";

interface DestinationData {
  costIndex: number; // 1-5
  safetyIndex: number;
  infrastructureIdx: number;
  bestMonths: string[];
  peakMonths: string[];
  continent: string;
  interests: string[]; // what this destination is known for
}

// ─── Weights ────────────────────────────────────────────────

const TRIP_FIT_WEIGHTS = {
  budgetFit: 0.25,
  travelEase: 0.15,
  interestMatch: 0.3,
  groupCompat: 0.2,
  seasonMatch: 0.1,
};

// ─── Budget Fit Score ───────────────────────────────────────
// How well the destination cost aligns with the user's budget

export function calcBudgetFitScore(
  userBudget: number,
  days: number,
  travelers: number,
  costIndex: number
): number {
  const dailyBudgetPerPerson = userBudget / days / travelers;

  // Approximate daily cost by cost index
  const costMap: Record<number, number> = {
    1: 30, // very cheap (SE Asia, parts of Africa)
    2: 60, // cheap (Eastern Europe, Central America)
    3: 100, // moderate (Southern Europe, parts of Asia)
    4: 175, // expensive (Western Europe, Japan)
    5: 275, // very expensive (Scandinavia, Switzerland)
  };

  const estimatedDaily = costMap[costIndex] ?? 100;
  const ratio = dailyBudgetPerPerson / estimatedDaily;

  // Sweet spot: ratio between 0.8 and 2.0
  if (ratio >= 0.8 && ratio <= 2.0) return Math.min(1, 0.7 + ratio * 0.15);
  if (ratio < 0.8) return Math.max(0.1, ratio);
  return Math.max(0.3, 1 - (ratio - 2.0) * 0.1); // overspending is still okay
}

// ─── Travel Ease Score ──────────────────────────────────────
// How easy it is to get to and travel within the destination

export function calcTravelEaseScore(
  safetyIndex: number,
  infrastructureIdx: number,
  travelerType: string,
  continent: string,
  departureContinent?: string
): number {
  let base = (safetyIndex + infrastructureIdx) / 10; // 0.2 - 1.0

  // Family travelers penalized for lower safety/infrastructure
  if (travelerType === "family") {
    base *= safetyIndex >= 4 ? 1.1 : 0.8;
  }

  // Proximity bonus (same continent)
  if (departureContinent && continent === departureContinent) {
    base = Math.min(1, base + 0.1);
  }

  return Math.max(0.1, Math.min(1, base));
}

// ─── Interest Match Score ───────────────────────────────────

export function calcInterestMatchScore(
  userInterests: string[],
  destinationInterests: string[]
): number {
  if (userInterests.length === 0) return 0.5;

  const userSet = new Set(userInterests.map((i) => i.toLowerCase()));
  const destSet = new Set(destinationInterests.map((i) => i.toLowerCase()));

  let matches = 0;
  for (const interest of userSet) {
    if (destSet.has(interest)) matches++;
    // Fuzzy match: check if any dest interest contains the user interest
    else {
      for (const di of destSet) {
        if (di.includes(interest) || interest.includes(di)) {
          matches += 0.5;
          break;
        }
      }
    }
  }

  return Math.min(1, matches / userSet.size);
}

// ─── Group Compatibility Score ──────────────────────────────

export function calcGroupCompatScore(
  travelerType: string,
  destinationData: DestinationData
): number {
  const { safetyIndex, infrastructureIdx, costIndex } = destinationData;

  switch (travelerType) {
    case "family":
      // Families need safety, infrastructure, moderate cost
      return Math.min(
        1,
        (safetyIndex * 0.4 + infrastructureIdx * 0.4 + (6 - costIndex) * 0.2) /
          5
      );
    case "solo":
      // Solo travelers are flexible, slight preference for safety
      return Math.min(1, (safetyIndex * 0.5 + infrastructureIdx * 0.3) / 5 + 0.2);
    case "couple":
      // Couples want a mix of romance potential and ease
      return Math.min(1, (safetyIndex * 0.3 + infrastructureIdx * 0.3) / 5 + 0.35);
    case "friends":
      // Friends are adventurous, less cost-sensitive
      return Math.min(1, (safetyIndex * 0.2 + infrastructureIdx * 0.3) / 5 + 0.4);
    default:
      return 0.5;
  }
}

// ─── Season Match ───────────────────────────────────────────

export function calcSeasonMatch(
  season: string,
  bestMonths: string[],
  peakMonths: string[]
): number {
  const seasonMonths: Record<string, string[]> = {
    spring: ["march", "april", "may"],
    summer: ["june", "july", "august"],
    fall: ["september", "october", "november"],
    winter: ["december", "january", "february"],
  };

  const months = seasonMonths[season] ?? [];
  const bestSet = new Set(bestMonths.map((m) => m.toLowerCase()));
  const peakSet = new Set(peakMonths.map((m) => m.toLowerCase()));

  const bestOverlap = months.filter((m) => bestSet.has(m)).length;
  const peakOverlap = months.filter((m) => peakSet.has(m)).length;

  // Best months = high score, peak months = slight penalty (crowds/price)
  const score = bestOverlap / 3 - peakOverlap * 0.05;
  return Math.max(0.1, Math.min(1, score + 0.3));
}

// ─── Confidence Score ───────────────────────────────────────
// How confident we are in our recommendation

export function calcConfidenceScore(scores: Omit<DestinationScores, "confidenceScore" | "tripFitScore">): number {
  const values = Object.values(scores);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0) / values.length;

  // High average + low variance = high confidence
  return Math.max(0.1, Math.min(1, avg - variance * 0.5));
}

// ─── Trip Fit Score (composite) ─────────────────────────────

export function calcTripFitScore(
  input: TripInputData,
  destination: DestinationData
): DestinationScores {
  const budgetFitScore = calcBudgetFitScore(
    input.budget,
    input.days,
    input.travelers,
    destination.costIndex
  );

  const travelEaseScore = calcTravelEaseScore(
    destination.safetyIndex,
    destination.infrastructureIdx,
    input.travelerType,
    destination.continent
  );

  const interestMatchScore = calcInterestMatchScore(
    input.interests,
    destination.interests
  );

  const groupCompatScore = calcGroupCompatScore(
    input.travelerType,
    destination
  );

  const seasonMatch = calcSeasonMatch(
    input.season,
    destination.bestMonths,
    destination.peakMonths
  );

  const tripFitScore =
    TRIP_FIT_WEIGHTS.budgetFit * budgetFitScore +
    TRIP_FIT_WEIGHTS.travelEase * travelEaseScore +
    TRIP_FIT_WEIGHTS.interestMatch * interestMatchScore +
    TRIP_FIT_WEIGHTS.groupCompat * groupCompatScore +
    TRIP_FIT_WEIGHTS.seasonMatch * seasonMatch;

  const confidenceScore = calcConfidenceScore({
    budgetFitScore,
    travelEaseScore,
    interestMatchScore,
    groupCompatScore,
  });

  return {
    tripFitScore: Math.round(tripFitScore * 100) / 100,
    budgetFitScore: Math.round(budgetFitScore * 100) / 100,
    travelEaseScore: Math.round(travelEaseScore * 100) / 100,
    interestMatchScore: Math.round(interestMatchScore * 100) / 100,
    groupCompatScore: Math.round(groupCompatScore * 100) / 100,
    confidenceScore: Math.round(confidenceScore * 100) / 100,
  };
}
