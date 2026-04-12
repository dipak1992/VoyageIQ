import type { TripInputData, BudgetItem, BudgetRange } from "@/types/trip";
import type { Trek } from "./treks";

export interface NepalBudgetBreakdown {
  total: BudgetRange;
  items: BudgetItem[];
}

function range(min: number, realistic: number, premium: number): BudgetRange {
  return { min, realistic, premium };
}

export function estimateNepalBudget(
  input: TripInputData,
  trek: Trek
): NepalBudgetBreakdown {
  const { days, travelerType, departureCity } = input;
  const travelers = input.travelers || 1;

  // International flight estimate based on rough departure region
  const isAsia = ["bangkok", "delhi", "singapore", "dubai", "beijing", "tokyo", "kuala lumpur"].some(
    (city) => departureCity.toLowerCase().includes(city)
  );
  const flightPerPerson: BudgetRange = isAsia
    ? range(300, 500, 800)
    : range(700, 1100, 1800);

  // Domestic flight (Kathmandu -> trailhead, varies by trek)
  const domesticFlightMap: Record<string, BudgetRange> = {
    ebc: range(150, 180, 220),
    gokyo: range(150, 180, 220),
    "three-passes": range(150, 180, 220),
    "upper-mustang": range(130, 160, 200),
    kanchenjunga: range(140, 170, 210),
    rara: range(120, 150, 190),
    "upper-dolpo": range(160, 200, 250),
    // Bus/taxi treks: manaslu, abc, mardi-himal, tsum-valley, poon-hill -> $0
  };
  const domesticFlight: BudgetRange = domesticFlightMap[trek.id] ?? range(0, 0, 0);

  // Permits
  const permitTotal = trek.permitRequired.reduce((sum, p) => {
    const match = p.match(/\$(\d+)/);
    return sum + (match ? parseInt(match[1]) : 0);
  }, 0);

  // Guide + porter (recommended for all strenuous+ treks, high altitude, or restricted)
  const restrictedTreks = ["upper-mustang", "tsum-valley", "kanchenjunga", "upper-dolpo", "manaslu"];
  const needsGuide = trek.difficulty !== "moderate" || trek.maxAltitudeM > 5000 || restrictedTreks.includes(trek.id);
  const guideCostPerDay = needsGuide ? 35 : 0;
  const porterCostPerDay = trek.maxAltitudeM > 3500 ? 20 : 0;
  const guidePorterTotal = (guideCostPerDay + porterCostPerDay) * days;

  // Accommodation: teahouses on trek, guesthouses in cities
  const accPerDayOnTrek: BudgetRange = range(8, 15, 40);
  const accPerDayCity: BudgetRange = range(15, 35, 120);
  const trekDays = Math.min(days, trek.durationDays.max);
  const cityDays = Math.max(0, days - trekDays);
  const accTotal: BudgetRange = {
    min: accPerDayOnTrek.min * trekDays + accPerDayCity.min * cityDays,
    realistic: accPerDayOnTrek.realistic * trekDays + accPerDayCity.realistic * cityDays,
    premium: accPerDayOnTrek.premium * trekDays + accPerDayCity.premium * cityDays,
  };

  // Food (remote treks cost slightly more due to porter-carried supplies)
  const remoteTreks = ["pokhara-chitwan", "rara", "upper-dolpo", "kanchenjunga"];
  const foodPerDay: BudgetRange = remoteTreks.includes(trek.id)
    ? range(12, 20, 40)
    : range(10, 18, 35);
  const foodTotal: BudgetRange = {
    min: foodPerDay.min * days,
    realistic: foodPerDay.realistic * days,
    premium: foodPerDay.premium * days,
  };

  // Activities & sightseeing (Kathmandu temples, Pokhara boat, Chitwan safari)
  const activitiesTotal: BudgetRange = range(50, 120, 250);

  // Buffer (altitude sickness meds, emergency fund, tips)
  const bufferTotal: BudgetRange = range(50, 100, 200);

  const items: BudgetItem[] = [
    {
      category: "flights",
      label: "International flights (per person)",
      amount: flightPerPerson,
      currency: "USD",
      perDay: false,
      notes: isAsia ? "Estimate from Asia" : "Estimate from Western departure",
    },
    ...(domesticFlight.realistic > 0
      ? [{
          category: "flights" as const,
          label: `Domestic flight (Kathmandu ↔ ${trek.region})`,
          amount: domesticFlight,
          currency: "USD",
          perDay: false,
          notes: "Domestic flight — book early, weather dependent",
        }]
      : []),
    {
      category: "misc",
      label: "Trekking permits",
      amount: range(permitTotal, permitTotal, permitTotal + 20),
      currency: "USD",
      perDay: false,
      notes: trek.permitRequired.join(", "),
    },
    ...(guidePorterTotal > 0
      ? [{
          category: "activities" as const,
          label: `Guide + Porter (${days} days)`,
          amount: range(
            Math.round(guidePorterTotal * 0.8),
            guidePorterTotal,
            Math.round(guidePorterTotal * 1.3)
          ),
          currency: "USD",
          perDay: false,
          notes: needsGuide
            ? "Mandatory in restricted areas. Strongly recommended above 3500m."
            : "Optional but recommended for comfort and safety.",
        }]
      : []),
    {
      category: "accommodation",
      label: "Accommodation",
      amount: accTotal,
      currency: "USD",
      perDay: false,
      notes: "Teahouses on trek, guesthouse in Kathmandu/Pokhara",
    },
    {
      category: "food",
      label: `Food & drinks (${days} days)`,
      amount: foodTotal,
      currency: "USD",
      perDay: true,
      notes: "Dal bhat, momos, noodles on trek. Restaurant meals in cities.",
    },
    {
      category: "activities",
      label: "Activities & sightseeing",
      amount: activitiesTotal,
      currency: "USD",
      perDay: false,
      notes: "Kathmandu temples, Pokhara boat, Chitwan safari, etc.",
    },
    {
      category: "misc",
      label: "Buffer (meds, tips, emergency)",
      amount: bufferTotal,
      currency: "USD",
      perDay: false,
      notes: "Altitude sickness medication (Diamox), porter tips, unexpected costs",
    },
  ];

  // Total (multiply flights by traveler count)
  const flightMultiplier = travelers;
  const total: BudgetRange = {
    min: Math.round(
      flightPerPerson.min * flightMultiplier +
      domesticFlight.min * flightMultiplier +
      items.slice(2).reduce((s, i) => s + i.amount.min, 0)
    ),
    realistic: Math.round(
      flightPerPerson.realistic * flightMultiplier +
      domesticFlight.realistic * flightMultiplier +
      items.slice(2).reduce((s, i) => s + i.amount.realistic, 0)
    ),
    premium: Math.round(
      flightPerPerson.premium * flightMultiplier +
      domesticFlight.premium * flightMultiplier +
      items.slice(2).reduce((s, i) => s + i.amount.premium, 0)
    ),
  };

  return { total, items };
}
