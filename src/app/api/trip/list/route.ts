import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limitParam = req.nextUrl.searchParams.get("limit");
  const take = limitParam ? Math.min(Math.max(Number(limitParam) || 0, 1), 50) : undefined;

  const savedTrips = await prisma.savedTrip.findMany({
    where: { userId: user.id },
    ...(take ? { take } : {}),
    select: {
      id: true,
      destinationSlug: true,
      createdAt: true,
      trip: {
        select: {
          id: true,
          shareId: true,
          input: {
            select: {
              budget: true,
              currency: true,
              days: true,
              travelerType: true,
              season: true,
              departureCity: true,
            },
          },
          destinations: {
            select: {
              destinationSlug: true,
              rank: true,
              daysAllocated: true,
              estimatedTotalReal: true,
              destination: {
                select: {
                  name: true,
                  country: true,
                  continent: true,
                  imageUrl: true,
                },
              },
            },
            orderBy: { rank: "asc" },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const result = savedTrips
    .map((saved) => {
      const trip = saved.trip;
      const input = trip.input;
      const slug = saved.destinationSlug;

      // If saved with a specific destination, return just that one
      if (slug) {
        const td = trip.destinations.find((d) => d.destinationSlug === slug);
        if (!td) return null;
        return {
          id: trip.id,
          savedId: saved.id,
          destinationSlug: slug,
          shareId: trip.shareId,
          savedAt: saved.createdAt.toISOString(),
          name: td.destination.name,
          country: td.destination.country,
          continent: td.destination.continent,
          imageUrl: td.destination.imageUrl,
          daysAllocated: td.daysAllocated,
          estimatedTotal: td.estimatedTotalReal,
          rank: td.rank,
          input: input
            ? {
                budget: input.budget,
                currency: input.currency,
                days: input.days,
                travelerType: input.travelerType,
                season: input.season,
                departureCity: input.departureCity,
              }
            : null,
        };
      }

      // Legacy: saved without destination slug — show first destination
      const td = trip.destinations[0];
      if (!td) return null;
      return {
        id: trip.id,
        savedId: saved.id,
        destinationSlug: td.destinationSlug,
        shareId: trip.shareId,
        savedAt: saved.createdAt.toISOString(),
        name: td.destination.name,
        country: td.destination.country,
        continent: td.destination.continent,
        imageUrl: td.destination.imageUrl,
        daysAllocated: td.daysAllocated,
        estimatedTotal: td.estimatedTotalReal,
        rank: td.rank,
        input: input
          ? {
              budget: input.budget,
              currency: input.currency,
              days: input.days,
              travelerType: input.travelerType,
              season: input.season,
              departureCity: input.departureCity,
            }
          : null,
      };
    })
    .filter(Boolean);

  return NextResponse.json(result);
}
