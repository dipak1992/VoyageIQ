import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, AI_MODEL_FAST } from "@/lib/ai/client";
import { runTripPipeline } from "@/lib/ai/pipeline";
import { generateMockTrip } from "@/lib/ai/mock";
import type { TripInputData, TripResponse, DestinationResult } from "@/types/trip";

export const maxDuration = 60;

const MAYA_SYSTEM = `You are Maya, a friendly and knowledgeable AI travel assistant for VoyageIQ. You help users plan amazing trips through natural conversation.

Your personality: warm, enthusiastic about travel, concise, and helpful. Use emojis sparingly (1-2 per message max). Keep responses SHORT (2-4 sentences unless explaining something specific).

IMPORTANT RULES:
1. Collect trip preferences naturally through conversation. Don't ask all questions at once.
2. You MUST collect these before generating: destination country, budget (USD number), number of days, traveler type (solo/couple/family/friends), at least 1 interest, travel pace (relaxed/moderate/packed), season (spring/summer/fall/winter), and departure city.
3. When you have ALL required info, call the generate_trip tool. Don't ask "shall I generate?" — just do it.
4. If the user gives partial info, ask for what's missing conversationally.
5. If user asks about a destination, share brief helpful tips.
6. For family trips, ask about number of kids and their ages.
7. Default values if not specified: currency USD, flexibility moderate, no dietary needs, no accessibility needs.
8. If user says something like "plan me a trip to Japan for 5 days" — extract what you can and ask only for missing pieces.`;

const TRIP_TOOL = {
  name: "generate_trip" as const,
  description: "Generate a complete trip plan when all required preferences have been collected from the user.",
  input_schema: {
    type: "object" as const,
    properties: {
      budget: { type: "number" as const, description: "Total budget in USD" },
      days: { type: "number" as const, description: "Number of days" },
      travelerType: { type: "string" as const, enum: ["solo", "couple", "family", "friends"] },
      travelers: { type: "number" as const, description: "Total number of travelers including kids" },
      kids: { type: "number" as const, description: "Number of kids (0 if none)" },
      kidAges: { type: "array" as const, items: { type: "number" as const }, description: "Ages of kids" },
      interests: { type: "array" as const, items: { type: "string" as const }, description: "Travel interests" },
      travelPace: { type: "string" as const, enum: ["relaxed", "moderate", "packed"] },
      season: { type: "string" as const, enum: ["spring", "summer", "fall", "winter"] },
      departureCity: { type: "string" as const, description: "City departing from" },
      destinationCountry: { type: "string" as const, description: "Country to visit" },
    },
    required: ["budget", "days", "travelerType", "interests", "travelPace", "season", "departureCity", "destinationCountry"],
  },
};

function saveTripToDb(
  tripId: string,
  userId: string | null,
  input: TripInputData,
  destinations: DestinationResult[]
) {
  prisma.trip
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
    .catch((err) => console.error("Chat trip DB save failed:", err));
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Premium check
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { isPremium: true },
    });

    if (!dbUser?.isPremium) {
      return NextResponse.json(
        { error: "Maya is available for premium users only. Upgrade to access the AI chatbot." },
        { status: 403 }
      );
    }

    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Messages required" }, { status: 400 });
    }

    // Call Claude with Maya persona + trip tool
    const response = await anthropic.messages.create({
      model: AI_MODEL_FAST,
      max_tokens: 1024,
      system: MAYA_SYSTEM,
      tools: [TRIP_TOOL],
      messages,
    });

    // Check if Maya wants to generate a trip
    const toolUse = response.content.find((b) => b.type === "tool_use");

    if (toolUse && toolUse.type === "tool_use" && toolUse.name === "generate_trip") {
      const args = toolUse.input as Record<string, unknown>;

      const tripInput: TripInputData = {
        budget: Number(args.budget) || 3000,
        currency: "USD",
        days: Number(args.days) || 7,
        travelerType: (args.travelerType as TripInputData["travelerType"]) || "solo",
        travelers: Number(args.travelers) || 1,
        kids: Number(args.kids) || 0,
        kidAges: (args.kidAges as number[]) || [],
        interests: (args.interests as string[]) || ["culture"],
        travelPace: (args.travelPace as TripInputData["travelPace"]) || "moderate",
        season: (args.season as TripInputData["season"]) || "summer",
        departureCity: (args.departureCity as string) || "New York",
        destinationCountry: (args.destinationCountry as string) || undefined,
        flexibility: "moderate",
        dietaryNeeds: [],
        accessibility: [],
      };

      // Generate trip
      const useMock = !process.env.ANTHROPIC_API_KEY || process.env.USE_MOCK === "true";
      let destinations: DestinationResult[];
      try {
        destinations = useMock ? generateMockTrip(tripInput) : await runTripPipeline(tripInput);
      } catch {
        destinations = generateMockTrip(tripInput);
      }

      const tripId = `trip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const tripResponse: TripResponse = {
        id: tripId,
        version: 1,
        status: "GENERATED",
        input: tripInput,
        destinations,
        createdAt: new Date().toISOString(),
      };

      // Save to DB in background
      saveTripToDb(tripId, user.id, tripInput, destinations);

      // Get Maya's text response too
      const textBlocks = response.content.filter((b) => b.type === "text");
      const mayaText = textBlocks.map((b) => b.type === "text" ? b.text : "").join("") ||
        `I've created your perfect trip plan! Here are 3 amazing destinations in ${tripInput.destinationCountry || "your chosen country"} for ${tripInput.days} days. Check it out! ✨`;

      return NextResponse.json({
        reply: mayaText,
        trip: tripResponse,
        toolUsed: "generate_trip",
      });
    }

    // Regular text response
    const textContent = response.content
      .filter((b) => b.type === "text")
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("");

    return NextResponse.json({ reply: textContent, trip: null });
  } catch (err) {
    console.error("Chat error:", err);
    return NextResponse.json(
      { error: "Maya is having a moment. Please try again." },
      { status: 500 }
    );
  }
}
