import type { Snapshot } from "./decision/snapshot";
import type { Prisma } from "@/generated/prisma/client";

export async function cloneTrip(prisma: Prisma.TransactionClient, tripId: string, userId: string,
  change?: { snapshot: Snapshot; route?: string[]; shiftDates?:boolean; updatedAt: number; seriesId:string; version:number; previewId?:string }) {
  // Fetch full trip with all nested data
  const original = await prisma.trip.findUnique({
    where: { id: tripId, userId: userId },
    include: {
      input: true,
      destinations: {
        orderBy:{rank:"asc"},
        include: {
          itineraryDays: { orderBy: { dayNumber:"asc" }, include: { items: true } },
          budgetItems: true,
          accommodations: true,
          restaurants: true,
        },
      },
    },
  });

  if (!original?.input || (change && (original.decisionStale || original.updatedAt.getTime() !== change.updatedAt))) return null;

  if (original.seriesId?.startsWith("check-st4b-") && !change?.previewId) return null;
  const saved = change?.snapshot ?? original.decisionSnapshot;
  const updated = change?.snapshot.input;
  const ordered = change?.route?.map(slug => original.destinations.find(s => s.destinationSlug === slug)!) ?? original.destinations;
  let ordinal = 0;
  function shiftedDay() {
    const dayNumber = ++ordinal;
    const date = updated?.departureDate ? new Date(updated.departureDate + "T00:00:00Z") : undefined;
    if (date) date.setUTCDate(date.getUTCDate() + dayNumber - 1);
    return {dayNumber, date: date?.toISOString().slice(0,10) ?? null};
  }
  // A duplicate is its own budget check, never a generated plan or an entitlement transfer.
  const checkId = !change && original.seriesId?.startsWith("check-")
    ? (original.seriesId.startsWith("check-example-") ? "check-example-" : "check-") + crypto.randomUUID()
    : undefined;
  if (checkId) await prisma.tripSeries.create({data: {id:checkId, userId, headId:checkId}});
  const newTrip = await prisma.trip.create({
    data: {
      id: change?.previewId ?? checkId,
      userId: userId,
      status: "GENERATED",
      version: change?.version ?? 1,
      seriesId: change?.seriesId ?? checkId,
      decisionSnapshot: saved ? JSON.parse(JSON.stringify(saved)) : undefined,
      decisionStale: original.decisionStale,
      parentId: checkId ? null : original.id,
      input: {
        create: {
          budget: change ? Math.round(change.snapshot.input.budget) : original.input.budget,
          currency: original.input.currency,
          days: original.input.days,
          travelerType: updated?.travelerType ?? original.input.travelerType,
          travelers: updated?.travelers ?? original.input.travelers,
          interests: original.input.interests,
          travelPace: original.input.travelPace,
          season: updated?.season ?? original.input.season,
          departureCity: updated?.departureCity ?? original.input.departureCity,
          departureCountry: updated ? updated.departureCountry ?? null : original.input.departureCountry,
          destinationCountry: original.input.destinationCountry,
          flexibility: original.input.flexibility,
          dietaryNeeds: original.input.dietaryNeeds,
          accessibility: original.input.accessibility,
        },
      },
      destinations: {
        create: ordered.map((dest, index) => ({
          destinationSlug: dest.destinationSlug,
          rank: change?.route ? index + 1 : dest.rank,
          daysAllocated: dest.daysAllocated,
          tripFitScore: dest.tripFitScore,
          budgetFitScore: dest.budgetFitScore,
          travelEaseScore: dest.travelEaseScore,
          interestMatchScore: dest.interestMatchScore,
          groupCompatScore: dest.groupCompatScore,
          confidenceScore: dest.confidenceScore,
          estimatedTotalMin: dest.estimatedTotalMin,
          estimatedTotalReal: dest.estimatedTotalReal,
          estimatedTotalPrem: dest.estimatedTotalPrem,
          explanation: dest.explanation,
          whyThisDestination: dest.whyThisDestination,
          itineraryDays: {
            create: dest.itineraryDays.map((day) => ({
              ...(change?.route || change?.shiftDates ? shiftedDay() : { dayNumber: day.dayNumber, date: day.date }),
              theme: day.theme,
              note: day.note,
              summary: day.summary,
              items: {
                create: day.items.map((item) => ({
                  orderIndex: item.orderIndex,
                  timeSlot: item.timeSlot,
                  type: item.type,
                  title: item.title,
                  description: item.description,
                  location: item.location,
                  estimatedCost: item.estimatedCost,
                  duration: item.duration,
                  bookingUrl: item.bookingUrl,
                  tip: item.tip,
                })),
              },
            })),
          },
          budgetItems: {
            create: dest.budgetItems.map((bi) => ({
              category: bi.category,
              label: bi.label,
              amountMin: bi.amountMin,
              amountRealistic: bi.amountRealistic,
              amountPremium: bi.amountPremium,
              currency: bi.currency,
              perDay: bi.perDay,
              notes: bi.notes,
            })),
          },
          accommodations: {
            create: dest.accommodations.map((acc) => ({
              name: acc.name,
              type: acc.type,
              pricePerNight: acc.pricePerNight,
              rating: acc.rating,
              neighborhood: acc.neighborhood,
              whyRecommended: acc.whyRecommended,
              bookingUrl: acc.bookingUrl,
            })),
          },
          restaurants: {
            create: dest.restaurants.map((r) => ({
              name: r.name,
              cuisine: r.cuisine,
              priceLevel: r.priceLevel,
              meal: r.meal,
              whyRecommended: r.whyRecommended,
              neighborhood: r.neighborhood,
            })),
          },
        })),
      },
    },
  });

  // Auto-save to user's saved trips
  await prisma.savedTrip.create({
    data: { userId: userId, tripId: newTrip.id },
  });

  return newTrip;
}
