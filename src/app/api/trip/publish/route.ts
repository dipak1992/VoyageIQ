import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";

// POST /api/trip/publish — toggle public visibility of a trip
export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tripId, isPublic } = await req.json();
  if (!tripId || typeof isPublic !== "boolean") {
    return NextResponse.json({ error: "tripId and isPublic required" }, { status: 400 });
  }

  // Verify ownership
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    select: { id: true, userId: true, shareId: true },
  });

  if (!trip || trip.userId !== user.id) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  // If publishing, ensure trip has a shareId
  let shareId = trip.shareId;
  if (isPublic && !shareId) {
    shareId = crypto.randomBytes(8).toString("hex");
  }

  await prisma.trip.update({
    where: { id: tripId },
    data: { isPublic, shareId },
  });

  return NextResponse.json({ isPublic, shareId });
}
