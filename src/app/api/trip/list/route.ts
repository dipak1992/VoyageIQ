import {mode,protectedId} from "@/lib/st4b/mode";
import { toDecisionView } from "@/experience/adapters/decision-view";
import { scale } from "@/lib/decision/money";
import { snapshot } from "@/lib/decision/snapshot";
import { totalLabel } from "@/lib/decision/display";
import { tripScope } from "@/lib/trip-access";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // A generated owner trip exists in the same commit as its debit. No bookmark
  // or client storage is needed to recover it, even after an interrupted response.
  if (req.nextUrl.searchParams.get("drafts") === "1") {
    const drafts = await prisma.trip.findMany({
      where: { userId: user.id, status: "GENERATED",
        // A legacy result has no series. Require both the original input and a persisted route.
        OR: [{seriesId: {not: null}}, {seriesId: null, input: {isNot: null}, destinations: {some: {}}}],
        savedBy: { none: { userId: user.id } } },
      orderBy: { createdAt: "desc" },
      select: { id: true, decisionSnapshot:true, seriesId:true, createdAt: true, updatedAt:true, input:{select:{days:true}}, isPublic:true, shareId:true, _count:{select:{collaborators:true,versions:true}}, destinations: { orderBy: {rank:"asc"},
        select: { destination: { select:{name:true} } } } },
    });
    return NextResponse.json(drafts.filter(t=>!protectedId(t.id)).map(t => ({ id:t.id, sample:!!snapshot(t.decisionSnapshot,t.seriesId)?.decision.lines.some(l=>l.example), createdAt:t.createdAt, updatedAt:t.updatedAt, days:t.input?.days, canDiscard:!t.shareId && !t.isPublic && !t._count.collaborators && !t._count.versions,
      route:t.destinations.map(s => s.destination.name).join(" → ") })), { headers: {"Cache-Control":"private, no-store"} });
  }

  const limitParam = req.nextUrl.searchParams.get("limit");
  const take = limitParam ? Math.min(Math.max(Number(limitParam) || 0, 1), 50) : undefined;

  const savedTrips = await prisma.savedTrip.findMany({
    where: { userId: user.id, trip: tripScope(user.id) },
    ...(take ? { take } : {}),
    select: {
      id: true,
      destinationSlug: true,
      createdAt: true,
      trip: {
        select: {
          id: true,
          userId: true,
          shareId: true, updatedAt:true, series: {select:{headId:true,id:true}}, decisionSnapshot: true, decisionStale: true,
          isPublic: true,
          input: {
            select: {
              budget: true,
              currency: true,
              days: true,
              travelerType: true,
              season: true,
              departureCity: true,
            },
          },
          destinations: {
            select: {
              destinationSlug: true,
              rank: true,
              daysAllocated: true,
              destination: {
                select: {
                  name: true,
                  country: true,
                  continent: true,
                  imageUrl: true,
                },
              },
            },
            orderBy: { rank: "asc" },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const result = savedTrips
    .map((saved) => {
      const trip = saved.trip;
      const synthetic=protectedId(trip.id);
      if(synthetic && mode(req,user.id)!=="PREVIEW")return null;
      const owner = trip.userId === user.id;
      const savedState = owner ? snapshot(trip.decisionSnapshot,trip.series?.id) : undefined;
      const decision = !synthetic && !trip.decisionStale ? savedState?.decision : undefined;
      const view = decision ? toDecisionView(decision, savedState?.input.details?.locked) : undefined;
      const input = owner ? trip.input : null;
      const slug = saved.destinationSlug;
      const td = slug ? trip.destinations.find(d => d.destinationSlug === slug) : trip.destinations[0];
      if (!td) return null;
      return {
        id: trip.id,
        savedId: saved.id,
        savedSlug: slug,
        isPublic: owner && trip.isPublic,
        destinationSlug: td.destinationSlug,
        shareId: owner ? trip.shareId : null,
        isOwner: owner,
        sample: !!savedState?.decision.lines.some(l=>l.example),
        current: owner && (!trip.series || trip.series.headId === trip.id),
        updatedAt: trip.updatedAt.toISOString(),
        savedAt: saved.createdAt.toISOString(),
        name: td.destination.name,
        country: td.destination.country,
        continent: td.destination.continent,
        imageUrl: td.destination.imageUrl,
        daysAllocated: td.daysAllocated,
        rank: td.rank,
        stops: trip.destinations.map(s=>({name:s.destination.name,days:s.daysAllocated})),
        days: trip.input?.days,
        startDate: savedState?.input.departureDate,
        travelers: savedState?.input.travelers,
        estimate: totalLabel(decision),
        overBudget: decision && decision.state === "OVER_BUDGET",
        verdict: view?.kind,
        unlikely: view?.unlikely,
        wide: view?.wide,
        incomplete: decision?.incomplete,
        next: decision?.nextAction,
        fit: decision && decision.paid !== null ? {
          total:decision.total, budget:decision.budget, paid:decision.paid, currency:decision.currency,
        } : undefined,
        scope:decision?.scope,
        compared:decision?.compared,
        input: input ? {
          budget: decision ? decision.budget / scale(decision.currency) : savedState?.input.budget ?? input.budget,
          currency: input.currency,
          days: input.days,
          travelerType: input.travelerType,
          season: input.season,
          departureCity: input.departureCity,
        } : null,
      };
    })
    .filter(Boolean);

  return NextResponse.json(result, {headers: {"Cache-Control":"private, no-store"}});
}
