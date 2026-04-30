import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import type { DestinationResult, TripResponse } from "@/types/trip";
import { enrichDestinationWithConfidence } from "@/lib/trip-confidence";

// POST /api/trip/share — generate a share link for a trip
export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tripId } = await req.json();
  if (!tripId) return NextResponse.json({ error: "tripId required" }, { status: 400 });

  // Find trip — retry if background save not done
  let trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { id: true, shareId: true } });
  if (!trip) {
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { id: true, shareId: true } });
      if (trip) break;
    }
  }
  if (!trip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });

  // Return existing shareId or generate new one
  let shareId = trip.shareId;
  if (!shareId) {
    shareId = crypto.randomBytes(8).toString("hex");
    await prisma.trip.update({
      where: { id: tripId },
      data: { shareId },
    });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return NextResponse.json({ shareId, shareUrl: `${appUrl}/trip/${shareId}` });
}

// GET /api/trip/share?shareId=xxx — public endpoint to fetch shared trip
export async function GET(req: NextRequest) {
  const shareId = req.nextUrl.searchParams.get("shareId");
  if (!shareId) return NextResponse.json({ error: "shareId required" }, { status: 400 });

  const trip = await prisma.trip.findUnique({
    where: { shareId },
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

  const input: TripResponse["input"] = {
    budget: trip.input.budget,
    currency: trip.input.currency,
    days: trip.input.days,
    travelerType: trip.input.travelerType as TripResponse["input"]["travelerType"],
    travelers: trip.input.travelers,
    interests: trip.input.interests,
    travelPace: trip.input.travelPace as TripResponse["input"]["travelPace"],
    season: trip.input.season as TripResponse["input"]["season"],
    departureCity: trip.input.departureCity,
    destinationCountry: trip.input.destinationCountry ?? undefined,
    flexibility: trip.input.flexibility as TripResponse["input"]["flexibility"],
    dietaryNeeds: trip.input.dietaryNeeds,
    accessibility: trip.input.accessibility,
  };

  // Map to public response (no user data exposed)
  const destinations = trip.destinations.map((td) => {
    const destination = {
      destinationSlug: td.destinationSlug,
      name: td.destination.name,
      country: td.destination.country,
      continent: td.destination.continent,
      rank: td.rank,
      daysAllocated: td.daysAllocated,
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
        amount: { min: bi.amountMin, realistic: bi.amountRealistic, premium: bi.amountPremium },
        currency: bi.currency,
        perDay: bi.perDay,
        notes: bi.notes ?? undefined,
      })),
      itinerary: td.itineraryDays.map((day) => ({
        dayNumber: day.dayNumber,
        theme: day.theme,
        summary: day.summary,
        items: day.items.map((item) => ({
          orderIndex: item.orderIndex,
          timeSlot: item.timeSlot,
          type: item.type as "activity" | "meal" | "transport" | "rest",
          title: item.title,
          description: item.description,
          location: item.location ?? undefined,
          estimatedCost: item.estimatedCost,
          duration: item.duration,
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
      input,
      source: {
        name: td.destination.name,
        country: td.destination.country,
        continent: td.destination.continent,
        costIndex: td.destination.costIndex,
        safetyIndex: td.destination.safetyIndex,
        infrastructureIdx: td.destination.infrastructureIdx,
        bestMonths: td.destination.bestMonths,
        peakMonths: td.destination.peakMonths,
        knownFor: input.interests,
        daysAllocated: td.daysAllocated,
      },
    });
  });

  return NextResponse.json({
    id: trip.id,
    shareId: trip.shareId,
    version: trip.version,
    status: "GENERATED",
    input,
    destinations,
    createdAt: trip.createdAt.toISOString(),
  });
}
