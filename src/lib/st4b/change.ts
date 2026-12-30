import { createHmac, randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { Conflict, withAccount } from "../commerce/core";
import { operation, replay } from "../commerce/operations";
import { cloneTrip } from "../clone-trip";
import { snapshot } from "../decision/snapshot";
import { correctCosts, correction } from "../decision/correction";
import { editDates } from "../decision/detail-edit";
import { compareStay } from "../decision/preview";
import { mode, protectedId, prefix } from "./mode";
import { load, write, digest } from "./store";
import { run } from "./run";
import type { Job } from "./assess";

const reply = (body: object) =>
  NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
function deny(): never {
  throw new Conflict("Review the current version, booking details and payments before applying this change.");
}

export async function change(
  req: NextRequest,
  userId: string,
  action: string,
  body: Record<string, unknown>,
) {
  if (mode(req, userId) !== "PREVIEW" || !protectedId(body.tripId) || !Number.isSafeInteger(body.sequence))
    deny();
  const { tripId, sequence, approval, ...patch } = body;
  const keys = Object.keys(patch).sort().join(",");
  const undo =
    action === "regenerate" && keys === "restore,undo" && patch.undo === true && patch.restore === false;
  const cheaper =
    action === "regenerate" &&
    ["rewriteType", "quote,rewriteType"].includes(keys) &&
    patch.rewriteType === "make_cheaper";
  if (!undo && !cheaper && (action !== "customize" || !["correction", "dateEdit"].includes(keys))) deny();
  const token = typeof approval === "string" ? approval : "";
  if (approval !== undefined && !/^\d{13}\.[a-f0-9]{64}$/.test(token)) deny();
  const op = operation(userId, "preview", token || undefined, { tripId, sequence, action, patch });
  return withAccount(userId, async (tx) => {
    if (token) {
      const prior = await replay(op, tx);
      if (prior) return reply({ id: prior, tripId: prior });
    }
    const src = await tx.trip.findFirst({
      where: { id: tripId, userId },
      include: {
        series: true,
        destinations: {
          orderBy: { rank: "asc" },
          include: { destination: true, itineraryDays: { include: { items: true } } },
        },
      },
    });
    if (
      !src?.series ||
      src.series.userId !== userId ||
      src.series.headId !== tripId ||
      src.series.sequence !== sequence ||
      !protectedId(src.series.id) ||
      src.decisionStale ||
      src.destinations.some((d) => d.itineraryDays.length)
    )
      deny();
    const series = src.series.id;
    const current = snapshot(src.decisionSnapshot, series);
    if (!current) deny();
    const old = await load(tx, userId, current, series, tripId);
    let next = current,
      revision = prefix + randomUUID(),
      field: Job["change"],
      saved: Job["saved"];
    let preview: ReturnType<typeof compareStay>["preview"] | undefined;
    if (undo) {
      if (!src.parentId || !old.field) deny();
      const parent = await tx.trip.findFirst({
        where: { id: src.parentId, userId, seriesId: series, decisionStale: false },
      });
      const target = snapshot(parent?.decisionSnapshot, series);
      if (!target) deny();
      revision = src.parentId;
      saved = (await load(tx, userId, target, series, revision)).ledger;
      next = target;
      field = old.field;
    } else if (cheaper) {
      if (
        (patch.quote !== undefined && typeof patch.quote !== "number") ||
        current.decision.lines.some((l) => l.category === "accommodation" && l.paid)
      )
        deny();
      const result = compareStay(current, [userId, series, tripId, sequence], patch.quote);
      preview = result.preview;
      if (!preview.canApply) return reply({ preview, credit: false, canSave: false, key: "" });
      next = result.snapshot;
      field = "accommodation";
    } else if (keys === "dateEdit") {
      const result = editDates(current, patch.dateEdit, src.destinations);
      if (!result) deny();
      next = result.snapshot;
      field = "dates";
    } else {
      const parsed = correction.safeParse(patch.correction);
      if (!parsed.success) deny();
      const c = parsed.data;
      if (
        c.rooms !== undefined ||
        c.edits.length > 1 ||
        (c.edits.length && (!c.confirm || c.budget !== current.input.budget)) ||
        (!c.edits.length && c.confirm)
      )
        deny();
      const edit = c.edits[0];
      if (
        edit &&
        current.decision.lines.some(
          (l) => l.category === edit.category && (l.parts?.length || (l.paid && edit.mode !== "total")),
        )
      )
        deny();
      field = edit?.category ?? "budget";
      // An explicit category approval cannot confirm party size, rooms or budget sources.
      next = correctCosts(current, { ...c, confirm: false });
    }
    const evaluated = await run({
      snapshot: next,
      series,
      revision,
      now: new Date().toISOString(),
      saved,
      before: { snapshot: current, ledger: old.ledger },
      change: field,
    }).catch(deny);
    const expires = token ? Number(token.split(".")[0]) : Date.now() + 300000;
    const consent = {
      userId,
      series,
      tripId,
      sequence,
      field,
      action,
      expires,
      routing:process.env.ST4BC_ROUTE==="on",
      patch,
      target: digest(next),
      source: digest(old.ledger),
    };
    const secret = process.env.LOCAL_JWT_SECRET;
    if (!secret) deny();
    const key =
      expires +
      "." +
      createHmac("sha256", secret)
        .update("st4b:" + digest(consent))
        .digest("hex");
    if (!token) return reply({ key, preview, credit: false, canSave: true, review: evaluated.view });
    if (key !== token || expires <= Date.now()) deny();
    req.signal.throwIfAborted();
    if (!undo) {
      const copy = await cloneTrip(tx, tripId, userId, {
        snapshot: next,
        shiftDates: field === "dates",
        seriesId: series,
        version: src.series.sequence + 1,
        updatedAt: src.updatedAt.getTime(),
        previewId: revision,
      });
      if (!copy || copy.id !== revision) deny();
      await write(tx, userId, next, evaluated.ledger, op.id, { ...consent, operation: op.id });
    }
    const moved = await tx.tripSeries.updateMany({
      where: { id: series, userId, headId: tripId, sequence: src.series.sequence },
      data: { headId: revision, sequence: { increment: 1 } },
    });
    if (!moved.count) deny();
    await tx.tripOperation.create({
      data: { ...op, resultId: revision, seriesId: series, benefit: undo ? "history" : "correction" },
    });
    req.signal.throwIfAborted();
    return reply({ tripId: revision, id: revision });
  });
}
