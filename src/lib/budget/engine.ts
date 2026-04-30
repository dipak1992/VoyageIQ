import type { BudgetItem, BudgetRange, TripInputData } from "@/types/trip";

// ─── Cost Database (per person per day in USD) ──────────────

interface CostProfile {
  flights: { short: BudgetRange; medium: BudgetRange; long: BudgetRange };
  accommodation: BudgetRange;
  food: BudgetRange;
  activities: BudgetRange;
  localTransport: BudgetRange;
}

// Cost profiles by cost index (1-5)
const COST_PROFILES: Record<number, CostProfile> = {
  1: {
    flights: {
      short: { min: 80, realistic: 150, premium: 350 },
      medium: { min: 200, realistic: 400, premium: 900 },
      long: { min: 350, realistic: 700, premium: 1800 },
    },
    accommodation: { min: 8, realistic: 20, premium: 60 },
    food: { min: 5, realistic: 12, premium: 30 },
    activities: { min: 5, realistic: 15, premium: 40 },
    localTransport: { min: 3, realistic: 8, premium: 25 },
  },
  2: {
    flights: {
      short: { min: 100, realistic: 200, premium: 500 },
      medium: { min: 250, realistic: 500, premium: 1100 },
      long: { min: 400, realistic: 800, premium: 2000 },
    },
    accommodation: { min: 15, realistic: 40, premium: 100 },
    food: { min: 10, realistic: 25, premium: 55 },
    activities: { min: 8, realistic: 25, premium: 60 },
    localTransport: { min: 5, realistic: 15, premium: 40 },
  },
  3: {
    flights: {
      short: { min: 150, realistic: 300, premium: 700 },
      medium: { min: 350, realistic: 650, premium: 1400 },
      long: { min: 500, realistic: 1000, premium: 2500 },
    },
    accommodation: { min: 30, realistic: 80, premium: 200 },
    food: { min: 20, realistic: 45, premium: 90 },
    activities: { min: 15, realistic: 40, premium: 100 },
    localTransport: { min: 8, realistic: 20, premium: 50 },
  },
  4: {
    flights: {
      short: { min: 200, realistic: 400, premium: 900 },
      medium: { min: 400, realistic: 800, premium: 1800 },
      long: { min: 600, realistic: 1200, premium: 3000 },
    },
    accommodation: { min: 50, realistic: 130, premium: 350 },
    food: { min: 35, realistic: 65, premium: 140 },
    activities: { min: 25, realistic: 60, premium: 150 },
    localTransport: { min: 12, realistic: 30, premium: 70 },
  },
  5: {
    flights: {
      short: { min: 250, realistic: 500, premium: 1200 },
      medium: { min: 500, realistic: 1000, premium: 2200 },
      long: { min: 800, realistic: 1500, premium: 4000 },
    },
    accommodation: { min: 80, realistic: 200, premium: 500 },
    food: { min: 50, realistic: 100, premium: 200 },
    activities: { min: 40, realistic: 90, premium: 200 },
    localTransport: { min: 20, realistic: 45, premium: 100 },
  },
};

// ─── Seasonal Multipliers ───────────────────────────────────

function getSeasonMultiplier(
  season: string,
  peakMonths: string[]
): BudgetRange {
  const seasonMonths: Record<string, string[]> = {
    spring: ["march", "april", "may"],
    summer: ["june", "july", "august"],
    fall: ["september", "october", "november"],
    winter: ["december", "january", "february"],
  };

  const months = seasonMonths[season] ?? [];
  const peakSet = new Set(peakMonths.map((m) => m.toLowerCase()));
  const overlap = months.filter((m) => peakSet.has(m)).length;

  // More peak overlap = higher prices
  const factor = 1 + overlap * 0.1;
  return { min: factor * 0.95, realistic: factor, premium: factor * 1.05 };
}

// ─── Flight Distance Classifier ─────────────────────────────

function classifyFlightDistance(
  departureContinent: string,
  destContinent: string
): "short" | "medium" | "long" {
  if (departureContinent === destContinent) return "short";

  const adjacent: Record<string, string[]> = {
    "North America": ["South America", "Europe"],
    "South America": ["North America", "Africa"],
    Europe: ["North America", "Africa", "Asia"],
    Africa: ["Europe", "South America", "Asia"],
    Asia: ["Europe", "Africa", "Oceania"],
    Oceania: ["Asia"],
  };

  if (adjacent[departureContinent]?.includes(destContinent)) return "medium";
  return "long";
}

// ─── Main Budget Calculator ─────────────────────────────────

export interface BudgetEstimateInput {
  input: TripInputData;
  costIndex: number;
  destContinent: string;
  peakMonths: string[];
  departureContinent?: string;
  daysAtDestination: number;
}

export interface BudgetEstimate {
  items: BudgetItem[];
  totalMin: number;
  totalRealistic: number;
  totalPremium: number;
}

export function calculateBudget(params: BudgetEstimateInput): BudgetEstimate {
  const {
    input,
    costIndex,
    destContinent,
    peakMonths,
    departureContinent,
    daysAtDestination,
  } = params;

  const profile = COST_PROFILES[costIndex] ?? COST_PROFILES[3];
  const seasonMult = getSeasonMultiplier(input.season, peakMonths);
  const flightDist = classifyFlightDistance(
    departureContinent ?? "North America",
    destContinent
  );

  const days = daysAtDestination;
  const travelers = input.travelers;

  // Group discount for activities/transport
  const groupFactor =
    travelers >= 4 ? 0.85 : travelers >= 2 ? 0.92 : 1;

  const items: BudgetItem[] = [];

  // Flights (per person, round trip)
  const flights = profile.flights[flightDist];
  items.push({
    category: "flights",
    label: `Round-trip flights (${flightDist} haul)`,
    amount: {
      min: Math.round(flights.min * seasonMult.min * travelers),
      realistic: Math.round(flights.realistic * seasonMult.realistic * travelers),
      premium: Math.round(flights.premium * seasonMult.premium * travelers),
    },
    currency: input.currency,
    perDay: false,
  });

  // Accommodation (per night, assume shared rooms for couples/family)
  const roomFactor =
    input.travelerType === "solo"
      ? 1
      : input.travelerType === "couple"
        ? 1
        : Math.ceil(travelers / 2);
  items.push({
    category: "accommodation",
    label: `Accommodation (${days} nights)`,
    amount: {
      min: Math.round(profile.accommodation.min * days * roomFactor * seasonMult.min),
      realistic: Math.round(
        profile.accommodation.realistic * days * roomFactor * seasonMult.realistic
      ),
      premium: Math.round(
        profile.accommodation.premium * days * roomFactor * seasonMult.premium
      ),
    },
    currency: input.currency,
    perDay: false,
    notes: `${roomFactor} room(s) for ${travelers} traveler(s)`,
  });

  // Food (per person per day)
  items.push({
    category: "food",
    label: `Food & dining (${days} days)`,
    amount: {
      min: Math.round(profile.food.min * days * travelers),
      realistic: Math.round(profile.food.realistic * days * travelers),
      premium: Math.round(profile.food.premium * days * travelers),
    },
    currency: input.currency,
    perDay: false,
  });

  // Activities
  const paceMultiplier =
    input.travelPace === "relaxed" ? 0.7 : input.travelPace === "packed" ? 1.3 : 1;
  items.push({
    category: "activities",
    label: `Activities & experiences`,
    amount: {
      min: Math.round(
        profile.activities.min * days * travelers * paceMultiplier * groupFactor
      ),
      realistic: Math.round(
        profile.activities.realistic *
          days *
          travelers *
          paceMultiplier *
          groupFactor
      ),
      premium: Math.round(
        profile.activities.premium * days * travelers * paceMultiplier * groupFactor
      ),
    },
    currency: input.currency,
    perDay: false,
  });

  // Local transport
  items.push({
    category: "transport",
    label: `Local transportation`,
    amount: {
      min: Math.round(
        profile.localTransport.min * days * groupFactor
      ),
      realistic: Math.round(
        profile.localTransport.realistic * days * groupFactor
      ),
      premium: Math.round(
        profile.localTransport.premium * days * groupFactor
      ),
    },
    currency: input.currency,
    perDay: false,
  });

  // Airport transfer / arrival simplicity costs
  items.push({
    category: "airport_transfer",
    label: "Airport transfers",
    amount: {
      min: Math.round(18 * travelers * (costIndex / 3)),
      realistic: Math.round(38 * travelers * (costIndex / 3)),
      premium: Math.round(90 * travelers * (costIndex / 3)),
    },
    currency: input.currency,
    perDay: false,
    notes: "Arrival and departure transfers, taxis, rideshare, or airport rail.",
  });

  // Visa / permits / entry paperwork rough allowance
  const visaBase = costIndex >= 4 ? 40 : costIndex >= 2 ? 25 : 15;
  items.push({
    category: "visa_permits",
    label: "Visa, permits & entry fees",
    amount: {
      min: Math.round(visaBase * 0.5 * travelers),
      realistic: Math.round(visaBase * travelers),
      premium: Math.round(visaBase * 1.8 * travelers),
    },
    currency: input.currency,
    perDay: false,
    notes: "Rough allowance for entry paperwork, local permits, or tourist taxes. Verify official rules before booking.",
  });

  // Miscellaneous (10% of subtotal)
  const subtotalMin = items.reduce((s, i) => s + i.amount.min, 0);
  const subtotalReal = items.reduce((s, i) => s + i.amount.realistic, 0);
  const subtotalPrem = items.reduce((s, i) => s + i.amount.premium, 0);

  items.push({
    category: "misc",
    label: `Tips, souvenirs & miscellaneous`,
    amount: {
      min: Math.round(subtotalMin * 0.08),
      realistic: Math.round(subtotalReal * 0.1),
      premium: Math.round(subtotalPrem * 0.12),
    },
    currency: input.currency,
    perDay: false,
  });

  const bufferBaseMin = items.reduce((s, i) => s + i.amount.min, 0);
  const bufferBaseReal = items.reduce((s, i) => s + i.amount.realistic, 0);
  const bufferBasePrem = items.reduce((s, i) => s + i.amount.premium, 0);

  items.push({
    category: "emergency_buffer",
    label: "Emergency buffer",
    amount: {
      min: Math.round(bufferBaseMin * 0.05),
      realistic: Math.round(bufferBaseReal * 0.08),
      premium: Math.round(bufferBasePrem * 0.1),
    },
    currency: input.currency,
    perDay: false,
    notes: "Cash cushion for delays, medical needs, replacement transport, weather swaps, or missed connections.",
  });

  const totalMin = items.reduce((s, i) => s + i.amount.min, 0);
  const totalRealistic = items.reduce((s, i) => s + i.amount.realistic, 0);
  const totalPremium = items.reduce((s, i) => s + i.amount.premium, 0);

  return { items, totalMin, totalRealistic, totalPremium };
}
