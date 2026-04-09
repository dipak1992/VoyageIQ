import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// ─── Types for edit payloads ─────────────────────────

interface ReorderPayload {
  action: "reorder";
  dayId: string;
  itemIds: string[]; // new order of item IDs
}

interface UpdateItemPayload {
  action: "update";
  itemId: string;
  data: {
    title?: string;
    description?: string;
    timeSlot?: string;
    estimatedCost?: number;
    duration?: number;
    location?: string;
    tip?: string;
  };
}

interface DeleteItemPayload {
  action: "delete";
  itemId: string;
}

interface MoveItemPayload {
  action: "move";
  itemId: string;
  targetDayId: string;
  orderIndex: number;
}

interface UpdateDayPayload {
  action: "update_day";
  dayId: string;
  data: { note?: string };
}

type EditPayload = ReorderPayload | UpdateItemPayload | DeleteItemPayload | MoveItemPayload | UpdateDayPayload;

// ─── PATCH /api/trip/[id]/itinerary ──────────────────

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: tripId } = await params;

  // Verify ownership
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    select: { userId: true },
  });

  if (!trip || trip.userId !== user.id) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  const payload: EditPayload = await req.json();

  try {
    switch (payload.action) {
      case "reorder": {
        // Batch update orderIndex for all items in a day
        const updates = payload.itemIds.map((itemId, index) =>
          prisma.itineraryItem.update({
            where: { id: itemId },
            data: { orderIndex: index },
          })
        );
        await prisma.$transaction(updates);
        return NextResponse.json({ ok: true });
      }

      case "update": {
        const updated = await prisma.itineraryItem.update({
          where: { id: payload.itemId },
          data: payload.data,
        });
        return NextResponse.json({ ok: true, item: updated });
      }

      case "delete": {
        await prisma.itineraryItem.delete({
          where: { id: payload.itemId },
        });
        return NextResponse.json({ ok: true });
      }

      case "move": {
        // Move item to a different day
        await prisma.itineraryItem.update({
          where: { id: payload.itemId },
          data: {
            itineraryDayId: payload.targetDayId,
            orderIndex: payload.orderIndex,
          },
        });
        return NextResponse.json({ ok: true });
      }

      case "update_day": {
        await prisma.itineraryDay.update({
          where: { id: payload.dayId },
          data: payload.data,
        });
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (e) {
    console.error("Itinerary edit error:", e);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
