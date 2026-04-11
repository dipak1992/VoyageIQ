/**
 * Nepal Travel Intelligence Module
 *
 * Activated when: input.destinationCountry === "Nepal"
 * Returns: DestinationResult[] — identical shape to the normal AI pipeline output
 * Plug-in point: src/lib/ai/pipeline.ts → runTripPipeline()
 */

import type { TripInputData, DestinationResult, DestinationScores } from "@/types/trip";
import { recommendTrek } from "./treks";
import { estimateNepalBudget } from "./budget";
import { scoreNepalTrip } from "./scoring";
import { generateNepalItinerary } from "./itinerary";
import { generateSafetyWarnings } from "./safety";

export { generateSafetyWarnings } from "./safety";
export { recommendTrek } from "./treks";

export function isNepalTrip(input: TripInputData): boolean {
  const dest = (input.destinationCountry ?? "").toLowerCase();
  return dest === "nepal" || dest.includes("nepal");
}

export async function runNepalPipeline(
  input: TripInputData
): Promise<DestinationResult[]> {
  const trek = recommendTrek(input);
  const budget = estimateNepalBudget(input, trek);
  const nepalScores = scoreNepalTrip(input, trek, budget);
  const itinerary = generateNepalItinerary(input, trek);
  const warnings = generateSafetyWarnings(input, trek);

  // Map Nepal-specific scores → standard DestinationScores shape
  const scores: DestinationScores = {
    tripFitScore: nepalScores.overallScore,
    budgetFitScore: nepalScores.budgetFit,
    travelEaseScore: Math.max(0, 1 - nepalScores.altitudeRisk * 0.6),
    interestMatchScore: nepalScores.experienceMatch,
    groupCompatScore: input.travelerType === "solo" || input.travelerType === "friends" ? 0.85 : 0.65,
    confidenceScore: 0.92, // High confidence — deterministic Nepal data
  };

  // Primary trek destination
  const primaryDestination: DestinationResult = {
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
      {
        name: trek.id === "ebc" ? "Yeti Mountain Home Namche" : trek.id === "pokhara-chitwan" ? "Temple Tree Resort & Spa" : "Mountain Lodges of Nepal",
        type: "hotel",
        pricePerNight: trek.id === "pokhara-chitwan" ? 80 : 25,
        rating: 4.3,
        neighborhood: trek.id === "ebc" ? "Namche Bazaar" : trek.id === "pokhara-chitwan" ? "Lakeside Pokhara" : trek.region,
        whyRecommended: "Best comfort-to-altitude ratio. Reliable hot water and charging facilities.",
        bookingUrl: undefined,
      },
      {
        name: trek.id === "ebc" ? "Everest Summit Lodge" : "Heritage Guesthouse Thamel",
        type: "hostel",
        pricePerNight: trek.id === "ebc" ? 12 : 20,
        rating: 4.0,
        neighborhood: trek.id === "ebc" ? "Khumbu Trail Teahouses" : "Thamel, Kathmandu",
        whyRecommended: "Budget-friendly teahouse style with authentic Sherpa hospitality.",
      },
    ],

    restaurants: [
      {
        name: "New Everest Steak House",
        cuisine: "Nepali / International",
        priceLevel: 2,
        meal: "dinner",
        whyRecommended: "Beloved Thamel institution — dal bhat, steaks, and apple pie after your trek.",
        neighborhood: "Thamel, Kathmandu",
      },
      {
        name: "Teahouse Dal Bhat",
        cuisine: "Nepali",
        priceLevel: 1,
        meal: "lunch",
        whyRecommended: "Unlimited dal bhat refills at every teahouse — the trekker's fuel. ~$5–8.",
        neighborhood: trek.region,
      },
      {
        name: "Momos & Co.",
        cuisine: "Tibetan / Nepali",
        priceLevel: 1,
        meal: "breakfast",
        whyRecommended: "Steamed momos (dumplings), tsampa porridge, yak butter tea — authentic mountain breakfast.",
        neighborhood: "Namche Bazaar / Lakeside Pokhara",
      },
    ],

    explanation: buildExplanation(trek, input, nepalScores),
    whyThisDestination: `Nepal is home to 8 of the world's 14 eight-thousanders including Everest (8849m), Kangchenjunga, and Lhotse. ${trek.name} was selected as your best match based on your ${input.days}-day window, $${input.budget} budget, and ${input.season} travel dates. ${warnings.filter(w => w.level === "caution" || w.level === "warning").map(w => w.message.substring(0, 80)).join(" ")}`,
  };

  // Add Kathmandu as a second destination if budget/days allow
  if (input.days >= 7 && budget.total.realistic < input.budget * 1.2) {
    const ktmDestination: DestinationResult = {
      destinationSlug: "nepal-kathmandu",
      name: "Kathmandu Valley",
      country: "Nepal",
      continent: "Asia",
      rank: 2,
      daysAllocated: 2,
      imageUrl: "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&h=630&fit=crop",

      scores: {
        ...scores,
        altitudeRisk: 0,
        travelEaseScore: 0.75,
        tripFitScore: 0.82,
      } as DestinationScores,

      estimatedTotal: { min: 80, realistic: 150, premium: 300 },
      budgetBreakdown: [
        { category: "accommodation", label: "Thamel guesthouse (2 nights)", amount: { min: 30, realistic: 60, premium: 150 }, currency: "USD", perDay: false },
        { category: "food", label: "Food & drinks (2 days)", amount: { min: 20, realistic: 40, premium: 80 }, currency: "USD", perDay: true },
        { category: "activities", label: "Heritage sites & sightseeing", amount: { min: 20, realistic: 40, premium: 70 }, currency: "USD", perDay: false },
      ],
      itinerary: [
        {
          dayNumber: 1,
          theme: "Kathmandu Heritage Tour",
          summary: "Swayambhunath, Boudhanath, Pashupatinath — 7 UNESCO World Heritage sites in the valley.",
          items: [
            { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Swayambhunath (Monkey Temple)", description: "Hilltop stupa with 365 steps and panoramic valley views.", location: "Swayambhunath", estimatedCost: 4, duration: 120 },
            { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Boudhanath Stupa", description: "One of the largest Buddhist stupas in Asia — prayer wheel circumambulation.", location: "Boudhanath", estimatedCost: 3, duration: 120 },
            { orderIndex: 2, timeSlot: "Evening", type: "meal", title: "Thamel rooftop dinner", description: "Dal bhat or international cuisine at one of Thamel's rooftop restaurants.", location: "Thamel", estimatedCost: 10, duration: 90 },
          ],
        },
        {
          dayNumber: 2,
          theme: "Bhaktapur & Shopping",
          summary: "Medieval city Bhaktapur, pottery square, and souvenir shopping.",
          items: [
            { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Bhaktapur Durbar Square", description: "Best-preserved medieval city in Nepal — pottery square, 55-window palace.", location: "Bhaktapur", estimatedCost: 15, duration: 240, tip: "Entry fee includes all sites within the walled city." },
            { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Thamel shopping", description: "Thangka paintings, pashmina scarves, prayer flags, singing bowls — authentic souvenirs.", location: "Thamel", estimatedCost: 30, duration: 120 },
          ],
        },
      ],
      accommodations: [
        { name: "Hotel Thamel", type: "hotel", pricePerNight: 35, rating: 4.1, neighborhood: "Thamel", whyRecommended: "Central location, rooftop views, excellent breakfast included." },
      ],
      restaurants: [
        { name: "Bhojanalay", cuisine: "Traditional Nepali", priceLevel: 1, meal: "dinner", whyRecommended: "Authentic thali on the floor, cushion seating, live folk music.", neighborhood: "Thamel" },
      ],
      explanation: "Kathmandu is the gateway to all Nepal adventures — 7 UNESCO World Heritage sites within the valley, vibrant Thamel bazaar, and the perfect acclimatization base before high-altitude treks.",
      whyThisDestination: "Every Nepal trip starts and ends in Kathmandu. 2 days here lets you experience the ancient temples, get permits, recover, and shop for souvenirs before flying home.",
    };
    return [primaryDestination, ktmDestination];
  }

  return [primaryDestination];
}

function buildExplanation(
  trek: ReturnType<typeof recommendTrek>,
  input: TripInputData,
  scores: ReturnType<typeof scoreNepalTrip>
): string {
  const seasonWarning = !trek.bestSeasons.includes(input.season)
    ? ` Note: ${input.season} is off-season for this trek — expect different conditions.`
    : "";
  return `${trek.name} is the ideal match for your ${input.days}-day Nepal trip. Max altitude ${trek.maxAltitudeM.toLocaleString()}m. Difficulty: ${trek.difficulty}. Budget fit: ${Math.round(scores.budgetFit * 100)}%. ${trek.description}${seasonWarning}`;
}

function getNepalImage(trekId: string): string {
  const images: Record<string, string> = {
    ebc: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&h=630&fit=crop",
    "annapurna-circuit": "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1200&h=630&fit=crop",
    langtang: "https://images.unsplash.com/photo-1526392060635-9d6019884377?w=1200&h=630&fit=crop",
    "upper-mustang": "https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=1200&h=630&fit=crop",
    "pokhara-chitwan": "https://images.unsplash.com/photo-1539020140153-e479b8c22e70?w=1200&h=630&fit=crop",
  };
  return images[trekId] ?? "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&h=630&fit=crop";
}
