import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Helper: check if user has access to a trip
async function checkAccess(userId: string, tripId: string) {
  const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { userId: true } });
  if (!trip) return false;
  if (trip.userId === userId) return true;
  const collab = await prisma.tripCollaborator.findUnique({
    where: { tripId_userId: { tripId, userId } },
  });
  return !!collab;
}

// GET — List notes for a trip
export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tripId = req.nextUrl.searchParams.get("tripId");
  if (!tripId) return NextResponse.json({ error: "tripId required" }, { status: 400 });

  if (!(await checkAccess(user.id, tripId))) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const notes = await prisma.tripNote.findMany({
    where: { tripId },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ notes });
}

// POST — Add a note
export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tripId, content, destSlug } = await req.json();
  if (!tripId || !content?.trim()) {
    return NextResponse.json({ error: "tripId and content required" }, { status: 400 });
  }

  if (!(await checkAccess(user.id, tripId))) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const note = await prisma.tripNote.create({
    data: {
      tripId,
      userId: user.id,
      destSlug: destSlug || null,
      content: content.trim(),
    },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });

  return NextResponse.json({ note });
}

// DELETE — Delete a note (only author)
export async function DELETE(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { noteId } = await req.json();
  if (!noteId) return NextResponse.json({ error: "noteId required" }, { status: 400 });

  const note = await prisma.tripNote.findUnique({ where: { id: noteId } });
  if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });
  if (note.userId !== user.id) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  await prisma.tripNote.delete({ where: { id: noteId } });
  return NextResponse.json({ deleted: true });
}
