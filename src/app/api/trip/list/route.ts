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

  // Fetch only saved trips for this user
  const savedTrips = await prisma.savedTrip.findMany({
    where: { userId: user.id },
    include: {
      trip: {
        include: {
          input: true,
          destinations: {
            include: { destination: true },
            orderBy: { rank: "asc" },
            take: 3,
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const result = savedTrips.map((saved) => ({
    id: saved.trip.id,
    savedId: saved.id,
    status: saved.trip.status,
    version: saved.trip.version,
    createdAt: saved.trip.createdAt.toISOString(),
    savedAt: saved.createdAt.toISOString(),
    title: saved.title,
    notes: saved.notes,
    input: saved.trip.input
      ? {
          budget: saved.trip.input.budget,
          currency: saved.trip.input.currency,
          days: saved.trip.input.days,
          travelerType: saved.trip.input.travelerType,
          season: saved.trip.input.season,
          departureCity: saved.trip.input.departureCity,
          destinationCountry: saved.trip.input.destinationCountry,
        }
      : null,
    destinations: saved.trip.destinations.map((td) => ({
      name: td.destination.name,
      country: td.destination.country,
      imageUrl: td.destination.imageUrl,
      rank: td.rank,
    })),
  }));

  return NextResponse.json(result);
}
