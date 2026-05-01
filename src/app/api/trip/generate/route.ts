import { NextRequest, NextResponse } from "next/server";
import { tripInputSchema } from "@/lib/validators/trip-input";
import { runTripPipeline } from "@/lib/ai/pipeline";
import { generateMockTrip } from "@/lib/ai/mock";
import { verifyToken } from "@/lib/auth";
import { checkTripAccess, recordTripUsage } from "@/lib/trip-limits";
import { rateLimit } from "@/lib/rate-limit";
import { track, EVENTS } from "@/lib/analytics";
import { enrichDestinationsWithImages } from "@/lib/unsplash";

// Vercel Pro: allow up to 60s for AI generation
export const maxDuration = 60;
import { prisma } from "@/lib/prisma";
import { sendTripReadyEmail, sendFirstTripFollowupEmail } from "@/lib/email";
import { isNepalTrip } from "@/lib/nepal";
import type { TripResponse, DestinationResult } from "@/types/trip";

// Save trip to DB — awaited to ensure trip exists before response
async function saveTripToDb(
  tripId: string,
  userId: string | null,
  input: TripResponse["input"],
  destinations: DestinationResult[]
) {
  await prisma.trip
    .create({
      data: {
        id: tripId,
        userId,
        status: "GENERATED",
        version: 1,
        input: {
          create: {
            budget: input.budget,
            currency: input.currency,
            days: input.days,
            travelerType: input.travelerType,
            travelers: input.travelers,
            interests: input.interests,
            travelPace: input.travelPace,
            season: input.season,
            departureCity: input.departureCity,
            departureCountry: input.departureCountry ?? null,
            destinationCountry: input.destinationCountry ?? null,
            flexibility: input.flexibility,
            dietaryNeeds: input.dietaryNeeds,
            accessibility: input.accessibility,
          },
        },
        destinations: {
          create: destinations.map((dest) => ({
            rank: dest.rank,
            daysAllocated: dest.daysAllocated,
            tripFitScore: dest.scores.tripFitScore,
            budgetFitScore: dest.scores.budgetFitScore,
            travelEaseScore: dest.scores.travelEaseScore,
            interestMatchScore: dest.scores.interestMatchScore,
            groupCompatScore: dest.scores.groupCompatScore,
            confidenceScore: dest.scores.confidenceScore,
            estimatedTotalMin: dest.estimatedTotal.min,
            estimatedTotalReal: dest.estimatedTotal.realistic,
            estimatedTotalPrem: dest.estimatedTotal.premium,
            explanation: dest.explanation,
            whyThisDestination: dest.whyThisDestination,
            destination: {
              connectOrCreate: {
                where: { slug: dest.destinationSlug },
                create: {
                  slug: dest.destinationSlug,
                  name: dest.name,
                  country: dest.country,
                  continent: dest.continent,
                  imageUrl: dest.imageUrl ?? null,
                },
              },
            },
            itineraryDays: {
              create: dest.itinerary.map((day) => ({
                dayNumber: day.dayNumber,
                date: day.date ?? null,
                theme: day.theme,
                summary: day.summary,
                items: {
                  create: day.items.map((item) => ({
                    orderIndex: item.orderIndex,
                    timeSlot: item.timeSlot,
                    type: item.type,
                    title: item.title,
                    description: item.description,
                    location: item.location ?? null,
                    estimatedCost: item.estimatedCost,
                    duration: item.duration,
                    bookingUrl: item.bookingUrl ?? null,
                    tip: item.tip ?? null,
                  })),
                },
              })),
            },
            budgetItems: {
              create: dest.budgetBreakdown.map((bi) => ({
                category: bi.category,
                label: bi.label,
                amountMin: bi.amount.min,
                amountRealistic: bi.amount.realistic,
                amountPremium: bi.amount.premium,
                currency: bi.currency,
                perDay: bi.perDay,
                notes: bi.notes ?? null,
              })),
            },
            accommodations: {
              create: dest.accommodations.map((acc) => ({
                name: acc.name,
                type: acc.type,
                pricePerNight: acc.pricePerNight,
                rating: acc.rating ?? null,
                neighborhood: acc.neighborhood ?? null,
                whyRecommended: acc.whyRecommended,
                bookingUrl: acc.bookingUrl ?? null,
              })),
            },
            restaurants: {
              create: dest.restaurants.map((r) => ({
                name: r.name,
                cuisine: r.cuisine,
                priceLevel: r.priceLevel,
                meal: r.meal,
                whyRecommended: r.whyRecommended,
                neighborhood: r.neighborhood ?? null,
              })),
            },
          })),
        },
      },
    })
    .catch((err) => { console.error("DB save failed:", err); throw err; });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = tripInputSchema.safeParse(body.input);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Auth required — anonymous users must sign up first
    const token = req.cookies.get("token")?.value;
    if (!token) {
      return NextResponse.json(
        { error: "Create a free account to generate your trip plan.", upgradeRequired: true, authRequired: true },
        { status: 401 }
      );
    }

    const tokenUser = await verifyToken(token);
    if (!tokenUser) {
      return NextResponse.json(
        { error: "Session expired. Please sign in again.", authRequired: true },
        { status: 401 }
      );
    }

    const userId: string = tokenUser.id;

    // Rate limit: 10 trips per hour
    const rl = rateLimit(`generate:${userId}`, 10, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    // Nepal trips are always free — deterministic pipeline, zero AI cost
    const isNepal = isNepalTrip(input);

    // Check trip limits (skipped for Nepal)
    let isPro = false;
    const access = await checkTripAccess(userId);
    if (!access.canGenerate && !isNepal) {
      return NextResponse.json(
        { error: access.reason || "Trip limit reached. Upgrade to Pro for unlimited trips.", upgradeRequired: true },
        { status: 403 }
      );
    }
    isPro = access.isPremium;

    const useMock = !process.env.OPENAI_API_KEY || process.env.USE_MOCK === "true";

    let destinations: DestinationResult[];
    if (useMock) {
      destinations = generateMockTrip(input);
    } else {
      destinations = await runTripPipeline({ ...input, isPro } as typeof input & { isPro: boolean });
    }

    // Enrich with real landmark images
    destinations = await enrichDestinationsWithImages(destinations);

    // Generate a cuid-like ID for immediate response
    const tripId = `trip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const response: TripResponse = {
      id: tripId,
      version: 1,
      status: "GENERATED",
      input,
      destinations,
      createdAt: new Date().toISOString(),
    };

    // Save to DB before responding — ensures save/share work immediately
    try {
      await saveTripToDb(tripId, userId, input, destinations);
    } catch (err) {
      console.error("Trip DB save failed:", err);
      // Still return the trip to the user even if DB save fails
    }

    // Record trip usage + fire trip-ready email (non-blocking)
    // Nepal free trips don't count against monthly limit
    if (userId) {
      if (!isNepal || isPro) {
        recordTripUsage(userId).catch((err) =>
          console.error("Failed to record trip usage:", err)
        );
      }

      // Send trip-ready email + first-trip follow-up — fire & forget
      prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true, monthlyTripsUsed: true },
      })
        .then((u) => {
          if (!u?.email) return;
          const topDest = destinations[0];
          const destName = topDest?.name ?? input.specificDestination ?? input.destinationCountry ?? "your destination";
          const destCountry = topDest?.country ?? input.destinationCountry ?? destName;
          const isNepal = destCountry.toLowerCase().includes("nepal");
          const estBudget = topDest?.estimatedTotal?.realistic ?? input.budget;

          sendTripReadyEmail(
            u.email,
            u.name ?? "Traveler",
            tripId,
            destName,
            destCountry,
            input.days,
            estBudget,
            isNepal
          );

          // First trip ever → schedule a follow-up email in 2 days for retention
          if (access.tripsUsed === 0) {
            sendFirstTripFollowupEmail(
              u.email,
              u.name ?? "Traveler",
              tripId,
              destName,
              destCountry,
              input.days,
              estBudget
            );
          }
        })
        .catch(() => {});
    }

    track(EVENTS.TRIP_GENERATED, userId, { country: input.destinationCountry, days: input.days, budget: input.budget });

    return NextResponse.json(response);
  } catch (err) {
    console.error("Trip generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate trip" },
      { status: 500 }
    );
  }
}
