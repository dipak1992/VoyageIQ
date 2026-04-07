import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await verifyToken(token);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const trips = await prisma.trip.findMany({
    where: { userId: user.id },
    include: {
      input: true,
      destinations: {
        include: { destination: true },
        orderBy: { rank: "asc" },
        take: 3,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const result = trips.map((trip) => ({
    id: trip.id,
    status: trip.status,
    version: trip.version,
    createdAt: trip.createdAt.toISOString(),
    input: trip.input
      ? {
          budget: trip.input.budget,
          currency: trip.input.currency,
          days: trip.input.days,
          travelerType: trip.input.travelerType,
          season: trip.input.season,
          departureCity: trip.input.departureCity,
        }
      : null,
    destinations: trip.destinations.map((td) => ({
      name: td.destination.name,
      country: td.destination.country,
      imageUrl: td.destination.imageUrl,
      rank: td.rank,
    })),
  }));

  return NextResponse.json(result);
}
