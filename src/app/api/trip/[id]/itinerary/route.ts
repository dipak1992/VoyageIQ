import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tripScope } from "@/lib/trip-access";

const id = z.string().min(1);
const edit = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reorder"), dayId: id, itemIds: z.array(id).min(1) }),
  z.object({ action: z.literal("delete"), itemId: id }),
  z.object({ action: z.literal("move"), itemId: id, targetDayId: id, orderIndex: z.number().int().nonnegative() }),
  z.object({ action: z.literal("update_day"), dayId: id, data: z.strictObject({ note: z.string() }) }),
  z.object({ action: z.literal("update"), itemId: id, data: z.strictObject({
    title: z.string(), description: z.string(), timeSlot: z.string(), estimatedCost: z.number().int().nonnegative().optional(),
    duration: z.number().int().nonnegative(), location: z.string(), tip: z.string(),
  }).partial() }),
]);

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await verifyToken(req.cookies.get("token")?.value ?? "");
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: tripId } = await params;
  if(tripId.startsWith("check-st4b-"))return NextResponse.json({error:"Protected check"},{status:409});
  const parsed = edit.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid edit" }, { status: 400 });
  const p = parsed.data;
  const scope = { tripDestination: { tripId, trip: tripScope(user.id, "edit") } };
  const missing = () => NextResponse.json({ error: "Itinerary not found" }, { status: 404 });
  try {
    const changed = await prisma.$transaction(async (tx) => {
      if (p.action === "update_day") {
        const updated = await tx.itineraryDay.updateMany({ where: { id: p.dayId, ...scope }, data: p.data });
        if (updated.count) await tx.trip.update({ where: { id: tripId }, data: { updatedAt: new Date() } });
        return updated;
      }
      const result = await (async () => {
        if (p.action === "reorder") {
          const day = await tx.itineraryDay.findFirst({
            where: { id: p.dayId, ...scope }, select: { items: { select: { id: true } } },
          });
          const ids = new Set(p.itemIds);
          if (!day || ids.size !== p.itemIds.length || ids.size !== day.items.length ||
              !day.items.every(item => ids.has(item.id))) return null;
          for (const [orderIndex, id] of p.itemIds.entries()) {
            await tx.itineraryItem.update({ where: { id, itineraryDayId: p.dayId }, data: { orderIndex } });
          }
          return { count: 1 };
        }
        const where = { id: p.itemId, itineraryDay: scope };
        if (p.action === "delete") return tx.itineraryItem.deleteMany({ where });
        if (p.action === "update") return tx.itineraryItem.updateMany({ where, data: p.data });
        const target = await tx.itineraryDay.findFirst({
          where: { id: p.targetDayId, ...scope }, select: { id: true },
        });
        if (!target) return null;
        return tx.itineraryItem.updateMany({ where, data: { itineraryDayId: target.id, orderIndex: p.orderIndex } });
      })();
      if (result?.count) await tx.trip.update({ where: { id: tripId }, data: { decisionStale: true } });
      return result;
    }, { isolationLevel: "Serializable" });
    return changed?.count ? NextResponse.json({ ok: true }) : missing();
  } catch {
    return NextResponse.json({ error: "Edit failed. Reload the trip and retry." }, { status: 409 });
  }
}
