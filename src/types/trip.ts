// ─── Input Types ────────────────────────────────────────────

export type TravelerType = "solo" | "couple" | "family" | "friends";
export type TravelPace = "relaxed" | "moderate" | "packed";
export type Flexibility = "rigid" | "moderate" | "flexible";
export type Season = "spring" | "summer" | "fall" | "winter";

export interface TripInputData {
  details?: import("@/lib/decision/contract").Details;
  budget: number;
  currency: string;
  days: number;
  travelerType: TravelerType;
  travelers: number;
  kids?: number;
  kidAges?: number[];
  interests: string[];
  travelPace: TravelPace;
  season: Season;
  departureDate?: string;
  departureCity: string;
  departureCountry?: string;
  destinationCountry?: string;
  specificDestination?: string;
  flexibility: Flexibility;
  dietaryNeeds: string[];
  accessibility: string[];
}

// ─── Score Types ────────────────────────────────────────────

export interface DestinationScores {
  tripFitScore: number;
  budgetFitScore: number;
  travelEaseScore: number;
  interestMatchScore: number;
  groupCompatScore: number;
  confidenceScore: number;
}

export type RiskLevel = "low" | "medium" | "high";

export interface TripConfidenceFactor {
  key:
    | "budget"
    | "season"
    | "visa"
    | "safety"
    | "transit"
    | "pace"
    | "group"
    | "hiddenCosts"
    | "airportTransfer"
    | "familyReality";
  label: string;
  score: number;
  risk: RiskLevel;
  summary: string;
}

export interface TripConfidence {
  score: number;
  label: "High confidence" | "Good with tradeoffs" | "Needs work";
  summary: string;
  factors: TripConfidenceFactor[];
}

export interface DestinationDecisionSignals {
  bestMonth: string;
  weatherRisk: RiskLevel;
  visaComplexity: RiskLevel;
  crowdLevel: RiskLevel;
  hiddenCostRisk: RiskLevel;
  travelEaseLabel: string;
  airportTransferScore: number;
  airportTransferLabel: string;
  stressLevel: RiskLevel;
  stressFreeSummary: string;
  familyRealityLabel: string;
  familyRealitySummary: string;
  visaSummary: string;
  hiddenCostWarnings: string[];
  bestFor: string[];
  watchOutFor: string[];
  betterIf: string[];
}

export type SmartRewriteType =
  | "make_cheaper"
  | "make_easier"
  | "more_romantic"
  | "family_friendly"
  | "rain_safe"
  | "stress_free"
  | "reduce_walking"
  | "avoid_crowds"
  | "weekend_escape"
  | "budget_comfort"
  | "add_adventure"
  | "slow_down";

export interface SmartRewriteAction {
  type: SmartRewriteType;
  label: string;
  description: string;
  isPremium: boolean;
}

export interface NepalReadiness {
  score: number;
  altitudeRisk: RiskLevel;
  altitudeSummary: string;
  permitRequirements: string[];
  guideRequirement: "optional" | "recommended" | "required";
  bestSeasonMatch: boolean;
  fitnessMatch: "good" | "stretch" | "not_recommended";
  dailyElevationNote: string;
  permitRuleSummary: string;
  altitudeSafetyActions: string[];
  teahouseCostEstimate: BudgetRange;
  gearChecklist: string[];
  safetySummary: string;
}

// ─── Budget Types ───────────────────────────────────────────

export interface BudgetRange {
  min: number;
  realistic: number;
  premium: number;
}

export interface BudgetItem {
  category: BudgetCategory;
  label: string;
  amount: BudgetRange;
  currency: string;
  perDay: boolean;
  notes?: string;
}

export type BudgetCategory =
  | "flights"
  | "accommodation"
  | "food"
  | "activities"
  | "transport"
  | "visa_permits"
  | "airport_transfer"
  | "emergency_buffer"
  | "hidden_costs"
  | "misc";

// ─── Itinerary Types ───────────────────────────────────────

export interface ItineraryDay {
  id?: string;
  dayNumber: number;
  date?: string;
  theme: string;
  summary: string;
  note?: string;
  items: ItineraryItem[];
}

export interface ItineraryItem {
  id?: string;
  orderIndex: number;
  timeSlot: string;
  type: "activity" | "meal" | "transport" | "rest";
  title: string;
  description: string;
  location?: string;
  estimatedCost: number;
  duration: number;
  bookingUrl?: string;
  tip?: string;
}

// ─── Accommodation & Food ───────────────────────────────────

export interface Accommodation {
  name: string;
  type: "hotel" | "hostel" | "airbnb" | "resort";
  pricePerNight: number;
  rating?: number;
  neighborhood?: string;
  whyRecommended: string;
  bookingUrl?: string;
}

export interface Restaurant {
  name: string;
  cuisine: string;
  priceLevel: 1 | 2 | 3 | 4;
  meal: "breakfast" | "lunch" | "dinner";
  whyRecommended: string;
  neighborhood?: string;
}

// ─── Destination Result ─────────────────────────────────────

export interface DestinationResult {
  costIndex?: number;
  destinationSlug: string;
  name: string;
  country: string;
  continent: string;
  rank: number;
  daysAllocated: number;
  imageUrl?: string;

  scores: DestinationScores;

  estimatedTotal: BudgetRange;
  budgetBreakdown: BudgetItem[];

  itinerary: ItineraryDay[];
  accommodations: Accommodation[];
  restaurants: Restaurant[];

  confidence: TripConfidence;
  decisionSignals: DestinationDecisionSignals;
  smartRewriteActions: SmartRewriteAction[];
  nepalReadiness?: NepalReadiness;
  nepalWarnings?: string[];

  explanation: string;
  whyThisDestination: string;
}

// ─── Full Trip Response ─────────────────────────────────────

export interface TripResponse {
  insight?:import("@/lib/st4b/assess").Insight;
  sample?: boolean;
  rights?: {
    seriesId: string; headId: string; parentId: string | null; sequence: number;
    canModify: boolean; creditRequired: boolean; included: boolean; allDays: boolean; canExport: boolean;
  };
  decision?: import("@/lib/decision/engine").Decision;
  estimateState?: "new" | "saved" | "legacy" | "stale";
  role?: "owner" | "editor" | "viewer";
  shared?: boolean;
  id: string;
  version: number;
  status: "GENERATING" | "GENERATED" | "FAILED";
  input: TripInputData;
  destinations: DestinationResult[];
  createdAt: string;
}

// ─── API Types ──────────────────────────────────────────────

export interface GenerateTripRequest {
  input: TripInputData;
  userId?: string;
}

export interface RegenerateTripRequest {
  tripId: string;
  feedback?: string;
  adjustments?: Partial<TripInputData>;
}

export interface ApiError {
  error: string;
  details?: string;
  authRequired?: boolean;
  upgradeRequired?: boolean;
}
