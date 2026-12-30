import type { Decision } from "@/lib/decision/engine";
import type { Tx } from "./commerce/core";
import type { TripResponse, DestinationResult } from "@/types/trip";
import { hasNepalEvidence, nepalClarification } from "./nepal/identity";
import { NepalSelectionError } from "./nepal/safety";

// Save trip to DB — awaited to ensure trip exists before response
export async function saveTripToDb(
  tripId: string,
  userId: string,
  input: TripResponse["input"],
  destinations: DestinationResult[],
  decision: Decision,
  prisma: Tx, seriesId:string, parentId?:string, version = 1
) {
  const stored = await prisma.trip
    .create({
      select: {
        destinations: { select: {
          destinationSlug: true,
          destination: { select: { name: true, country: true } },
          itineraryDays: { select: {
            id: true, dayNumber: true, items: { select: { id: true, orderIndex: true } },
          } },
        } },
      },
      data: {
        id: tripId,
        userId,
        status: "GENERATED",
        version,seriesId,parentId,
        decisionSnapshot: JSON.parse(JSON.stringify({ input, decision })),
        input: {
          create: {
            budget: Math.round(input.budget),
            currency: input.currency,
            days: input.days,
            travelerType: input.travelerType,
            travelers: input.travelers,
            interests: input.interests,
            travelPace: input.travelPace,
            season: input.season,
            departureCity: input.departureCity,
            departureCountry: input.departureCountry ?? null,
            destinationCountry: input.destinationCountry ?? null,
            flexibility: input.flexibility,
            dietaryNeeds: input.dietaryNeeds,
            accessibility: input.accessibility,
          },
        },
        destinations: {
          create: destinations.map((dest) => ({
            rank: dest.rank,
            daysAllocated: dest.daysAllocated,
            tripFitScore: dest.scores.tripFitScore,
            budgetFitScore: dest.scores.budgetFitScore,
            travelEaseScore: dest.scores.travelEaseScore,
            interestMatchScore: dest.scores.interestMatchScore,
            groupCompatScore: dest.scores.groupCompatScore,
            confidenceScore: dest.scores.confidenceScore,
            estimatedTotalMin: dest.estimatedTotal.min,
            estimatedTotalReal: dest.estimatedTotal.realistic,
            estimatedTotalPrem: dest.estimatedTotal.premium,
            explanation: dest.explanation,
            whyThisDestination: dest.whyThisDestination,
            destination: {
              connectOrCreate: {
                where: { slug: dest.destinationSlug },
                create: {
                  slug: dest.destinationSlug,
                  name: dest.name,
                  country: dest.country,
                  continent: dest.continent,
                  imageUrl: dest.imageUrl ?? null,
                },
              },
            },
            itineraryDays: {
              create: dest.itinerary.map((day) => ({
                dayNumber: day.dayNumber,
                date: day.date ?? null,
                theme: day.theme,
                summary: day.summary,
                items: {
                  create: day.items.map((item) => ({
                    orderIndex: item.orderIndex,
                    timeSlot: item.timeSlot,
                    type: item.type,
                    title: item.title,
                    description: item.description,
                    location: item.location ?? null,
                    estimatedCost: item.estimatedCost,
                    duration: item.duration,
                    bookingUrl: item.bookingUrl ?? null,
                    tip: item.tip ?? null,
                  })),
                },
              })),
            },
            budgetItems: {
              create: dest.budgetBreakdown.map((bi) => ({
                category: bi.category,
                label: bi.label,
                amountMin: bi.amount.min,
                amountRealistic: bi.amount.realistic,
                amountPremium: bi.amount.premium,
                currency: bi.currency,
                perDay: bi.perDay,
                notes: bi.notes ?? null,
              })),
            },
            accommodations: {
              create: dest.accommodations.map((acc) => ({
                name: acc.name,
                type: acc.type,
                pricePerNight: acc.pricePerNight,

                neighborhood: acc.neighborhood ?? null,
                whyRecommended: acc.whyRecommended,
                bookingUrl: acc.bookingUrl ?? null,
              })),
            },
            restaurants: {
              create: dest.restaurants.map((r) => ({
                name: r.name,
                cuisine: r.cuisine,
                priceLevel: r.priceLevel,
                meal: r.meal,
                whyRecommended: r.whyRecommended,
                neighborhood: r.neighborhood ?? null,
              })),
            },
          })),
        },
      },
    });
  // Return server IDs for editing immediately after generation.
  for (const saved of stored.destinations) {
    const dest = destinations.find(d => d.destinationSlug === saved.destinationSlug);
    // connectOrCreate can resolve a provider slug to an older global record.
    // Abort the transaction before a conflicting identity consumes a benefit.
    if (!dest || (dest.nepalWarnings
      ? saved.destination.name !== dest.name || saved.destination.country !== dest.country
      : hasNepalEvidence(saved.destination.name, saved.destination.country))) {
      throw new NepalSelectionError(nepalClarification);
    }
    for (const row of saved.itineraryDays) {
      const day = dest?.itinerary.find(d => d.dayNumber === row.dayNumber);
      if (!day) continue;
      day.id = row.id;
      for (const item of day.items) item.id = row.items.find(i => i.orderIndex === item.orderIndex)?.id;
    }
  }
}
