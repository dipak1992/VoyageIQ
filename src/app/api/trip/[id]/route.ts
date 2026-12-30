import { deleteOwnedTrips } from "@/lib/delete-owned-trips";
import { readTrip } from "@/lib/read-trip";
import { withAccount } from "@/lib/commerce/core";
import { verifyToken } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await verifyToken(_req.cookies.get("token")?.value ?? "");
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  return readTrip(user, id,_req);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await verifyToken(req.cookies.get("token")?.value ?? "");
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if(id.startsWith("check-st4b-"))return NextResponse.json({error:"Protected check"},{status:409});
  const deleted = await withAccount(user.id, async (tx) => {
    const current = await tx.trip.findFirst({ where: { id, userId: user.id }, include: { series: true } });
    if (req.nextUrl.searchParams.get("draft") === "1" &&
        (!current || current.status !== "GENERATED" || current.shareId || current.isPublic ||
         (!current.series && !await tx.trip.findFirst({ where: { id, userId: user.id,
           input: { isNot: null }, destinations: { some: {} }, versions: {none: {}} } })) ||
         await tx.tripCollaborator.findFirst({where:{tripId:id}}) ||
         await tx.savedTrip.findFirst({where:{userId:user.id,tripId:id}}))) return {count:0};
    if (current?.series?.headId === id) {
      const sibling = await tx.trip.findFirst({
        where: { seriesId: current.series.id, userId: user.id, id: { not: id } },
        orderBy: { createdAt: "desc" },
      });
      await tx.tripSeries.update({
        where: { id: current.series.id },
        data: { headId: current.parentId ?? sibling?.id ?? id, sequence: { increment: 1 } },
      });
    }
    return deleteOwnedTrips(tx, user.id, id);
  });
  return deleted.count
    ? NextResponse.json({ deleted: true })
    : NextResponse.json({ error: "Trip not found" }, { status: 404 });
}
