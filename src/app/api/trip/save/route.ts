import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { track, EVENTS } from "@/lib/analytics";

// POST /api/trip/save — save or unsave a single destination
export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { tripId, destinationSlug } = body;

  if (!tripId || typeof tripId !== "string") {
    return NextResponse.json({ error: "tripId is required" }, { status: 400 });
  }

  // Trip might still be saving in background — retry up to 3 times
  let trip = await prisma.trip.findUnique({ where: { id: tripId } });
  if (!trip) {
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      trip = await prisma.trip.findUnique({ where: { id: tripId } });
      if (trip) break;
    }
  }

  if (!trip) {
    return NextResponse.json(
      { error: "Trip is still being saved. Please try again in a moment." },
      { status: 404 }
    );
  }

  const slug = destinationSlug || null;

  // Check if already saved
  const existing = await prisma.savedTrip.findFirst({
    where: { userId: user.id, tripId, destinationSlug: slug },
  });

  if (existing) {
    await prisma.savedTrip.delete({ where: { id: existing.id } });
    return NextResponse.json({ saved: false });
  }

  await prisma.savedTrip.create({
    data: { userId: user.id, tripId, destinationSlug: slug },
  });

  track(EVENTS.TRIP_SAVED, user.id, { tripId, destinationSlug: slug });
  return NextResponse.json({ saved: true });
}

// GET /api/trip/save?tripId=xxx&destinationSlug=yyy
export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ saved: false });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ saved: false });

  const tripId = req.nextUrl.searchParams.get("tripId");
  const destinationSlug = req.nextUrl.searchParams.get("destinationSlug");
  if (!tripId) return NextResponse.json({ saved: false });

  const existing = await prisma.savedTrip.findFirst({
    where: { userId: user.id, tripId, destinationSlug: destinationSlug || null },
  });

  return NextResponse.json({ saved: !!existing });
}
