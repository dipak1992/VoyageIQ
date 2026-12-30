import { withAccount } from "@/lib/commerce/core";
import { canAccess } from "@/lib/trip-access";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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

  if (!await canAccess(user.id, tripId, "read", destinationSlug)) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  const slug = destinationSlug || null;

  if (body.keep === true && !slug) {
    const saved = await withAccount(user.id, async tx => {
      if (!await tx.trip.findFirst({ where: { id:tripId,userId:user.id },select:{id:true} })) return false;
      const where = {userId:user.id,tripId,destinationSlug:null};
      if (!await tx.savedTrip.findFirst({where})) await tx.savedTrip.create({data:where});
      return true;
    });
    return NextResponse.json({saved}, {status:saved ? 200 : 404});
  }
  if (typeof body.removeId === "string" && body.removeId) {
    await prisma.savedTrip.deleteMany({where:{id:body.removeId,userId:user.id,tripId,destinationSlug:slug}});
    return NextResponse.json({saved:false});
  }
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
  if (!await canAccess(user.id, tripId, "read", destinationSlug)) return NextResponse.json({ saved: false });

  const existing = await prisma.savedTrip.findFirst({
    where: { userId: user.id, tripId: tripId!, destinationSlug: destinationSlug || null },
  });

  return NextResponse.json({ saved: !!existing });
}
