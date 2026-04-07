import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tripId } = await req.json();
  if (!tripId) return NextResponse.json({ error: "tripId required" }, { status: 400 });

  // Fetch full trip with all nested data
  const original = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      input: true,
      destinations: {
        include: {
          itineraryDays: { include: { items: true } },
          budgetItems: true,
          accommodations: true,
          restaurants: true,
        },
      },
    },
  });

  if (!original || !original.input) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  // Clone trip for the current user
  const newTrip = await prisma.trip.create({
    data: {
      userId: user.id,
      status: "GENERATED",
      version: 1,
      parentId: original.id,
      input: {
        create: {
          budget: original.input.budget,
          currency: original.input.currency,
          days: original.input.days,
          travelerType: original.input.travelerType,
          travelers: original.input.travelers,
          interests: original.input.interests,
          travelPace: original.input.travelPace,
          season: original.input.season,
          departureCity: original.input.departureCity,
          departureCountry: original.input.departureCountry,
          destinationCountry: original.input.destinationCountry,
          flexibility: original.input.flexibility,
          dietaryNeeds: original.input.dietaryNeeds,
          accessibility: original.input.accessibility,
        },
      },
      destinations: {
        create: original.destinations.map((dest) => ({
          destinationSlug: dest.destinationSlug,
          rank: dest.rank,
          daysAllocated: dest.daysAllocated,
          tripFitScore: dest.tripFitScore,
          budgetFitScore: dest.budgetFitScore,
          travelEaseScore: dest.travelEaseScore,
          interestMatchScore: dest.interestMatchScore,
          groupCompatScore: dest.groupCompatScore,
          confidenceScore: dest.confidenceScore,
          estimatedTotalMin: dest.estimatedTotalMin,
          estimatedTotalReal: dest.estimatedTotalReal,
          estimatedTotalPrem: dest.estimatedTotalPrem,
          explanation: dest.explanation,
          whyThisDestination: dest.whyThisDestination,
          itineraryDays: {
            create: dest.itineraryDays.map((day) => ({
              dayNumber: day.dayNumber,
              date: day.date,
              theme: day.theme,
              summary: day.summary,
              items: {
                create: day.items.map((item) => ({
                  orderIndex: item.orderIndex,
                  timeSlot: item.timeSlot,
                  type: item.type,
                  title: item.title,
                  description: item.description,
                  location: item.location,
                  estimatedCost: item.estimatedCost,
                  duration: item.duration,
                  bookingUrl: item.bookingUrl,
                  tip: item.tip,
                })),
              },
            })),
          },
          budgetItems: {
            create: dest.budgetItems.map((bi) => ({
              category: bi.category,
              label: bi.label,
              amountMin: bi.amountMin,
              amountRealistic: bi.amountRealistic,
              amountPremium: bi.amountPremium,
              currency: bi.currency,
              perDay: bi.perDay,
              notes: bi.notes,
            })),
          },
          accommodations: {
            create: dest.accommodations.map((acc) => ({
              name: acc.name,
              type: acc.type,
              pricePerNight: acc.pricePerNight,
              rating: acc.rating,
              neighborhood: acc.neighborhood,
              whyRecommended: acc.whyRecommended,
              bookingUrl: acc.bookingUrl,
            })),
          },
          restaurants: {
            create: dest.restaurants.map((r) => ({
              name: r.name,
              cuisine: r.cuisine,
              priceLevel: r.priceLevel,
              meal: r.meal,
              whyRecommended: r.whyRecommended,
              neighborhood: r.neighborhood,
            })),
          },
        })),
      },
    },
  });

  // Auto-save to user's saved trips
  await prisma.savedTrip.create({
    data: { userId: user.id, tripId: newTrip.id },
  });

  return NextResponse.json({ tripId: newTrip.id, message: "Trip duplicated and saved" });
}
