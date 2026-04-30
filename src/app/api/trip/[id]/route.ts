import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { TripResponse, DestinationResult } from "@/types/trip";
import { enrichDestinationWithConfidence } from "@/lib/trip-confidence";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      input: true,
      destinations: {
        include: {
          destination: true,
          itineraryDays: {
            include: { items: { orderBy: { orderIndex: "asc" } } },
            orderBy: { dayNumber: "asc" },
          },
          budgetItems: true,
          accommodations: true,
          restaurants: true,
        },
        orderBy: { rank: "asc" },
      },
    },
  });

  if (!trip || !trip.input) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  // Map DB records back to the TripResponse shape the frontend expects
  const input = trip.input;
  const tripInput: TripResponse["input"] = {
    budget: input.budget,
    currency: input.currency,
    days: input.days,
    travelerType: input.travelerType as TripResponse["input"]["travelerType"],
    travelers: input.travelers,
    interests: input.interests,
    travelPace: input.travelPace as TripResponse["input"]["travelPace"],
    season: input.season as TripResponse["input"]["season"],
    departureCity: input.departureCity,
    departureCountry: input.departureCountry ?? undefined,
    destinationCountry: input.destinationCountry ?? undefined,
    flexibility: input.flexibility as TripResponse["input"]["flexibility"],
    dietaryNeeds: input.dietaryNeeds,
    accessibility: input.accessibility,
  };

  const destinations: DestinationResult[] = trip.destinations.map((td) => {
    const destination: DestinationResult = {
      destinationSlug: td.destinationSlug,
      name: td.destination.name,
      country: td.destination.country,
      continent: td.destination.continent,
      rank: td.rank,
      daysAllocated: td.daysAllocated,
      imageUrl: td.destination.imageUrl ?? undefined,
      scores: {
        tripFitScore: td.tripFitScore,
        budgetFitScore: td.budgetFitScore,
        travelEaseScore: td.travelEaseScore,
        interestMatchScore: td.interestMatchScore,
        groupCompatScore: td.groupCompatScore,
        confidenceScore: td.confidenceScore,
      },
      estimatedTotal: {
        min: td.estimatedTotalMin,
        realistic: td.estimatedTotalReal,
        premium: td.estimatedTotalPrem,
      },
      budgetBreakdown: td.budgetItems.map((bi) => ({
        category: bi.category as DestinationResult["budgetBreakdown"][number]["category"],
        label: bi.label,
        amount: {
          min: bi.amountMin,
          realistic: bi.amountRealistic,
          premium: bi.amountPremium,
        },
        currency: bi.currency,
        perDay: bi.perDay,
        notes: bi.notes ?? undefined,
      })),
      itinerary: td.itineraryDays.map((day) => ({
        id: day.id,
        dayNumber: day.dayNumber,
        date: day.date ?? undefined,
        theme: day.theme,
        summary: day.summary,
        items: day.items.map((item) => ({
          id: item.id,
          orderIndex: item.orderIndex,
          timeSlot: item.timeSlot,
          type: item.type as "activity" | "meal" | "transport" | "rest",
          title: item.title,
          description: item.description,
          location: item.location ?? undefined,
          estimatedCost: item.estimatedCost,
          duration: item.duration,
          bookingUrl: item.bookingUrl ?? undefined,
          tip: item.tip ?? undefined,
        })),
      })),
      accommodations: td.accommodations.map((acc) => ({
        name: acc.name,
        type: acc.type as "hotel" | "hostel" | "airbnb" | "resort",
        pricePerNight: acc.pricePerNight,
        rating: acc.rating ?? undefined,
        neighborhood: acc.neighborhood ?? undefined,
        whyRecommended: acc.whyRecommended,
        bookingUrl: acc.bookingUrl ?? undefined,
      })),
      restaurants: td.restaurants.map((r) => ({
        name: r.name,
        cuisine: r.cuisine,
        priceLevel: r.priceLevel as 1 | 2 | 3 | 4,
        meal: r.meal as "breakfast" | "lunch" | "dinner",
        whyRecommended: r.whyRecommended,
        neighborhood: r.neighborhood ?? undefined,
      })),
      explanation: td.explanation,
      whyThisDestination: td.whyThisDestination,
    } as DestinationResult;

    return enrichDestinationWithConfidence({
      destination,
      input: tripInput,
      source: {
        name: td.destination.name,
        country: td.destination.country,
        continent: td.destination.continent,
        costIndex: td.destination.costIndex,
        safetyIndex: td.destination.safetyIndex,
        infrastructureIdx: td.destination.infrastructureIdx,
        bestMonths: td.destination.bestMonths,
        peakMonths: td.destination.peakMonths,
        knownFor: tripInput.interests,
        daysAllocated: td.daysAllocated,
      },
    });
  });

  const response: TripResponse = {
    id: trip.id,
    version: trip.version,
    status: trip.status === "SAVED" ? "GENERATED" : (trip.status as TripResponse["status"]),
    input: tripInput,
    destinations,
    createdAt: trip.createdAt.toISOString(),
  };

  return NextResponse.json(response);
}
