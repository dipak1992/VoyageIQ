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
      itinerary: Array.from({ length: daysAllocated }, (_, d) => {
        const hasKids = (input.kids ?? 0) > 0;
        const isFirst = d === 0;
        const isLast = d === daysAllocated - 1;
        const themes = hasKids
          ? ["Arrival & Family Fun", "Family Adventure Day", "Culture & Discovery", "Nature & Relaxation", "Farewell Day"]
          : ["Arrival & Neighborhood Discovery", "Deep Cultural Immersion", "Local Flavors & Hidden Gems", "Adventure & Exploration", "Hidden Gems & Departure"];
        return {
          dayNumber: d + 1,
          theme: isFirst ? themes[0] : isLast ? themes[themes.length - 1] : themes[(d % (themes.length - 2)) + 1],
          summary: `Day ${d + 1} exploring ${dest.name} — est. $95 per person`,
          items: [
            {
              orderIndex: 0,
              timeSlot: isFirst ? "11:00-12:30" : "09:00-10:00",
              type: "meal" as const,
              title: isFirst ? "Arrival & first meal" : (hasKids ? "Family breakfast" : "Breakfast at a local café"),
              description: isFirst
                ? `Arrive in ${dest.name} and grab your first local meal.`
                : `Start the day with a hearty breakfast.${hasKids ? " Kid-friendly options available." : ""}`,
              location: `${dest.name} Center`,
              estimatedCost: 15,
              duration: isFirst ? 90 : 60,
            },
            {
              orderIndex: 1,
              timeSlot: isFirst ? "13:00-15:00" : "10:30-12:30",
              type: "activity" as const,
              title: hasKids ? `Family-friendly tour of ${dest.name}` : `Morning exploration in ${dest.name}`,
              description: `${hasKids ? "Kid-friendly" : "Guided"} walking tour of the historic center.`,
              location: `${dest.name} Historic Center`,
              estimatedCost: 20,
              duration: 120,
              tip: hasKids ? "Bring snacks and water for the kids" : "Wear comfortable walking shoes",
            },
            {
              orderIndex: 2,
              timeSlot: "12:30-13:45",
              type: "meal" as const,
              title: hasKids ? "Family lunch at local favorite" : "Lunch at local favorite",
              description: `Authentic local cuisine.${hasKids ? " Kids' menu available." : ""}`,
              location: `${dest.name} Food District`,
              estimatedCost: 25,
              duration: 75,
            },
            {
              orderIndex: 3,
              timeSlot: "14:30-17:00",
              type: "activity" as const,
              title: hasKids ? `Afternoon family activity` : `Afternoon cultural experience`,
              description: hasKids
                ? `Visit a family-friendly attraction. ${(input.kidAges ?? []).some(a => a < 6) ? "Stroller-friendly." : "Fun for all ages."}`
                : `Visit a major cultural site or museum.`,
              location: `${dest.name} Cultural Quarter`,
              estimatedCost: 25,
              duration: 150,
            },
            {
              orderIndex: 4,
              timeSlot: hasKids ? "18:00-19:30" : "19:00-21:00",
              type: "meal" as const,
              title: hasKids ? "Early family dinner" : "Dinner at recommended restaurant",
              description: `${hasKids ? "Relaxed family dinner — early seating works best with kids." : "End the day with a memorable dinner."}`,
              location: `${dest.name} Dining District`,
              estimatedCost: 35,
              duration: hasKids ? 75 : 120,
              tip: hasKids ? "Book early — 6 PM works best with kids" : "Make reservations in advance during peak season",
            },
          ],
        };
      }),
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
