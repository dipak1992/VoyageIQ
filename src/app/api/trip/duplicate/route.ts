import { cloneTrip } from "@/lib/clone-trip";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tripId } = await req.json();
  if (typeof tripId !== "string" || !tripId) return NextResponse.json({ error: "tripId required" }, { status: 400 });

  const newTrip = await prisma.$transaction(tx => cloneTrip(tx, tripId, user.id));
  if (!newTrip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  return NextResponse.json({ tripId: newTrip.id, message: "Trip duplicated and saved" });
}
