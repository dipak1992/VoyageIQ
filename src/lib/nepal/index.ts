/**
 * Nepal Travel Intelligence Module — Hybrid (Context Injection)
 *
 * Activated when: input.destinationCountry === "Nepal"
 * Approach:
 *   • Always compute deterministic grounding data (trek / budget / safety / scoring)
 *   • Free tier → return simplified single-destination result (no AI call, zero cost)
 *   • Pro tier  → inject grounding into AI prompt for a personalized itinerary
 *                 and return trek + Kathmandu multi-destination with full details
 */

import type {
  TripInputData,
  DestinationResult,
  DestinationScores,
  ItineraryDay,
  Accommodation,
} from "@/types/trip";
import { recommendTrek, NEPAL_TREKS, type Trek } from "./treks";
import { estimateNepalBudget } from "./budget";
import { scoreNepalTrip } from "./scoring";
import { generateNepalItinerary } from "./itinerary";
import { generateSafetyWarnings } from "./safety";
import { aiJsonRequest, AI_MODEL_FAST } from "@/lib/ai/client";
import { buildNepalReadiness, enrichDestinationWithConfidence } from "@/lib/trip-confidence";

export { generateSafetyWarnings } from "./safety";
export { recommendTrek } from "./treks";

export function isNepalTrip(input: TripInputData): boolean {
  const dest = (input.destinationCountry ?? "").toLowerCase();
  return dest === "nepal" || dest.includes("nepal");
}

export async function runNepalPipeline(
  input: TripInputData
): Promise<DestinationResult[]> {
  const isPro = Boolean((input as TripInputData & { isPro?: boolean }).isPro);

  // ── Deterministic grounding data (shared by both tiers) ──
  const trek = recommendTrek(input);
  const budget = estimateNepalBudget(input, trek);
  const nepalScores = scoreNepalTrip(input, trek, budget);
  const warnings = generateSafetyWarnings(input, trek);
  const baseItinerary = generateNepalItinerary(input, trek);

  const scores: DestinationScores = {
    tripFitScore: nepalScores.overallScore,
    budgetFitScore: nepalScores.budgetFit,
    travelEaseScore: Math.max(0, 1 - nepalScores.altitudeRisk * 0.6),
    interestMatchScore: nepalScores.experienceMatch,
    groupCompatScore:
      input.travelerType === "solo" || input.travelerType === "friends" ? 0.85 : 0.65,
    confidenceScore: 0.92,
  };

  const criticalWarnings = warnings
    .filter((w) => w.level === "critical" || w.level === "warning")
    .map((w) => w.message)
    .join(" ");

  const nepalReadiness = buildNepalReadiness({
    maxAltitudeM: trek.maxAltitudeM,
    difficulty: trek.difficulty,
    permitRequirements: trek.permitRequired,
    bestSeasonMatch: trek.bestSeasons.includes(input.season),
    fitnessRequired: trek.fitnessRequired,
    input,
    teahouseCostEstimate: { min: 8, realistic: 15, premium: 40 },
    gearChecklist: [
      ...trek.equipment.essentials,
      ...trek.equipment.clothing.slice(0, 4),
      ...trek.equipment.gear.slice(0, 3),
    ],
    acclimatizationDays: trek.acclimatizationDays,
  });

  // ───────────────── FREE TIER ─────────────────
  // 1 destination, stripped itinerary, 1 hotel/restaurant, upsell message.
  if (!isPro) {
    const freeDest: DestinationResult = enrichDestinationWithConfidence({
      input,
      source: {
        name: trek.name,
        country: "Nepal",
        continent: "Asia",
        costIndex: 2,
        safetyIndex: 4,
        infrastructureIdx: trek.difficulty === "extreme" ? 2 : 3,
        bestMonths: trek.bestSeasons,
        peakMonths: ["april", "october", "november"],
        knownFor: trek.highlights,
        daysAllocated: Math.min(input.days, trek.durationDays.max),
      },
      destination: ({
        destinationSlug: `nepal-${trek.id}`,
        name: trek.name,
        country: "Nepal",
        continent: "Asia",
        rank: 1,
        daysAllocated: Math.min(input.days, trek.durationDays.max),
        imageUrl: getNepalImage(trek.id),
        scores,
        estimatedTotal: budget.total,
        budgetBreakdown: budget.items.slice(0, 4),
        itinerary: baseItinerary.map(stripDayDetails),
        accommodations: [pickAccommodation(trek, "budget")],
        restaurants: [
          {
            name: "Teahouse Dal Bhat",
            cuisine: "Nepali",
            priceLevel: 1,
            meal: "lunch",
            whyRecommended:
              "Unlimited dal bhat refills at every teahouse — the trekker's fuel. ~$5–8.",
            neighborhood: trek.region,
          },
        ],
        nepalReadiness,
        explanation: `${trek.name} — max altitude ${trek.maxAltitudeM.toLocaleString()}m, ${trek.difficulty} difficulty, best in ${trek.bestSeasons.join("/")}. ${trek.description} ⭐ Upgrade to Pro for an AI-personalized day-by-day itinerary, full line-item budget, Kathmandu add-on, and ${NEPAL_TREKS.length - 1} alternative trek routes with booking guidance.`,
        whyThisDestination: `Nepal is home to 8 of the world's 14 eight-thousanders. ${trek.name} matches your ${input.days}-day, $${input.budget} trip in ${input.season}. ${criticalWarnings.slice(0, 240)}`,
      } as DestinationResult),
    });
    return [freeDest];
  }

  // ───────────────── PRO TIER ─────────────────
  // AI-personalized itinerary grounded in real Nepal data (deterministic fallback).
  const itinerary = await personalizeItinerary(input, trek, baseItinerary).catch(
    () => baseItinerary
  );

  const alternativeTreks = NEPAL_TREKS.filter((t) => t.id !== trek.id)
    .map((t) => `${t.name} (${t.maxAltitudeM}m, ${t.difficulty})`)
    .join(" • ");

  const seasonNote = !trek.bestSeasons.includes(input.season)
    ? ` Note: ${input.season} is off-season — expect variable conditions.`
    : "";

  const primary: DestinationResult = enrichDestinationWithConfidence({
    input,
    source: {
      name: trek.name,
      country: "Nepal",
      continent: "Asia",
      costIndex: 2,
      safetyIndex: 4,
      infrastructureIdx: trek.difficulty === "extreme" ? 2 : 3,
      bestMonths: trek.bestSeasons,
      peakMonths: ["april", "october", "november"],
      knownFor: trek.highlights,
      daysAllocated: Math.min(input.days, trek.durationDays.max),
    },
    destination: ({
      destinationSlug: `nepal-${trek.id}`,
      name: trek.name,
      country: "Nepal",
      continent: "Asia",
      rank: 1,
      daysAllocated: Math.min(input.days, trek.durationDays.max),
      imageUrl: getNepalImage(trek.id),
      scores,
      estimatedTotal: budget.total,
      budgetBreakdown: budget.items,
      itinerary,
      accommodations: [
        pickAccommodation(trek, "comfort"),
        pickAccommodation(trek, "budget"),
      ],
      restaurants: [
        {
          name: "New Everest Steak House",
          cuisine: "Nepali / International",
          priceLevel: 2,
          meal: "dinner",
          whyRecommended:
            "Beloved Thamel institution — dal bhat, steaks, and apple pie after your trek.",
          neighborhood: "Thamel, Kathmandu",
        },
        {
          name: "Teahouse Dal Bhat",
          cuisine: "Nepali",
          priceLevel: 1,
          meal: "lunch",
          whyRecommended:
            "Unlimited dal bhat refills at every teahouse — the trekker's fuel.",
          neighborhood: trek.region,
        },
        {
          name: "Momos & Co.",
          cuisine: "Tibetan / Nepali",
          priceLevel: 1,
          meal: "breakfast",
          whyRecommended:
            "Steamed momos, tsampa porridge, yak butter tea — authentic mountain breakfast.",
          neighborhood: "Namche Bazaar / Lakeside Pokhara",
        },
      ],
      nepalReadiness,
      explanation: `${trek.name} is your best match: max altitude ${trek.maxAltitudeM.toLocaleString()}m, ${trek.difficulty} difficulty, ${trek.acclimatizationDays} acclimatization day(s) built in. Budget fit: ${Math.round(nepalScores.budgetFit * 100)}%. ${trek.description}${seasonNote} Alternative routes: ${alternativeTreks}.`,
      whyThisDestination: `Nepal is home to 8 of the world's 14 eight-thousanders including Everest (8849m), Kangchenjunga, and Lhotse. ${trek.name} was selected based on your ${input.days}-day window, $${input.budget} budget, and ${input.season} travel dates. ${criticalWarnings}`,
    } as DestinationResult),
  });

  // Add Kathmandu as a second destination if budget/days allow
  if (input.days >= 7 && budget.total.realistic < input.budget * 1.2) {
    return [primary, buildKathmanduDestination(scores)];
  }
  return [primary];
}

// ─── AI Context Injection (Pro only) ──────────────────────
// Personalize the itinerary narrative using real Nepal data as grounding.
async function personalizeItinerary(
  input: TripInputData,
  trek: Trek,
  baseItinerary: ItineraryDay[]
): Promise<ItineraryDay[]> {
  const context = `REAL NEPAL DATA — use ONLY these facts and place names:
Trek: ${trek.name} (${trek.region})
Max altitude: ${trek.maxAltitudeM}m  •  Difficulty: ${trek.difficulty}
Acclimatization days required: ${trek.acclimatizationDays}
Permits: ${trek.permitRequired.join(", ")}
Real locations on route: ${trek.highlights.join(" • ")}
Best seasons: ${trek.bestSeasons.join(", ")}
Baseline day structure: ${baseItinerary.map((d, i) => `D${i + 1}:${d.theme}`).join(" → ")}`;

  const userPrompt = `Traveler: ${input.travelers}×${input.travelerType}, ${input.days} days, budget $${input.budget}, ${input.season}, pace ${input.travelPace}.
Interests: ${input.interests.join(", ")}.${(input.kids ?? 0) > 0 ? ` Kids: ${input.kids} (ages ${(input.kidAges ?? []).join(", ")}).` : ""}

Personalize a ${baseItinerary.length}-day itinerary using the baseline structure above as the skeleton. Adjust titles, descriptions, tips, and pacing to this traveler's interests — but use ONLY the real place names listed in the context. NEVER invent villages, passes, or lodges. Preserve ALL acclimatization days — altitude safety is non-negotiable. Be concrete and practical.

Return ONLY JSON:
{"itinerary":[{"dayNumber":1,"theme":"...","summary":"1 sentence","items":[{"orderIndex":0,"timeSlot":"Morning","type":"activity","title":"...","description":"...","location":"real place","estimatedCost":0,"duration":120,"tip":"optional"}]}]}`;

  const result = await aiJsonRequest<{ itinerary: ItineraryDay[] }>(
    "You are a Nepal trekking guide. Personalize itineraries using only the real places and data provided. Never invent place names. Return ONLY valid JSON, no markdown.",
    `${context}\n\n${userPrompt}`,
    { model: AI_MODEL_FAST, maxTokens: 3000 }
  );
  return result.itinerary && result.itinerary.length > 0 ? result.itinerary : baseItinerary;
}

// ─── Helpers ───────────────────────────────────────────────

function stripDayDetails(day: ItineraryDay): ItineraryDay {
  return {
    ...day,
    items: day.items.slice(0, 2).map((it) => ({ ...it, tip: undefined })),
  };
}

function pickAccommodation(trek: Trek, tier: "comfort" | "budget"): Accommodation {
  const comfortMap: Record<string, { name: string; price: number; neighborhood: string }> = {
    ebc: { name: "Yeti Mountain Home Namche", price: 25, neighborhood: "Namche Bazaar" },
    "pokhara-chitwan": { name: "Temple Tree Resort & Spa", price: 80, neighborhood: "Lakeside Pokhara" },
    gokyo: { name: "Gokyo Resort", price: 20, neighborhood: "Gokyo Village" },
    abc: { name: "ABC Lodge", price: 15, neighborhood: "Annapurna Base Camp" },
    kanchenjunga: { name: "Mountain Lodge", price: 15, neighborhood: "Ghunsa" },
    "poon-hill": { name: "Sunny Lodge Ghorepani", price: 15, neighborhood: "Ghorepani" },
  };

  const budgetMap: Record<string, { name: string; price: number; neighborhood: string }> = {
    ebc: { name: "Everest Summit Lodge", price: 12, neighborhood: "Khumbu Trail Teahouses" },
    gokyo: { name: "Gokyo Teahouse", price: 10, neighborhood: "Gokyo Village" },
    abc: { name: "Deurali Lodge", price: 8, neighborhood: "Annapurna Sanctuary" },
    kanchenjunga: { name: "Ghunsa Guesthouse", price: 8, neighborhood: "Ghunsa" },
    "poon-hill": { name: "Ghorepani Teahouse", price: 8, neighborhood: "Ghorepani" },
  };

  if (tier === "comfort") {
    const c = comfortMap[trek.id];
    return {
      name: c?.name ?? "Mountain Lodge",
      type: "hotel",
      pricePerNight: c?.price ?? 15,
      rating: 4.3,
      neighborhood: c?.neighborhood ?? trek.region,
      whyRecommended:
        "Best comfort-to-altitude ratio. Reliable hot water and charging facilities.",
    };
  }

  const b = budgetMap[trek.id];
  return {
    name: b?.name ?? "Heritage Guesthouse Thamel",
    type: "hostel",
    pricePerNight: b?.price ?? 10,
    rating: 4.0,
    neighborhood: b?.neighborhood ?? trek.region,
    whyRecommended:
      "Budget-friendly teahouse style with authentic local hospitality.",
  };
}

function buildKathmanduDestination(base: DestinationScores): DestinationResult {
  const destination = {
    destinationSlug: "nepal-kathmandu",
    name: "Kathmandu Valley",
    country: "Nepal",
    continent: "Asia",
    rank: 2,
    daysAllocated: 2,
    imageUrl:
      "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&h=630&fit=crop",
    scores: { ...base, travelEaseScore: 0.75, tripFitScore: 0.82 },
    estimatedTotal: { min: 80, realistic: 150, premium: 300 },
    budgetBreakdown: [
      {
        category: "accommodation",
        label: "Thamel guesthouse (2 nights)",
        amount: { min: 30, realistic: 60, premium: 150 },
        currency: "USD",
        perDay: false,
      },
      {
        category: "food",
        label: "Food & drinks (2 days)",
        amount: { min: 20, realistic: 40, premium: 80 },
        currency: "USD",
        perDay: true,
      },
      {
        category: "activities",
        label: "Heritage sites & sightseeing",
        amount: { min: 20, realistic: 40, premium: 70 },
        currency: "USD",
        perDay: false,
      },
    ],
    itinerary: [
      {
        dayNumber: 1,
        theme: "Kathmandu Heritage Tour",
        summary:
          "Swayambhunath, Boudhanath, Pashupatinath — 7 UNESCO World Heritage sites in the valley.",
        items: [
          {
            orderIndex: 0,
            timeSlot: "Morning",
            type: "activity",
            title: "Swayambhunath (Monkey Temple)",
            description: "Hilltop stupa with 365 steps and panoramic valley views.",
            location: "Swayambhunath",
            estimatedCost: 4,
            duration: 120,
          },
          {
            orderIndex: 1,
            timeSlot: "Afternoon",
            type: "activity",
            title: "Boudhanath Stupa",
            description:
              "One of the largest Buddhist stupas in Asia — prayer wheel circumambulation.",
            location: "Boudhanath",
            estimatedCost: 3,
            duration: 120,
          },
          {
            orderIndex: 2,
            timeSlot: "Evening",
            type: "meal",
            title: "Thamel rooftop dinner",
            description:
              "Dal bhat or international cuisine at one of Thamel's rooftop restaurants.",
            location: "Thamel",
            estimatedCost: 10,
            duration: 90,
          },
        ],
      },
      {
        dayNumber: 2,
        theme: "Bhaktapur & Shopping",
        summary: "Medieval city Bhaktapur, pottery square, and souvenir shopping.",
        items: [
          {
            orderIndex: 0,
            timeSlot: "Morning",
            type: "activity",
            title: "Bhaktapur Durbar Square",
            description:
              "Best-preserved medieval city in Nepal — pottery square, 55-window palace.",
            location: "Bhaktapur",
            estimatedCost: 15,
            duration: 240,
            tip: "Entry fee includes all sites within the walled city.",
          },
          {
            orderIndex: 1,
            timeSlot: "Afternoon",
            type: "activity",
            title: "Thamel shopping",
            description:
              "Thangka paintings, pashmina scarves, prayer flags, singing bowls.",
            location: "Thamel",
            estimatedCost: 30,
            duration: 120,
          },
        ],
      },
    ],
    accommodations: [
      {
        name: "Hotel Thamel",
        type: "hotel",
        pricePerNight: 35,
        rating: 4.1,
        neighborhood: "Thamel",
        whyRecommended:
          "Central location, rooftop views, excellent breakfast included.",
      },
    ],
    restaurants: [
      {
        name: "Bhojanalay",
        cuisine: "Traditional Nepali",
        priceLevel: 1,
        meal: "dinner",
        whyRecommended:
          "Authentic thali on the floor, cushion seating, live folk music.",
        neighborhood: "Thamel",
      },
    ],
    explanation:
      "Kathmandu is the gateway to all Nepal adventures — 7 UNESCO sites within the valley, vibrant Thamel bazaar, and the perfect acclimatization base before and after high-altitude treks.",
    whyThisDestination:
      "Every Nepal trip starts and ends in Kathmandu. 2 days here lets you experience ancient temples, collect permits, recover, and shop for souvenirs before flying home.",
  } as DestinationResult;
  return enrichDestinationWithConfidence({
    destination,
    input: {
      budget: 1000,
      currency: "USD",
      days: 2,
      travelerType: "solo",
      travelers: 1,
      interests: ["culture", "food"],
      travelPace: "moderate",
      season: "fall",
      departureCity: "Kathmandu",
      flexibility: "moderate",
      dietaryNeeds: [],
      accessibility: [],
    },
    source: {
      name: "Kathmandu Valley",
      country: "Nepal",
      continent: "Asia",
      costIndex: 2,
      safetyIndex: 4,
      infrastructureIdx: 3,
      bestMonths: ["march", "april", "october", "november"],
      peakMonths: ["october", "november"],
      knownFor: ["culture", "temples", "food"],
      daysAllocated: 2,
    },
  });
}

function getNepalImage(trekId: string): string {
  const images: Record<string, string> = {
    ebc: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&h=630&fit=crop",
    "annapurna-circuit":
      "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1200&h=630&fit=crop",
    langtang:
      "https://images.unsplash.com/photo-1526392060635-9d6019884377?w=1200&h=630&fit=crop",
    "upper-mustang":
      "https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=1200&h=630&fit=crop",
    "pokhara-chitwan":
      "https://images.unsplash.com/photo-1539020140153-e479b8c22e70?w=1200&h=630&fit=crop",
    manaslu:
      "https://images.unsplash.com/photo-1585409677983-0f6c41128c89?w=1200&h=630&fit=crop",
    abc:
      "https://images.unsplash.com/photo-1587974928442-77dc3e0dba72?w=1200&h=630&fit=crop",
    "mardi-himal":
      "https://images.unsplash.com/photo-1571401835393-8c5f35328320?w=1200&h=630&fit=crop",
    gokyo:
      "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&h=630&fit=crop",
    "three-passes":
      "https://images.unsplash.com/photo-1486911278844-a81c5267e227?w=1200&h=630&fit=crop",
    kanchenjunga:
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&h=630&fit=crop",
    "tsum-valley":
      "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&h=630&fit=crop",
    rara:
      "https://images.unsplash.com/photo-1605649487212-47bdab064df7?w=1200&h=630&fit=crop",
    "poon-hill":
      "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1200&h=630&fit=crop",
    "upper-dolpo":
      "https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=1200&h=630&fit=crop",
  };
  return (
    images[trekId] ??
    "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&h=630&fit=crop"
  );
}
