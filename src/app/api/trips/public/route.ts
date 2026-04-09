import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/trips/public — list public trips for the explore page
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const continent = searchParams.get("continent");
  const country = searchParams.get("country");
  const budget = searchParams.get("budget"); // low | mid | high
  const style = searchParams.get("style"); // solo | couple | family | friends
  const cursor = searchParams.get("cursor"); // pagination
  const limit = 12;

  // Build destination filter
  const destFilter: Record<string, unknown> = {};
  if (continent) destFilter.continent = continent;
  if (country) destFilter.country = { contains: country, mode: "insensitive" };

  // Build input filter
  const inputFilter: Record<string, unknown> = {};
  if (style) inputFilter.travelerType = style;
  if (budget === "low") inputFilter.budget = { lte: 1000 };
  else if (budget === "mid") inputFilter.budget = { gt: 1000, lte: 3000 };
  else if (budget === "high") inputFilter.budget = { gt: 3000 };

  const trips = await prisma.trip.findMany({
    where: {
      isPublic: true,
      status: "GENERATED",
      ...(cursor ? { createdAt: { lt: new Date(cursor) } } : {}),
      ...(Object.keys(inputFilter).length > 0 ? { input: inputFilter } : {}),
      ...(Object.keys(destFilter).length > 0
        ? { destinations: { some: { destination: destFilter } } }
        : {}),
    },
    include: {
      input: {
        select: {
          budget: true,
          currency: true,
          days: true,
          travelerType: true,
          interests: true,
          season: true,
          departureCity: true,
          destinationCountry: true,
        },
      },
      destinations: {
        include: {
          destination: {
            select: { name: true, country: true, continent: true, imageUrl: true },
          },
        },
        orderBy: { rank: "asc" },
        take: 3,
      },
      user: {
        select: { name: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = trips.length > limit;
  const items = trips.slice(0, limit);
  const nextCursor = hasMore ? items[items.length - 1].createdAt.toISOString() : null;

  const publicTrips = items.map((trip) => ({
    id: trip.id,
    shareId: trip.shareId,
    createdAt: trip.createdAt.toISOString(),
    creatorName: trip.user?.name?.split(" ")[0] || "Traveler",
    input: trip.input
      ? {
          budget: trip.input.budget,
          currency: trip.input.currency,
          days: trip.input.days,
          travelerType: trip.input.travelerType,
          interests: trip.input.interests,
          season: trip.input.season,
          departureCity: trip.input.departureCity,
        }
      : null,
    destinations: trip.destinations.map((td) => ({
      name: td.destination.name,
      country: td.destination.country,
      continent: td.destination.continent,
      imageUrl: td.destination.imageUrl,
      daysAllocated: td.daysAllocated,
      estimatedTotal: td.estimatedTotalReal,
    })),
  }));

  return NextResponse.json({ trips: publicTrips, nextCursor });
}
