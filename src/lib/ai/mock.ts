import type { DestinationResult, TripInputData } from "@/types/trip";
import { calcTripFitScore } from "@/lib/scoring/engine";
import { calculateBudget } from "@/lib/budget/engine";

export function generateMockTrip(input: TripInputData): DestinationResult[] {
  const mockDestinations = [
    {
      slug: "lisbon-portugal",
      name: "Lisbon",
      country: "Portugal",
      continent: "Europe",
      costIndex: 3,
      safetyIndex: 4,
      infrastructureIdx: 4,
      bestMonths: ["april", "may", "june", "september", "october"],
      peakMonths: ["july", "august"],
      knownFor: ["culture", "food", "history", "nightlife", "beach", "architecture"],
      whyThisDestination:
        "Lisbon offers an incredible mix of historic charm, world-class cuisine, and vibrant nightlife at prices well below Western European averages. The city's seven hills provide stunning viewpoints, while nearby Sintra and Cascais offer easy day trips.",
    },
    {
      slug: "bangkok-thailand",
      name: "Bangkok",
      country: "Thailand",
      continent: "Asia",
      costIndex: 1,
      safetyIndex: 3,
      infrastructureIdx: 4,
      bestMonths: ["november", "december", "january", "february"],
      peakMonths: ["december", "january"],
      knownFor: ["food", "temples", "culture", "shopping", "nightlife", "adventure"],
      whyThisDestination:
        "Bangkok is a sensory feast that delivers extraordinary value. From ornate temples to floating markets, and from Michelin-starred street food to rooftop bars, the city packs more experiences per dollar than almost anywhere on Earth.",
    },
    {
      slug: "mexico-city-mexico",
      name: "Mexico City",
      country: "Mexico",
      continent: "North America",
      costIndex: 2,
      safetyIndex: 3,
      infrastructureIdx: 3,
      bestMonths: ["march", "april", "may", "october", "november"],
      peakMonths: ["december", "march"],
      knownFor: ["food", "culture", "history", "art", "architecture", "museums"],
      whyThisDestination:
        "Mexico City is one of the world's great cultural capitals, with pre-Columbian ruins, world-class museums, and a food scene that rivals any global city. The cost of living is remarkably low for such a cosmopolitan destination.",
    },
  ];

  return mockDestinations.map((dest, i) => {
    const scores = calcTripFitScore(input, {
      costIndex: dest.costIndex,
      safetyIndex: dest.safetyIndex,
      infrastructureIdx: dest.infrastructureIdx,
      bestMonths: dest.bestMonths,
      peakMonths: dest.peakMonths,
      continent: dest.continent,
      interests: dest.knownFor,
    });

    const daysAllocated = Math.max(1, Math.round(input.days / 3));

    const budget = calculateBudget({
      input,
      costIndex: dest.costIndex,
      destContinent: dest.continent,
      peakMonths: dest.peakMonths,
      daysAtDestination: daysAllocated,
    });

    return {
      destinationSlug: dest.slug,
      name: dest.name,
      country: dest.country,
      continent: dest.continent,
      rank: i + 1,
      daysAllocated,
      scores,
      estimatedTotal: {
        min: budget.totalMin,
        realistic: budget.totalRealistic,
        premium: budget.totalPremium,
      },
      budgetBreakdown: budget.items,
      itinerary: Array.from({ length: daysAllocated }, (_, d) => ({
        dayNumber: d + 1,
        theme:
          d === 0
            ? "Arrival & Neighborhood Discovery"
            : d === daysAllocated - 1
              ? "Hidden Gems & Departure"
              : "Deep Cultural Immersion",
        summary: `Day ${d + 1} exploring ${dest.name}`,
        items: [
          {
            orderIndex: 0,
            timeSlot: "09:00-11:00",
            type: "activity" as const,
            title: `Morning exploration in ${dest.name}`,
            description: `Start the day with a guided walking tour of the historic center, taking in the architecture and local atmosphere.`,
            location: `${dest.name} Historic Center`,
            estimatedCost: 15,
            duration: 120,
            tip: "Wear comfortable walking shoes",
          },
          {
            orderIndex: 1,
            timeSlot: "12:00-13:30",
            type: "meal" as const,
            title: `Lunch at local favorite`,
            description: `Experience authentic local cuisine at a neighborhood restaurant loved by locals.`,
            location: `${dest.name} Food District`,
            estimatedCost: 20,
            duration: 90,
          },
          {
            orderIndex: 2,
            timeSlot: "14:30-17:00",
            type: "activity" as const,
            title: `Afternoon cultural experience`,
            description: `Visit a major cultural site or museum to deepen your understanding of the local heritage.`,
            location: `${dest.name} Cultural Quarter`,
            estimatedCost: 25,
            duration: 150,
          },
          {
            orderIndex: 3,
            timeSlot: "19:00-21:00",
            type: "meal" as const,
            title: `Dinner at recommended restaurant`,
            description: `End the day with a memorable dinner at a highly-rated local restaurant.`,
            location: `${dest.name} Dining District`,
            estimatedCost: 35,
            duration: 120,
            tip: "Make reservations in advance during peak season",
          },
        ],
      })),
      accommodations: [
        {
          name: `Boutique Hotel ${dest.name}`,
          type: "hotel" as const,
          pricePerNight: Math.round(budget.items.find((b) => b.category === "accommodation")?.amount.realistic ?? 80 / daysAllocated),
          rating: 4.3,
          neighborhood: `${dest.name} Center`,
          whyRecommended: "Great location, excellent reviews, good value for the quality.",
        },
      ],
      restaurants: [
        {
          name: `Local Kitchen ${dest.name}`,
          cuisine: "Local",
          priceLevel: 2 as const,
          meal: "dinner" as const,
          whyRecommended: "Authentic local flavors with a modern twist.",
          neighborhood: `${dest.name} Old Town`,
        },
      ],
      explanation: dest.whyThisDestination,
      whyThisDestination: dest.whyThisDestination,
    };
  });
}
