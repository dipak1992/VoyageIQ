import { capabilities } from "@/lib/companion/capabilities";
import {mode,protectedId} from "@/lib/st4b/mode";
import {change} from "@/lib/st4b/change";
import { once } from "@/lib/ai/controls";
import { environment } from "@/lib/environment";
import { reliability } from "@/lib/measurement/operations";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { benefit, checkTripAccess, creditReview } from "@/lib/trip-limits";
import { isNepalTrip } from "@/lib/nepal";
import { checkGenericRoute, routePlaces } from "@/lib/nepal/identity";
import { NepalSelectionError, requestLimits } from "@/lib/nepal/safety";
import { tripInputSchema } from "@/lib/validators/trip-input";
import { calendarToday, pastDeparture } from "@/lib/decision/calendar";
import { editDetails, editDates } from "@/lib/decision/detail-edit";
import { correctCosts } from "@/lib/decision/correction";
import { snapshot } from "@/lib/decision/snapshot";
import { compareStay } from "@/lib/decision/preview";
import { smartRewriteAdjustments } from "@/lib/smart-rewrites";
import { cloneTrip } from "@/lib/clone-trip";
import { saveTripToDb } from "@/lib/save-trip";
import { buildPlan } from "@/lib/ai/pipeline";
import { readTrip } from "@/lib/read-trip";
import { Conflict, failure } from "./core";
import { commitTrip, operation, replay, restore } from "./operations";
import { sendTripReadyEmail, sendFirstTripFollowupEmail } from "@/lib/email";

export async function plan(req: NextRequest, action: "generate" | "regenerate" | "customize") {
  let stage: "provider" | "save" | undefined;
  try {
    const user = await verifyToken(req.cookies.get("token")?.value ?? "");
    if (!user)
      return NextResponse.json(
        { error: "Sign in to plan a trip.", authRequired: true, upgradeRequired: true },
        { status: 401 },
      );
    const userId = user.id;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new Conflict("Invalid input", 400);
    if(protectedId(body.tripId)){
      if(!rateLimit("st4b:"+userId,120,3600000).success)throw new Conflict("Try again later.",429);
      return await change(req,userId,action,body);
    }
    if(mode(req,userId)==="PREVIEW") throw new Conflict("Use a synthetic saved check for this preview.");
    const revision = action !== "generate";
    const compare = action === "regenerate" && body.rewriteType === "make_cheaper";
    const history = action === "regenerate" && (body.undo === true || body.restore === true);
    const { operationId, ...payload } = body;
    const key = req.headers.get("Idempotency-Key") ?? operationId ?? (compare ? body.apply : undefined);
    const op = operation(userId, action, key, payload);
    const result = (id: string) =>
      compare || history ? NextResponse.json({ tripId: id }) : readTrip(user, id);
    const prior = await replay(op);
    if (prior) { reliability("operation_recovered"); return await result(prior); }
    const correcting = action === "customize" && body.correction !== undefined;
    const dating = body.dateEdit !== undefined;
    if (dating && (action !== "customize" || Object.keys(payload).some(k =>
      !["tripId","dateEdit","sequence"].includes(k)))) throw new Conflict("Save dates separately.",400);
    const editing = dating || action === "customize" && body.detailEdit !== undefined;
    const bucket = history ? "history" : compare ? "stay" : correcting || editing ? "costs" : action;
    if (!rateLimit(bucket + ":" + userId, history || compare || correcting || editing ? 120 : 10, 3600000).success)
      throw new Conflict("Too many requests. Please try again later.", 429);
    const access = await checkTripAccess(userId);
    const source =
      revision && typeof body.tripId === "string"
        ? await prisma.trip.findFirst({
            where: { id: body.tripId, userId },
            include: {
              series: true,
              input: true,
              destinations: { orderBy: { rank: "asc" }, include: {
                destination: true,
                itineraryDays: { orderBy: {dayNumber: "asc"}, select: { theme: true, dayNumber:true, summary:true,
                  items: { select: { title:true, location:true, orderIndex:true, type:true, duration:true,
                    timeSlot:true, description:true, estimatedCost:true } } } },
              } },
            },
          })
        : null;
    if (revision && !source)
      throw new Conflict("Trip unavailable", access.isPremium || access.tripCredits ? 404 : 403);
    if (source && history) return await result(await restore(op, source, body.sequence, body.undo === true));
    if (
      source?.series &&
      (source.series.headId !== source.id ||
        source.series.userId !== userId ||
        (body.sequence !== undefined && source.series.sequence !== body.sequence))
    )
      throw new Conflict("Open the current version or restore this one first.");
    const saved = snapshot(source?.decisionSnapshot,source?.seriesId);
    const original = saved?.input ?? source?.input;
    const adjustments = body.adjustments ?? {};
    if (
      revision &&
      (!original ||
        typeof adjustments !== "object" ||
        Array.isArray(adjustments) ||
        Object.keys(adjustments).some(
          (k) =>
            ![
              "days",
              "budget",
              "travelPace",
              "season",
              "travelerType",
              "interests",
              "flexibility",
              "dietaryNeeds",
              "accessibility",
              "departureDate",
            ].includes(k),
        ))
    )
      throw new Conflict("Use a new plan to change the route. Check your adjustments.", 400);
    if (source && adjustments.departureDate !== undefined && adjustments.departureDate!==saved?.input.departureDate)
      throw new Conflict("Use Change dates in Details to move this trip for free.",400);
    // Ordinary budget changes must never enter the provider / entitlement path.
    const budgetOnly = source && !compare && !body.rewriteType && adjustments.budget !== undefined &&
      Object.entries(adjustments).every(([key, value]) => key === "budget" ||
        JSON.stringify(original?.[key as keyof typeof original]) === JSON.stringify(value));
    if (source && editing) {
      if (!saved || source.decisionStale || body.sequence !== (source.series?.sequence ?? 0))
        throw new Conflict("Open the current estimate and review these details again.");
      if (correcting || body.adjustments || body.rewriteType)
        throw new Conflict("Save trip details separately from other changes.", 400);
      const revised = dating ? editDates(saved,body.dateEdit,source.destinations) : editDetails(saved, body.detailEdit, source.destinations);
      if (!revised) return result(source.id);
      const committed = await commitTrip(op, source, false, "correction", req.signal, async (tx, seriesId, version) => {
        const copy = await cloneTrip(tx, source.id, userId, {
          ...revised, updatedAt: source.updatedAt.getTime(), seriesId, version,
        });
        if (!copy) throw new Conflict("Trip changed. Review the current details.");
        return copy.id;
      });
      return result(committed.id);
    }
    if (source && (correcting || budgetOnly)) {
      if (!saved || source.decisionStale) throw new Conflict("Open a current estimate to edit costs.");
      if (correcting && body.sequence !== (source.series?.sequence ?? 0))
        throw new Conflict("Review the latest version before confirming.");
      let revised;
      try {
        revised = correctCosts(saved, correcting ? body.correction :
          {budget:adjustments.budget, edits:[], confirm:false});
      } catch {
        throw new Conflict("Check the budget, room count, currency, prices and amount paid.", 400);
      }
      if (JSON.stringify(revised.input) === JSON.stringify(saved.input)) return result(source.id);
      const committed = await commitTrip(op, source, false, "correction", req.signal, async (tx, seriesId, version) => {
        const copy = await cloneTrip(tx, source.id, userId, {
          snapshot: revised, updatedAt: source.updatedAt.getTime(), seriesId, version,
        });
        if (!copy) throw new Conflict("Trip changed. Review the current costs.");
        return copy.id;
      });
      return result(committed.id);
    }
    const rewrite =
      original && body.rewriteType
        ? smartRewriteAdjustments(original as Parameters<typeof smartRewriteAdjustments>[0], body.rewriteType)
        : {};
    const parsed = tripInputSchema.safeParse(
      source ? { ...original, ...rewrite, ...adjustments } : body.input,
    );
    if (!parsed.success) throw new Conflict(parsed.error.issues[0].message, 400);
    const input = parsed.data;
    const nepal = isNepalTrip(input);
    if (!nepal && !compare) {
      checkGenericRoute(input, source?.input?.destinationCountry,
        ...(source?.destinations?.flatMap(d => [d.destinationSlug, d.destination.name, d.destination.country,
          ...routePlaces(d.itineraryDays)]) ?? []),
        ...(saved?.decision.allocations.flatMap(d => [d.name, d.country]) ?? []));
    }
    if (nepal && !compare) {
      const issue = requestLimits(input);
      if (input.days < 4) throw new Conflict("Nepal routes need at least 4 days. Increase the duration or review the public guides.", 400);
      if (issue) throw new Conflict(issue, 400);
      if (source && !saved) throw new Conflict("Start a new Nepal example to check the full party and route requirements.", 400);
    }
    const choice = benefit(access, revision, source?.series, nepal);
    if (!choice && access.tripCredits < 0) throw new Conflict(creditReview);
    if (compare && source) {
      if (!saved || source.decisionStale) throw new Conflict("Create a current estimate first.");
      const change = compareStay(
        saved,
        [userId, source.id, source.updatedAt, source.series?.sequence, choice],
        body.quote,
      );
      if (body.apply === undefined)
        return NextResponse.json({
          preview: change.preview,
          key: change.key,
          credit: choice === "credit",
          canSave: !!choice,
        });
      if (body.apply !== change.key || !change.preview.canApply)
        throw new Conflict("Review an eligible preview before saving.");
      if (!choice) throw new Conflict("A trip credit or active membership is required to save.", 403);
      const committed = await commitTrip(
        op,
        source,
        false,
        choice,
        req.signal,
        async (tx, seriesId, version) => {
          const copy = await cloneTrip(tx, source.id, userId, {
            snapshot: change.snapshot,
            updatedAt: source.updatedAt.getTime(),
            seriesId,
            version,
          });
          if (!copy) throw new Conflict("Trip changed. Preview again.");
          return copy.id;
        },
      );
      return result(committed.id);
    }
    // A saved check has no generated plan. Historical generated trips can
    // lack day rows, so use the server-assigned series identity here.
    if (source?.seriesId?.startsWith("check-"))
      throw new Conflict("This saved budget has no itinerary. Start a new plan and confirm its cost first.");
    if (pastDeparture(input.departureDate, calendarToday(body.timeZone)) && (!source || input.departureDate !== saved?.input.departureDate))
      throw new Conflict("Choose today or a future departure date.", 400);
    if (body.confirmCredit !== undefined &&
        body.confirmCredit !== (choice === "credit"))
      throw new Conflict("Available benefits changed. Reload to confirm the cost.");
    if (source && (saved || Object.keys(adjustments).length) && !body.rewriteType && !body.feedback &&
        Object.entries(adjustments).every(([key, value]) =>
          JSON.stringify(original?.[key as keyof typeof original]) === JSON.stringify(value)))
      return result(source.id);
    if (!choice)
      throw new Conflict(
        revision
          ? "Customization requires a trip credit or active membership."
          : (access.reason ?? "No allowance available."),
        403,
      );
    if (source?.decisionSnapshot && !saved)
      throw new Conflict("This saved estimate needs review before editing.");
    // Keep the saved route for revisions, including plans originally made in surprise mode.
    const stops = source?.destinations?.map((d) => d.destination.name);
    if (stops?.length && nepal) {
      if (stops.length !== 1) throw new Conflict("Review each Nepal route separately before revising.", 400);
      input.specificDestination ??= stops[0];
    }
    if (stops?.length && !nepal) input.details = { ...input.details, destinations: stops };
    if (!tripInputSchema.safeParse(input).success)
      throw new Conflict("Check the dates, route and confirmed costs.", 400);
    if (!nepal && !capabilities().generation) {
      return NextResponse.json({
        planningDisabled: true,
        error: "Itinerary generation is disabled. No credit was used. You can still check your budget and open saved trips.",
      }, { status: 503 });
    }
    stage="provider";
    reliability("generation_started");
    const { destinations, decision } = await once(op.id + op.fingerprint, () => buildPlan({
      ...input,
      isPro: access.isPremium || choice === "included" || choice === "credit",
    }));
    req.signal.throwIfAborted();
    if (
      !destinations.length ||
      (action==="generate" && input.details?.destinations && input.destinationCountry && !nepal &&
        destinations.some(d=>d.country.toLowerCase()!==input.destinationCountry!.toLowerCase())) ||
      (stops?.length &&
        (destinations.length !== stops.length ||
          destinations.some((d, i) => d.name.toLowerCase() !== stops[i].toLowerCase())))
    )
      throw new Conflict("Could not confirm the route. Please retry.", 502);
    stage="save";
    const committed = await commitTrip(
      op,
      source,
      nepal,
      choice,
      req.signal,
      async (tx, seriesId, version) => {
        const id = source ? crypto.randomUUID() : seriesId;
        await saveTripToDb(id, userId, input, destinations, decision, tx, seriesId, source?.id, version);
        return id;
      },
    );
    stage=undefined;
    reliability(committed.fresh?"generation_completed":"operation_recovered");
    if (!revision && committed.fresh) {
      const first = destinations[0];
      void prisma.user
        .findUnique({ where: { id: userId }, select: { email: true, name: true } })
        .then((u) => {
          if (!u?.email) return;
          const args = [
            u.email,
            u.name ?? "Traveler",
            committed.id,
            first.name,
            first.country,
            input.days,
          ] as const;
          return Promise.allSettled([
            sendTripReadyEmail(...args, nepal),
            ...(access.tripsUsed === 0 ? [sendFirstTripFollowupEmail(...args)] : []),
          ]);
        })
        .catch(() => {});
    }
    return await result(committed.id);
  } catch (e) {
    if (stage==="save" && !(e instanceof Conflict)) reliability("persistence_failed");
    if (stage) reliability("generation_failed");
    if (stage === "provider" && e instanceof Error && environment().ai === "synthetic") {
      const reason = e.name === "TimeoutError" ? "Planning timed out" :
        e.name === "SyntheticUnavailableError" ? "Planning is temporarily unavailable" :
        e.message === "Invalid provider JSON" ? "The planner returned an invalid response" : null;
      if (reason) return failure(new Conflict(reason + ". No credit was used. Check your departure city and retry.", 503));
    }
    return failure(e instanceof NepalSelectionError ? new Conflict(e.message, 400) : e);
  }
}
