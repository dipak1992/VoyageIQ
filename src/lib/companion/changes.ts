import { cloneTrip } from "../clone-trip";
import { Conflict, type Tx } from "../commerce/core";
import { commitTrip, operation, replay, restore } from "../commerce/operations";
import { benefit, checkTripAccess } from "../trip-limits";
import { prisma } from "../prisma";
import { digest } from "../st4b/store";
import { propose, sign } from "./fix";
import { workspace, type Loaded } from "./workspace";
import type { Approval, Confirmation, Receipt } from "./contracts";
import type { Evidence } from "./evidence";

function stale(): never {
  throw new Conflict("This preview has changed or expired. Reopen your trip and preview again.");
}
export async function undoOffer(
  db: Tx,
  owner: string,
  w: Loaded,
  expires = Date.now() + 600000,
): Promise<Approval | undefined> {
  const { trip, view } = w;
  if (
    view.context.bookingReview ||
    trip.decisionStale ||
    !trip.parentId ||
    !trip.seriesId ||
    !(await db.tripOperation.findFirst({
      where: { action: "fix-day", resultId: trip.id, userId: owner, seriesId: trip.seriesId },
    }))
  )
    return;
  const parent = await db.trip.findFirst({
    where: { id: trip.parentId, userId: owner, seriesId: trip.seriesId, decisionStale: false },
    select: { updatedAt: true, companionEvidence: true },
  });
  if (!parent) return;
  return {
    tripId: trip.id,
    expires,
    token: sign(owner, ["undo", view.context.revision, trip.parentId, parent, expires]),
  };
}

export async function confirm(owner: string, body: Confirmation, signal: AbortSignal): Promise<Receipt> {
  const { token, expires, tripId } = body.approval;
  const undo = body.action === "undo";
  const op = operation(owner, undo ? "undo-day" : "fix-day", token, digest(body));
  const prior = await replay(op);
  if (prior) return { tripId: prior, replayed: true, credit: false };
  const now = new Date();
  if (!body.confirm || expires <= now.getTime() || expires > now.getTime() + 600000) stale();
  // A second tab may have committed between the replay read and the head read.
  const source = await workspace(prisma, owner, tripId, now).catch(async (error) => {
    const existing = await replay(op);
    if (existing) return existing;
    throw error;
  });
  if (typeof source === "string") return { tripId: source, replayed: true, credit: false };
  const { trip } = source;
  if (!trip.seriesId || !trip.series) stale();
  if (undo) {
    const id = await restore(op, trip, trip.series.sequence, true, async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Trip" WHERE "userId"=${owner} AND id IN (${trip.id},${trip.parentId}) ORDER BY id FOR UPDATE`;
      const latest = await workspace(tx, owner, tripId, new Date());
      if (expires <= Date.now() || (await undoOffer(tx, owner, latest, expires))?.token !== token) stale();
      signal.throwIfAborted();
    });
    return { tripId: id, replayed: false, credit: false };
  }
  if (body.request.tripId !== tripId) stale();
  const choice = benefit(await checkTripAccess(owner), true, trip.series);
  if (choice !== "membership" && choice !== "included")
    throw new Conflict("Included changes required. No credit was used.", 403);
  const saved = await commitTrip(op, trip, false, choice, signal, async (tx, seriesId, version) => {
    await tx.$queryRaw`SELECT "tripId" FROM "CompanionEvidence" WHERE "tripId"=${tripId} FOR UPDATE`;
    const fresh = await workspace(tx, owner, tripId, new Date(), body.request.date);
    const candidate = propose(fresh, body.request, new Date(), expires).candidates.find(
      (x) => x.option.variant === body.variant && x.option.token === token,
    );
    if (!candidate || expires <= Date.now()) stale();
    const copy = await cloneTrip(tx, tripId, owner, {
      seriesId,
      version,
      updatedAt: trip.updatedAt.getTime(),
      snapshot: candidate.snapshot,
    });
    if (!copy) stale();
    const rows = await tx.itineraryDay.findMany({
      where: { tripDestination: { tripId: copy.id } },
      include: { items: true },
    });
    const items: Evidence["items"] = {};
    let changed = 0;
    for (const day of fresh.view.context.days) {
      const matches = rows.filter((d) => d.dayNumber === day.number);
      if (matches.length !== 1 || matches[0].items.length !== day.items.length) stale();
      for (const old of day.items) {
        const hits = matches[0].items.filter((i) => i.orderIndex === old.orderIndex);
        if (hits.length !== 1) stale();
        const id = hits[0].id;
        if (old.id !== candidate.target.id) {
          const info = fresh.evidence.items[old.id];
          if (info) items[id] = info;
          continue;
        }
        changed++;
        const next = candidate.replacement;
        if (!next) await tx.itineraryItem.delete({ where: { id } });
        else if (candidate.option.variant === "later") {
          await tx.itineraryItem.update({ where: { id }, data: { timeSlot: next.timeSlot } });
          items[id] = fresh.evidence.items[old.id];
        } else {
          await tx.itineraryItem.update({
            where: { id },
            data: {
              title: next.title,
              description: next.description,
              timeSlot: next.timeSlot,
              duration: next.duration,
              location: null,
              tip: null,
              estimatedCost: 0,
              bookingUrl: null,
            },
          });
          items[id] = { outdoor: false, allocatedMinor: next.costMinor, walkingMinutes: next.walkingMinutes };
        }
        await tx.itineraryDay.update({
          where: { id: matches[0].id },
          data: { summary: candidate.option.after.map((i) => i.title).join(" · ") || "Open time" },
        });
      }
    }
    if (changed !== 1) stale();
    if (trip.companionEvidence)
      await tx.companionEvidence.create({
        data: { tripId: copy.id, payload: JSON.parse(JSON.stringify({ ...fresh.evidence, items })) },
      });
    return copy.id;
  });
  return { tripId: saved.id, replayed: !saved.fresh, credit: false };
}
