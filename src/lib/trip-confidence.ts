import type {
  BudgetItem,
  DestinationDecisionSignals,
  DestinationResult,
  DestinationScores,
  NepalReadiness,
  RiskLevel,
  SmartRewriteAction,
  TripConfidence,
  TripConfidenceFactor,
  TripInputData,
} from "@/types/trip";

type ConfidenceDestinationInput = {
  name: string;
  country: string;
  continent: string;
  costIndex?: number;
  safetyIndex?: number;
  infrastructureIdx?: number;
  bestMonths?: string[];
  peakMonths?: string[];
  knownFor?: string[];
  daysAllocated: number;
};

const SEASON_MONTHS: Record<string, string[]> = {
  spring: ["march", "april", "may"],
  summer: ["june", "july", "august"],
  fall: ["september", "october", "november"],
  winter: ["december", "january", "february"],
};

const VISA_COMPLEXITY_BY_COUNTRY: Record<string, RiskLevel> = {
  japan: "low",
  france: "low",
  italy: "low",
  spain: "low",
  portugal: "low",
  mexico: "low",
  canada: "low",
  thailand: "medium",
  vietnam: "medium",
  indonesia: "medium",
  nepal: "medium",
  india: "medium",
  china: "high",
  bhutan: "high",
  russia: "high",
};

export function riskFromScore(score: number): RiskLevel {
  if (score >= 0.75) return "low";
  if (score >= 0.5) return "medium";
  return "high";
}

function scoreFromRisk(risk: RiskLevel): number {
  if (risk === "low") return 0.9;
  if (risk === "medium") return 0.62;
  return 0.32;
}

function labelForConfidence(score: number): TripConfidence["label"] {
  if (score >= 80) return "High confidence";
  if (score >= 62) return "Good with tradeoffs";
  return "Needs work";
}

function formatMonth(month: string): string {
  if (!month) return "Flexible dates";
  return month.charAt(0).toUpperCase() + month.slice(1);
}

function firstBestMonth(bestMonths: string[] | undefined, season: string): string {
  const seasonal = SEASON_MONTHS[season] ?? [];
  const best = (bestMonths ?? []).map((m) => m.toLowerCase());
  return formatMonth(best.find((m) => seasonal.includes(m)) ?? best[0] ?? seasonal[0] ?? "");
}

function seasonScore(input: TripInputData, bestMonths?: string[], peakMonths?: string[]) {
  const months = SEASON_MONTHS[input.season] ?? [];
  const bestSet = new Set((bestMonths ?? []).map((m) => m.toLowerCase()));
  const peakSet = new Set((peakMonths ?? []).map((m) => m.toLowerCase()));
  const bestOverlap = months.filter((m) => bestSet.has(m)).length;
  const peakOverlap = months.filter((m) => peakSet.has(m)).length;
  return Math.max(0.25, Math.min(1, 0.45 + bestOverlap * 0.2 - peakOverlap * 0.08));
}

function visaRisk(country: string): RiskLevel {
  const key = country.toLowerCase();
  return VISA_COMPLEXITY_BY_COUNTRY[key] ?? "medium";
}

function hiddenCostRisk(estimatedRealistic: number, items: BudgetItem[]): RiskLevel {
  const hiddenCategories = new Set(["visa_permits", "airport_transfer", "emergency_buffer", "hidden_costs", "misc"]);
  const hiddenTotal = items
    .filter((item) => hiddenCategories.has(item.category))
    .reduce((sum, item) => sum + item.amount.realistic, 0);
  const ratio = hiddenTotal / Math.max(estimatedRealistic, 1);
  if (ratio >= 0.18) return "high";
  if (ratio >= 0.09) return "medium";
  return "low";
}

function hiddenCostWarnings(items: BudgetItem[]): string[] {
  const categories = new Set(["visa_permits", "airport_transfer", "emergency_buffer", "hidden_costs", "misc"]);
  const warnings = items
    .filter((item) => categories.has(item.category) && item.amount.realistic > 0)
    .sort((a, b) => b.amount.realistic - a.amount.realistic)
    .slice(0, 4)
    .map((item) => `${item.label}: plan for about $${item.amount.realistic.toLocaleString()}${item.notes ? ` - ${item.notes}` : ""}`);
  return warnings.length ? warnings : ["No major forgotten-cost bucket detected. Still keep a small cash/card buffer for local surprises."];
}

function crowdRisk(input: TripInputData, peakMonths?: string[]): RiskLevel {
  const months = SEASON_MONTHS[input.season] ?? [];
  const peakSet = new Set((peakMonths ?? []).map((m) => m.toLowerCase()));
  const overlap = months.filter((m) => peakSet.has(m)).length;
  if (overlap >= 2) return "high";
  if (overlap === 1) return "medium";
  return "low";
}

function weatherRisk(input: TripInputData, bestMonths?: string[]): RiskLevel {
  const score = seasonScore(input, bestMonths, []);
  return riskFromScore(score);
}

function budgetStatus(input: TripInputData, realistic: number): DestinationDecisionSignals["budgetStatus"] {
  if (realistic <= input.budget * 0.95) return "under_budget";
  if (realistic <= input.budget * 1.15) return "slightly_over";
  return "too_expensive";
}

function budgetStatusLabel(status: DestinationDecisionSignals["budgetStatus"]) {
  if (status === "under_budget") return "Under budget";
  if (status === "slightly_over") return "Slightly over";
  return "Too expensive";
}

function travelEaseLabel(score: number) {
  if (score >= 0.78) return "Easy transit";
  if (score >= 0.58) return "Moderate logistics";
  return "Complex logistics";
}

function airportTransferScore(params: {
  input: TripInputData;
  country: string;
  infrastructureIdx?: number;
  travelEaseScore: number;
}): number {
  const country = params.country.toLowerCase();
  const base = params.travelEaseScore * 0.5 + ((params.infrastructureIdx ?? 3) / 5) * 0.5;
  const adjustment =
    /japan|france|italy|spain|portugal|canada/.test(country)
      ? 0.08
      : /nepal|india|vietnam|indonesia|thailand|mexico/.test(country)
        ? -0.06
        : 0;
  const familyPenalty = params.input.travelerType === "family" ? 0.06 : 0;
  return Math.max(0.2, Math.min(0.95, base + adjustment - familyPenalty));
}

function airportTransferLabel(score: number) {
  if (score >= 0.78) return "Simple landing";
  if (score >= 0.56) return "Plan transfer";
  return "Arrival friction";
}

function stressRisk(params: {
  input: TripInputData;
  travelEaseScore: number;
  airportScore: number;
  crowd: RiskLevel;
  weather: RiskLevel;
}): RiskLevel {
  const pacePenalty = params.input.travelPace === "packed" ? 0.18 : params.input.travelPace === "moderate" ? 0.06 : 0;
  const familyPenalty = params.input.travelerType === "family" ? 0.08 : 0;
  const crowdPenalty = params.crowd === "high" ? 0.12 : params.crowd === "medium" ? 0.06 : 0;
  const weatherPenalty = params.weather === "high" ? 0.1 : params.weather === "medium" ? 0.05 : 0;
  const calmScore = params.travelEaseScore * 0.45 + params.airportScore * 0.35 + (1 - pacePenalty - familyPenalty - crowdPenalty - weatherPenalty) * 0.2;
  return riskFromScore(calmScore);
}

function familyReality(input: TripInputData, travelEaseScore: number, airportScore: number): { label: string; summary: string; score: number } {
  if (input.travelerType !== "family") {
    return {
      label: "Not family-specific",
      summary: "Switch to family mode to check stroller pain, nap windows, food flexibility, and transit burden.",
      score: 0.72,
    };
  }
  const score = Math.max(0.25, Math.min(0.95, travelEaseScore * 0.55 + airportScore * 0.25 + (input.travelPace === "relaxed" ? 0.2 : 0.05)));
  return {
    label: score >= 0.75 ? "Family realistic" : score >= 0.55 ? "Needs kid buffers" : "Hard with kids",
    summary:
      score >= 0.75
        ? "Pace and logistics look workable for family travel."
        : "Add later mornings, shorter transfer days, backup meals, and rest windows before booking.",
    score,
  };
}

function factor(
  key: TripConfidenceFactor["key"],
  label: string,
  score: number,
  summary: string
): TripConfidenceFactor {
  return {
    key,
    label,
    score: Math.round(score * 100),
    risk: riskFromScore(score),
    summary,
  };
}

export function buildTripConfidence(params: {
  input: TripInputData;
  destination: ConfidenceDestinationInput;
  scores: DestinationScores;
  estimatedRealistic: number;
  budgetItems: BudgetItem[];
}): TripConfidence {
  const { input, destination, scores, estimatedRealistic, budgetItems } = params;
  const visa = visaRisk(destination.country);
  const hidden = hiddenCostRisk(estimatedRealistic, budgetItems);
  const season = seasonScore(input, destination.bestMonths, destination.peakMonths);
  const airport = airportTransferScore({
    input,
    country: destination.country,
    infrastructureIdx: destination.infrastructureIdx,
    travelEaseScore: scores.travelEaseScore,
  });
  const family = familyReality(input, scores.travelEaseScore, airport);
  const pace =
    input.travelPace === "packed" && destination.daysAllocated <= 3
      ? 0.55
      : input.travelPace === "relaxed" && destination.daysAllocated >= 4
        ? 0.9
        : 0.75;
  const transit =
    scores.travelEaseScore * 0.65 +
    ((destination.infrastructureIdx ?? 3) / 5) * 0.35;
  const safety =
    ((destination.safetyIndex ?? 3) / 5) * 0.55 +
    scores.groupCompatScore * 0.45;

  const factors = [
    factor(
      "budget",
      "Budget realism",
      scores.budgetFitScore,
      estimatedRealistic <= input.budget
        ? "Realistic cost sits inside your stated budget."
        : `Realistic cost is about $${Math.max(0, estimatedRealistic - input.budget).toLocaleString()} above your stated budget.`
    ),
    factor("season", "Weather and season", season, `${formatMonth(firstBestMonth(destination.bestMonths, input.season))} is the strongest nearby timing signal.`),
    factor("visa", "Visa complexity", scoreFromRisk(visa), `${destination.country} looks ${visa} complexity for planning. Verify rules before booking.`),
    factor("safety", "Safety and comfort", safety, "Safety, infrastructure, and traveler-type fit are blended here."),
    factor("transit", "Transit difficulty", transit, "Measures likely ease of getting around after arrival."),
    factor("airportTransfer", "Airport transfer simplicity", airport, airport >= 0.78 ? "Arrival should be straightforward after a long travel day." : "Plan your airport transfer before landing to avoid friction."),
    factor("pace", "Pace realism", pace, input.travelPace === "packed" ? "Packed trips need careful route discipline." : "Pace looks manageable for the trip length."),
    factor("group", "Traveler fit", scores.groupCompatScore, `Fit for ${input.travelerType} travel style.`),
    factor("familyReality", "Family reality", family.score, family.summary),
    factor("hiddenCosts", "Costs travelers forget", scoreFromRisk(hidden), "Looks for airport transfers, permits/visas, buffers, tips, taxis, and miscellaneous costs that can break the budget."),
  ];

  const weighted =
    scores.confidenceScore * 0.22 +
    scores.budgetFitScore * 0.18 +
    season * 0.13 +
    scoreFromRisk(visa) * 0.1 +
    safety * 0.12 +
    transit * 0.1 +
    airport * 0.06 +
    pace * 0.08 +
    scoreFromRisk(hidden) * 0.05;
  const score = Math.round(Math.max(0.1, Math.min(1, weighted)) * 100);
  const label = labelForConfidence(score);
  const summary =
    score >= 80
      ? `Strong trip. The cost, timing, and logistics look realistic for ${input.travelerType} travel. Save it, then compare only if you want a cheaper or easier version.`
      : score >= 62
        ? `Good idea, but not automatic. Check the budget gap, season risk, and arrival logistics before you book.`
        : `Beautiful idea, but risky as-is. Use make cheaper, make easier, or compare alternatives before spending money.`;

  return { score, label, summary, factors };
}

export function buildDecisionSignals(params: {
  input: TripInputData;
  destination: ConfidenceDestinationInput;
  scores: DestinationScores;
  estimatedRealistic: number;
  budgetItems: BudgetItem[];
}): DestinationDecisionSignals {
  const { input, destination, scores, estimatedRealistic, budgetItems } = params;
  const status = budgetStatus(input, estimatedRealistic);
  const hidden = hiddenCostRisk(estimatedRealistic, budgetItems);
  const visa = visaRisk(destination.country);
  const crowd = crowdRisk(input, destination.peakMonths);
  const weather = weatherRisk(input, destination.bestMonths);
  const airportScore = airportTransferScore({
    input,
    country: destination.country,
    infrastructureIdx: destination.infrastructureIdx,
    travelEaseScore: scores.travelEaseScore,
  });
  const stress = stressRisk({ input, travelEaseScore: scores.travelEaseScore, airportScore, crowd, weather });
  const family = familyReality(input, scores.travelEaseScore, airportScore);
  const knownFor = (destination.knownFor ?? []).slice(0, 3);

  const watchOutFor = [
    status !== "under_budget" ? "Budget may need trimming or date flexibility." : "",
    weather !== "low" ? "Weather or season may affect the itinerary." : "",
    crowd !== "low" ? "Peak timing can raise prices and crowd pressure." : "",
    visa !== "low" ? "Entry rules should be verified before booking." : "",
    hidden !== "low" ? "Transfers, permits, tips, or buffers may surprise you." : "",
    airportScore < 0.56 ? "Arrival transfer could be confusing, expensive, or tiring." : "",
    stress !== "low" ? "Trip may feel stressful unless pacing is simplified." : "",
    input.travelerType === "family" && family.score < 0.7 ? "Family travel needs more breaks and logistics buffers." : "",
  ].filter(Boolean);

  const betterIf = [
    status !== "under_budget" ? "Shift dates, lower hotel comfort, or compare cheaper destinations." : "",
    weather !== "low" ? `Travel closer to ${firstBestMonth(destination.bestMonths, input.season)}.` : "",
    crowd !== "low" ? "Start earlier in the day and avoid peak neighborhoods." : "",
    scores.travelEaseScore < 0.65 ? "Reduce hotel changes and keep transfers simple." : "",
    airportScore < 0.56 ? "Pre-book an airport pickup or sleep near the arrival transit line." : "",
    stress !== "low" ? "Use stress-free mode for fewer transfers, later starts, and fewer daily commitments." : "",
  ].filter(Boolean);

  return {
    budgetStatus: status,
    budgetStatusLabel: budgetStatusLabel(status),
    bestMonth: firstBestMonth(destination.bestMonths, input.season),
    weatherRisk: weather,
    visaComplexity: visa,
    crowdLevel: crowd,
    hiddenCostRisk: hidden,
    travelEaseLabel: travelEaseLabel(scores.travelEaseScore),
    airportTransferScore: Math.round(airportScore * 100),
    airportTransferLabel: airportTransferLabel(airportScore),
    stressLevel: stress,
    stressFreeSummary:
      stress === "low"
        ? "Logistics look calm enough for the selected pace."
        : "Use stress-free mode to reduce transfers, later mornings, hotel changes, and crowd pressure.",
    familyRealityLabel: family.label,
    familyRealitySummary: family.summary,
    visaSummary: `${destination.country} looks ${visa} visa complexity from the current planning data. Treat this as a planning signal, then verify official rules for your passport before booking.`,
    hiddenCostWarnings: hiddenCostWarnings(budgetItems),
    bestFor: [
      ...knownFor,
      input.travelerType === "family" ? "family-friendly pacing" : "",
      input.travelPace === "relaxed" ? "slower days" : "",
    ].filter(Boolean).slice(0, 4),
    watchOutFor: watchOutFor.length ? watchOutFor : ["No major red flags from the current inputs."],
    betterIf: betterIf.length ? betterIf : ["Keep this version and use compare mode only if you want alternatives."],
  };
}

export function buildSmartRewriteActions(input: TripInputData, destination?: DestinationResult): SmartRewriteAction[] {
  const budgetRisk = destination ? destination.estimatedTotal.realistic > input.budget : true;
  const easeRisk = destination ? destination.scores.travelEaseScore < 0.72 : true;
  return [
    {
      type: "make_cheaper",
      label: "Make cheaper",
      description: budgetRisk ? "Lower cost while keeping the core trip idea." : "Find an even better value version.",
      isPremium: true,
    },
    {
      type: "make_easier",
      label: "Make easier",
      description: easeRisk ? "Reduce transfers, walking load, and hard logistics." : "Keep the same trip but lower planning stress.",
      isPremium: true,
    },
    { type: "more_romantic", label: "More romantic", description: "Tune stays, meals, and pacing for couples.", isPremium: true },
    { type: "family_friendly", label: "Family-friendly", description: "Add kid-safe pacing, breaks, and practical logistics.", isPremium: true },
    { type: "rain_safe", label: "Rain-safe", description: "Add indoor swaps and weather-safe day structure.", isPremium: true },
    { type: "stress_free", label: "Stress-free", description: "Fewer transfers, later mornings, and calmer logistics.", isPremium: true },
    { type: "reduce_walking", label: "Reduce walking", description: "Lower walking intensity and cluster activities.", isPremium: true },
    { type: "avoid_crowds", label: "Avoid crowds", description: "Shift timing and neighborhoods away from peak pressure.", isPremium: true },
    { type: "weekend_escape", label: "Weekend escape", description: "Compress the idea into a short trip from your city.", isPremium: true },
    { type: "budget_comfort", label: "Budget vs comfort", description: "Show tradeoffs between cheaper stays, better location, and comfort.", isPremium: true },
    { type: "add_adventure", label: "Add adventure", description: "Increase outdoor and active experiences safely.", isPremium: true },
    { type: "slow_down", label: "Slow down", description: "Create a calmer version with fewer daily commitments.", isPremium: false },
  ];
}

export function enrichDestinationWithConfidence(params: {
  destination: DestinationResult;
  input: TripInputData;
  source?: ConfidenceDestinationInput;
}): DestinationResult {
  const source = params.source ?? {
    name: params.destination.name,
    country: params.destination.country,
    continent: params.destination.continent,
    daysAllocated: params.destination.daysAllocated,
  };
  const confidence = buildTripConfidence({
    input: params.input,
    destination: source,
    scores: params.destination.scores,
    estimatedRealistic: params.destination.estimatedTotal.realistic,
    budgetItems: params.destination.budgetBreakdown,
  });
  const decisionSignals = buildDecisionSignals({
    input: params.input,
    destination: source,
    scores: params.destination.scores,
    estimatedRealistic: params.destination.estimatedTotal.realistic,
    budgetItems: params.destination.budgetBreakdown,
  });
  return {
    ...params.destination,
    confidence,
    decisionSignals,
    smartRewriteActions: buildSmartRewriteActions(params.input, params.destination),
  };
}

export function buildNepalReadiness(params: {
  maxAltitudeM: number;
  difficulty: string;
  permitRequirements: string[];
  bestSeasonMatch: boolean;
  fitnessRequired: string;
  input: TripInputData;
  teahouseCostEstimate: { min: number; realistic: number; premium: number };
  gearChecklist: string[];
  acclimatizationDays: number;
}): NepalReadiness {
  const altitudeRisk: RiskLevel = params.maxAltitudeM >= 5000 ? "high" : params.maxAltitudeM >= 3800 ? "medium" : "low";
  const restricted = params.permitRequirements.some((p) => p.toLowerCase().includes("restricted"));
  const guideRequirement = restricted || params.difficulty === "extreme" ? "required" : params.maxAltitudeM >= 4200 ? "recommended" : "optional";
  const fitnessMatch =
    params.difficulty === "extreme"
      ? "stretch"
      : params.difficulty === "strenuous" && params.input.travelerType === "family"
        ? "stretch"
        : "good";
  const score =
    100 -
    (altitudeRisk === "high" ? 22 : altitudeRisk === "medium" ? 12 : 3) -
    (params.bestSeasonMatch ? 0 : 12) -
    (fitnessMatch === "stretch" ? 10 : 0) -
    (guideRequirement === "required" ? 6 : 0);

  return {
    score: Math.max(35, Math.min(95, score)),
    altitudeRisk,
    altitudeSummary: `${params.maxAltitudeM.toLocaleString()}m max altitude with ${params.acclimatizationDays} acclimatization day(s).`,
    permitRequirements: params.permitRequirements,
    guideRequirement,
    bestSeasonMatch: params.bestSeasonMatch,
    fitnessMatch,
    dailyElevationNote: altitudeRisk === "high" ? "Keep ascent conservative and never skip acclimatization days." : "Daily elevation profile is manageable with steady pacing.",
    permitRuleSummary: guideRequirement === "required"
      ? "Restricted-area rules require licensed guide or agency support. Verify current permits before paying deposits."
      : "Permits are required, but this route is generally more flexible than restricted areas. Verify current rules before booking.",
    altitudeSafetyActions: altitudeRisk === "high"
      ? ["Add acclimatization days", "Avoid rapid ascent above 3,000m", "Know AMS symptoms", "Carry insurance covering high altitude"]
      : ["Keep a steady ascent", "Hydrate well", "Monitor headaches or nausea"],
    teahouseCostEstimate: params.teahouseCostEstimate,
    gearChecklist: params.gearChecklist.slice(0, 10),
    safetySummary: guideRequirement === "required"
      ? "This route needs a licensed guide or agency support."
      : altitudeRisk === "high"
        ? "Altitude is the main risk. Hydration, slow ascent, and symptom monitoring matter."
        : "Good beginner-to-moderate safety profile when season and pacing are respected.",
  };
}
