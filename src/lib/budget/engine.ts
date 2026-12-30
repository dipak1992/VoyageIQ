import type { BudgetRange } from "@/types/trip";

// ─── Undated planning assumptions in USD. Lodging per room-night, others per traveler-day. ──────────────

interface CostProfile {
  accommodation: BudgetRange;
  food: BudgetRange;
  activities: BudgetRange;
  localTransport: BudgetRange;
}

// Cost profiles by cost index (1-5)
export const COST_PROFILES: Record<number, CostProfile> = {
  1: {
    accommodation: { min: 8, realistic: 20, premium: 60 },
    food: { min: 5, realistic: 12, premium: 30 },
    activities: { min: 5, realistic: 15, premium: 40 },
    localTransport: { min: 3, realistic: 8, premium: 25 },
  },
  2: {
    accommodation: { min: 15, realistic: 40, premium: 100 },
    food: { min: 10, realistic: 25, premium: 55 },
    activities: { min: 8, realistic: 25, premium: 60 },
    localTransport: { min: 5, realistic: 15, premium: 40 },
  },
  3: {
    accommodation: { min: 30, realistic: 80, premium: 200 },
    food: { min: 20, realistic: 45, premium: 90 },
    activities: { min: 15, realistic: 40, premium: 100 },
    localTransport: { min: 8, realistic: 20, premium: 50 },
  },
  4: {
    accommodation: { min: 50, realistic: 130, premium: 350 },
    food: { min: 35, realistic: 65, premium: 140 },
    activities: { min: 25, realistic: 60, premium: 150 },
    localTransport: { min: 12, realistic: 30, premium: 70 },
  },
  5: {
    accommodation: { min: 80, realistic: 200, premium: 500 },
    food: { min: 50, realistic: 100, premium: 200 },
    activities: { min: 40, realistic: 90, premium: 200 },
    localTransport: { min: 20, realistic: 45, premium: 100 },
  },
};
