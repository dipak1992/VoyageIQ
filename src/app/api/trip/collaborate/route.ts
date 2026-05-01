import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasActivePremiumAccess } from "@/lib/entitlements";

// POST — Invite a collaborator by email
export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tripId, email, role = "editor" } = await req.json();
  if (!tripId || !email) {
    return NextResponse.json({ error: "tripId and email required" }, { status: 400 });
  }

  // Verify trip belongs to user or user is a collaborator
  const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { userId: true } });
  if (!trip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });

  const isOwner = trip.userId === user.id;
  const isCollaborator = await prisma.tripCollaborator.findUnique({
    where: { tripId_userId: { tripId, userId: user.id } },
  });

  if (!isOwner && !isCollaborator) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { plan: true, isPremium: true, planExpiresAt: true },
  });
  if (!dbUser || !hasActivePremiumAccess(dbUser)) {
    return NextResponse.json(
      { error: "Collaboration is a Pro feature. Upgrade to invite travel partners.", upgradeRequired: true },
      { status: 403 }
    );
  }

  // Find invited user
  const invitedUser = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (!invitedUser) {
    return NextResponse.json({ error: "User not found. They need a SnapTrip account first." }, { status: 404 });
  }

  if (invitedUser.id === user.id) {
    return NextResponse.json({ error: "Can't invite yourself" }, { status: 400 });
  }

  // Create collaboration
  const collab = await prisma.tripCollaborator.upsert({
    where: { tripId_userId: { tripId, userId: invitedUser.id } },
    update: { role },
    create: { tripId, userId: invitedUser.id, role, invitedBy: user.id },
  });

  // Auto-save trip for the collaborator
  const existing = await prisma.savedTrip.findFirst({
    where: { userId: invitedUser.id, tripId, destinationSlug: null },
  });
  if (!existing) {
    await prisma.savedTrip.create({
      data: { userId: invitedUser.id, tripId, title: "Shared with me" },
    });
  }

  return NextResponse.json({
    collaborator: { id: collab.id, email: invitedUser.email, name: invitedUser.name, role },
  });
}

// GET — List collaborators for a trip
export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tripId = req.nextUrl.searchParams.get("tripId");
  if (!tripId) return NextResponse.json({ error: "tripId required" }, { status: 400 });

  // Check access
  const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { userId: true } });
  if (!trip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });

  const isOwner = trip.userId === user.id;
  if (!isOwner) {
    const collab = await prisma.tripCollaborator.findUnique({
      where: { tripId_userId: { tripId, userId: user.id } },
    });
    if (!collab) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const collaborators = await prisma.tripCollaborator.findMany({
    where: { tripId },
    include: { user: { select: { id: true, email: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" },
  });

  // Get owner info
  const owner = trip.userId
    ? await prisma.user.findUnique({ where: { id: trip.userId }, select: { id: true, email: true, name: true, avatarUrl: true } })
    : null;

  return NextResponse.json({ owner, collaborators, isOwner });
}

// DELETE — Remove a collaborator
export async function DELETE(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tripId, userId: removeUserId } = await req.json();
  if (!tripId || !removeUserId) {
    return NextResponse.json({ error: "tripId and userId required" }, { status: 400 });
  }

  const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { userId: true } });
  if (!trip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });

  // Only owner or the user themselves can remove
  if (trip.userId !== user.id && removeUserId !== user.id) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  await prisma.tripCollaborator.deleteMany({ where: { tripId, userId: removeUserId } });

  return NextResponse.json({ removed: true });
}
