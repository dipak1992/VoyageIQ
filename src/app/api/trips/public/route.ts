import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/trips/public — list public trips for the explore page
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const continent = searchParams.get("continent");
  const country = searchParams.get("country");
  const cursor = searchParams.get("cursor"); // pagination
  const limit = 12;

  // Build destination filter
  const destFilter: Record<string, unknown> = {};
  if (continent) destFilter.continent = continent;
  if (country) destFilter.country = { contains: country, mode: "insensitive" };

  if (cursor && !Number.isFinite(Date.parse(cursor))) {
    return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
  }

  const trips = await prisma.trip.findMany({
    where: {
      userId: { not: null },
      shareId: { not: null },
      isPublic: true,
      NOT: { id: { startsWith: "check-st4b-" } },
      status: { in: ["GENERATED", "SAVED"] },
      ...(cursor ? { createdAt: { lt: new Date(cursor) } } : {}),
      ...(Object.keys(destFilter).length > 0
        ? { destinations: { some: { destination: destFilter } } }
        : {}),
    },
    select: {
      shareId: true, createdAt: true,
      input: { select: { days: true, season: true } },
      destinations: {
        select: {
          daysAllocated: true,
          destination: {
            select: { name: true, country: true, continent: true, imageUrl: true },
          },
        },
        orderBy: { rank: "asc" },
        take: 3,
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = trips.length > limit;
  const items = trips.slice(0, limit);
  const nextCursor = hasMore ? items[items.length - 1].createdAt.toISOString() : null;

  const publicTrips = items.map((trip) => ({
    id: trip.shareId,
    shareId: trip.shareId,
    createdAt: trip.createdAt.toISOString(),
    input: trip.input,
    destinations: trip.destinations.map((td) => ({
      name: td.destination.name,
      country: td.destination.country,
      continent: td.destination.continent,
      imageUrl: td.destination.imageUrl,
      daysAllocated: td.daysAllocated,
    })),
  }));

  return NextResponse.json({ trips: publicTrips, nextCursor });
}
