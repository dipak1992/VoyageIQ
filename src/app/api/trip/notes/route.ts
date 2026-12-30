import { canAccess } from "@/lib/trip-access";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET — List notes for a trip
export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tripId = req.nextUrl.searchParams.get("tripId");
  if (!tripId) return NextResponse.json({ error: "tripId required" }, { status: 400 });

  if (!(await canAccess(user.id, tripId, "read"))) {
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
  if (!tripId || typeof content !== "string" || !content.trim()) {
    return NextResponse.json({ error: "tripId and content required" }, { status: 400 });
  }

  if (!(await canAccess(user.id, tripId, "edit", destSlug))) {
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
  if (typeof noteId !== "string" || !noteId) return NextResponse.json({ error: "noteId required" }, { status: 400 });

  const note = await prisma.tripNote.findUnique({ where: { id: noteId } });
  if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });
  if (note.userId !== user.id || !await canAccess(user.id, note.tripId, "edit")) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  await prisma.tripNote.delete({ where: { id: noteId } });
  return NextResponse.json({ deleted: true });
}
