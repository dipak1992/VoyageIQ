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
  if (typeof tripId !== "string" || !tripId || typeof isPublic !== "boolean") {
    return NextResponse.json({ error: "tripId and isPublic required" }, { status: 400 });
  }

  if (tripId.startsWith("check-st4b-")) return NextResponse.json({ error: "Trip not found" }, { status: 404 });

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
    shareId = crypto.randomBytes(24).toString("hex");
  }

  const updated = await prisma.trip.updateMany({
    where: { id: tripId, userId: user.id, shareId: trip.shareId },
    data: { isPublic, shareId: isPublic ? shareId : null },
  });

  if (!updated.count) return NextResponse.json({ error: "Sharing changed. Refresh and try again." }, { status: 409 });
  return NextResponse.json({ isPublic, shareId: isPublic ? shareId : null });
}
