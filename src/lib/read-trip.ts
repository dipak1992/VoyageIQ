import {limited} from "./st4b/financial";
import {mode,protectedId} from "@/lib/st4b/mode";
import {reopen} from "@/lib/st4b/store";
import type {NextRequest} from "next/server";
import {checkTripAccess,rights} from "./trip-limits";
import { snapshot } from "@/lib/decision/snapshot";
import { legacyVenue } from "@/lib/legacy-venue";
import { planningView } from "@/lib/estimate";
import { tripScope } from "@/lib/trip-access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { TripResponse, DestinationResult } from "@/types/trip";
import { enrichDestinationWithConfidence } from "@/lib/trip-confidence";

export async function readTrip(user:{id:string},id:string,req?:NextRequest) {
  const preview=protectedId(id);
  if(preview && (!req || mode(req,user.id)!=="PREVIEW"))return NextResponse.json({error:"Trip unavailable"},{status:404,headers:{"Cache-Control":"private, no-store"}});
  const trip = await prisma.trip.findFirst({
    where: { id, ...tripScope(user.id) },
    include: {
      series:true,
      collaborators: { where: { userId: user.id }, select: { role: true } },
      input: true,
      destinations: {
        include: {
          destination: true,
          itineraryDays: {
            include: { items: { orderBy: { orderIndex: "asc" } } },
            orderBy: { dayNumber: "asc" },
          },
          budgetItems: true,
          accommodations: true,
          restaurants: true,
        },
        orderBy: { rank: "asc" },
      },
    },
  });

  if (!trip || !trip.input || preview && trip.userId!==user.id) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  // Map DB records back to the TripResponse shape the frontend expects
  const input = trip.input;
  const tripInput: TripResponse["input"] = {
    budget: input.budget,
    currency: input.currency,
    days: input.days,
    travelerType: input.travelerType as TripResponse["input"]["travelerType"],
    travelers: input.travelers,
    interests: input.interests,
    travelPace: input.travelPace as TripResponse["input"]["travelPace"],
    season: input.season as TripResponse["input"]["season"],
    departureCity: trip.userId === user.id ? input.departureCity : "",
    departureCountry: trip.userId === user.id ? input.departureCountry ?? undefined : undefined,
    destinationCountry: input.destinationCountry ?? undefined,
    flexibility: input.flexibility as TripResponse["input"]["flexibility"],
    dietaryNeeds: trip.userId === user.id ? input.dietaryNeeds : [],
    accessibility: trip.userId === user.id ? input.accessibility : [],
  };

  const destinations: DestinationResult[] = trip.destinations.map((td) => {
    const destination: DestinationResult = {
      destinationSlug: td.destinationSlug,
      name: td.destination.name,
      country: td.destination.country,
      continent: td.destination.continent,
      rank: td.rank,
      daysAllocated: td.daysAllocated,
      imageUrl: td.destination.imageUrl ?? undefined,
      scores: {
        tripFitScore: td.tripFitScore,
        budgetFitScore: td.budgetFitScore,
        travelEaseScore: td.travelEaseScore,
        interestMatchScore: td.interestMatchScore,
        groupCompatScore: td.groupCompatScore,
        confidenceScore: td.confidenceScore,
      },
      estimatedTotal: {
        min: td.estimatedTotalMin,
        realistic: td.estimatedTotalReal,
        premium: td.estimatedTotalPrem,
      },
      budgetBreakdown: td.budgetItems.map((bi) => ({
        category: bi.category as DestinationResult["budgetBreakdown"][number]["category"],
        label: bi.label,
        amount: {
          min: bi.amountMin,
          realistic: bi.amountRealistic,
          premium: bi.amountPremium,
        },
        currency: bi.currency,
        perDay: bi.perDay,
        notes: bi.notes ?? undefined,
      })),
      itinerary: td.itineraryDays.map((day) => ({
        id: day.id,
        dayNumber: day.dayNumber,
        date: day.date ?? undefined,
        note: day.note ?? undefined,
        theme: day.theme,
        summary: day.summary,
        items: day.items.map((item) => ({
          id: item.id,
          orderIndex: item.orderIndex,
          timeSlot: item.timeSlot,
          type: item.type as "activity" | "meal" | "transport" | "rest",
          title: item.title,
          description: item.description,
          location: item.location ?? undefined,
          estimatedCost: item.estimatedCost,
          duration: item.duration,

          tip: item.tip ?? undefined,
        })),
      })),
      accommodations: td.accommodations.filter(acc => !legacyVenue(acc.name, td.destination.name)).map((acc) => ({
        name: acc.name,
        type: acc.type as "hotel" | "hostel" | "airbnb" | "resort",
        pricePerNight: acc.pricePerNight,

        neighborhood: acc.neighborhood ?? undefined,
        whyRecommended: "Unverified suggestion. Check price and availability directly.",

      })),
      restaurants: td.restaurants.filter(r => !legacyVenue(r.name, td.destination.name)).map((r) => ({
        name: r.name,
        cuisine: r.cuisine,
        priceLevel: r.priceLevel as 1 | 2 | 3 | 4,
        meal: r.meal as "breakfast" | "lunch" | "dinner",
        whyRecommended: "Unverified suggestion. Check the menu and hours directly.",
        neighborhood: r.neighborhood ?? undefined,
      })),
      explanation: td.explanation,
      whyThisDestination: td.whyThisDestination,
    } as DestinationResult;

    return enrichDestinationWithConfidence({
      destination,
      input: tripInput,
      source: {
        name: td.destination.name,
        country: td.destination.country,
        continent: td.destination.continent,
        costIndex: td.destination.costIndex,
        safetyIndex: td.destination.safetyIndex,
        infrastructureIdx: td.destination.infrastructureIdx,
        bestMonths: td.destination.bestMonths,
        peakMonths: td.destination.peakMonths,
        knownFor: tripInput.interests,
        daysAllocated: td.daysAllocated,
      },
    });
  });

  const saved = trip.userId === user.id ? snapshot(trip.decisionSnapshot,trip.series?.id) : null;
  if(preview && (!saved || !trip.series || trip.decisionStale))return NextResponse.json({error:"Review this version."},{status:409});
  const insight=preview ? await reopen(prisma,user.id,saved!,trip.series!.id,id) : undefined;
  const response: TripResponse = {
    id: trip.id,
    sample: !!saved?.decision.lines.some(l=>l.example),
    version: trip.version,
    status: trip.status === "SAVED" ? "GENERATED" : (trip.status as TripResponse["status"]),
    input: saved?.input ?? tripInput,
    decision: trip.decisionStale ? undefined : insight?.hold && saved && !saved.decision.incomplete ? limited(saved,insight.next).decision : saved?.decision,
    estimateState: !saved ? "legacy" : trip.decisionStale ? "stale" : "saved",
    destinations,
    createdAt: trip.createdAt.toISOString(),
  };

  const view = planningView(response);
  return NextResponse.json({
    ...view,
    insight,
    // Derived advice can reveal the owner's party even after removing the raw inputs.
    destinations: trip.userId === user.id ? view.destinations : view.destinations.map(d => ({
      destinationSlug:d.destinationSlug, name:d.name, country:d.country, continent:d.continent,
      rank:d.rank, daysAllocated:d.daysAllocated, itinerary:d.itinerary,
      nepalWarnings:d.nepalWarnings, smartRewriteActions:[],
    })),
    // An itinerary collaboration never grants access to the owner's budget or party.
    input: trip.userId === user.id ? view.input : {
      days: input.days, destinationCountry: input.destinationCountry, season: input.season,
      departureCity:"", dietaryNeeds:[], accessibility:[], interests:[],
    },
    rights:trip.userId===user.id ? rights(await checkTripAccess(user.id),trip) : undefined,
    role: trip.userId === user.id ? "owner" : trip.collaborators[0]?.role,
    shared: trip.userId === user.id && !!trip.shareId,
  },preview?{headers:{"Cache-Control":"private, no-store"}}:undefined);
}
