import { createHash } from "node:crypto";
import { Conflict, type Tx, withAccount } from "./core";
import { prisma } from "@/lib/prisma";
import { benefit, checkTripAccess, consume } from "@/lib/trip-limits";
import type { Trip, TripSeries } from "@/generated/prisma/client";

type Source = Trip & { series: TripSeries | null };
function digest(data: unknown) {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex");
}
export function operation(userId: string, action: string, key: unknown, payload: unknown) {
  if (key !== undefined && (typeof key !== "string" || !key || key.length > 200))
    throw new Conflict("Invalid operation ID", 400);
  const fingerprint = digest([action, payload]);
  return { userId, action, fingerprint, id: digest([userId, key ?? fingerprint]) };
}
type Operation = ReturnType<typeof operation>;
export async function replay(op: Operation, db: Tx = prisma) {
  const existing = await db.tripOperation.findUnique({ where: { id: op.id } });
  if (!existing) return;
  if (existing.userId !== op.userId || existing.fingerprint !== op.fingerprint)
    throw new Conflict("Request changed. Start a new action.");
  if (
    !(await db.trip.findFirst({ where: { id: existing.resultId, userId: op.userId }, select: { id: true } }))
  )
    throw new Conflict("The saved result was deleted. This request was already completed.", 410);
  return existing.resultId;
}

export async function restore(op: Operation, source: Source, sequence: number, undo: boolean,
  verify?: (tx: Tx) => Promise<void>) {
  return withAccount(op.userId, async (tx) => {
    const prior = await replay(op, tx);
    if (prior) return prior;
    const series = source.series;
    const resultId = undo ? source.parentId : source.id;
    if (
      !series ||
      !Number.isSafeInteger(sequence) ||
      !resultId ||
      (undo && series.headId !== source.id) ||
      sequence !== series.sequence ||
      !(await tx.trip.findFirst({ where: { id: resultId, seriesId: series.id, userId: op.userId } }))
    )
      throw new Conflict("Reload your current trip first.");
    await verify?.(tx);
    const moved = await tx.tripSeries.updateMany({
      where: { id: series.id, userId: op.userId, sequence },
      data: { headId: resultId, sequence: { increment: 1 } },
    });
    if (!moved.count) throw new Conflict("This trip changed. Refresh before restoring.");
    await tx.tripOperation.create({ data: { ...op, seriesId: series.id, resultId, benefit: "history" } });
    return resultId;
  });
}

export async function commitTrip(
  op: Operation,
  source: Source | null,
  nepal: boolean,
  expected: ReturnType<typeof benefit> | "correction",
  signal: AbortSignal,
  save: (tx: Tx, seriesId: string, version: number) => Promise<string>,
) {
  const userId = op.userId;
  return withAccount(userId, async (tx) => {
    const prior = await replay(op, tx);
    if (prior) return { id: prior, fresh: false };
    if (source) {
      await tx.$queryRaw`SELECT id FROM "Trip" WHERE id=${source.id} FOR UPDATE`;
      const current = await tx.trip.findFirst({
        where: { id: source.id, userId },
        include: { series: true },
      });
      if (
        !current ||
        current.updatedAt.getTime() !== source.updatedAt.getTime() ||
        current.series?.sequence !== source.series?.sequence ||
        current.series?.headId !== source.series?.headId ||
        current.series?.revokedAt?.getTime() !== source.series?.revokedAt?.getTime()
      )
        throw new Conflict("Trip changed. Review it again.");
    }
    const access = await checkTripAccess(userId, tx);
    const choice = expected === "correction" && source ? "correction" : benefit(access, !!source, source?.series, nepal);
    if (!choice || choice !== expected)
      throw new Conflict("Available benefits changed. Review them before retrying.");
    const grant = choice === "correction" ? {} : await consume(tx, userId, access, choice);
    const seriesId = source?.seriesId ?? source?.id ?? crypto.randomUUID();
    if (!source?.series) {
      await tx.tripSeries.create({ data: { id: seriesId, userId, headId: seriesId, ...grant } });
      if (source)
        await tx.trip.update({
          where: { id: source.id, userId },
          data: { seriesId, updatedAt: source.updatedAt },
        });
    }
    const version = source ? Math.max(source.version, source.series?.sequence ?? 0) + 1 : 1;
    const id = await save(tx, seriesId, version);
    if (source) {
      await tx.tripSeries.update({
        where: { id: seriesId, userId, headId: source.id },
        data: { headId: id, sequence: { increment: 1 }, ...grant },
      });
    }
    if (source || choice === "credit") {
      // A nullable destination slug does not participate in PostgreSQL uniqueness.
      for (const tripId of source ? [id, source.id] : [id]) {
        if (!(await tx.savedTrip.findFirst({ where: { userId, tripId } })))
          await tx.savedTrip.create({ data: { userId, tripId } });
      }
    }
    await tx.tripOperation.create({ data: { ...op, benefit: choice, seriesId, resultId: id } });
    signal.throwIfAborted();
    return { id, fresh: true };
  });
}
