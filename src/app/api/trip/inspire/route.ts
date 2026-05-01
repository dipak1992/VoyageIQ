import { NextRequest, NextResponse } from "next/server";
import { aiJsonRequest, AI_MODEL_FAST } from "@/lib/ai/client";
import { verifyToken } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 30;

interface InspireSuggestion {
  country: string;
  countryCode: string;
  city: string;
  emoji: string;
  whyPerfect: string;
  estimatedCost: number;
  confidenceScore: number;
  budgetStatus: "under_budget" | "slightly_over" | "too_expensive";
  bestMonth: string;
  visaComplexity: "low" | "medium" | "high";
  airportTransferSimplicity: "simple" | "moderate" | "hard";
  hiddenCostRisk: "low" | "medium" | "high";
  stressLevel: "low" | "medium" | "high";
  weatherRisk: "low" | "medium" | "high";
  watchOutFor: string;
  betterIf: string;
  activities: string[];
  bestFor: string;
}

export async function POST(req: NextRequest) {
  try {
    const { budget, days, month, travelerType, departureCity, passportCountry, quickRequest } = await req.json();

    // Get user from token (optional)
    let userId: string | null = null;
    const token = req.cookies.get("token")?.value;
    if (token) {
      const user = await verifyToken(token);
      if (user) userId = user.id;
    }

    // Rate limit: keep anonymous discovery useful without letting it become the main AI cost sink.
    const rateLimitKey =
      userId || req.headers.get("x-forwarded-for") || "anon";
    const rl = rateLimit(`inspire:${rateLimitKey}`, userId ? 5 : 2, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const systemPrompt = `You are SnapTrip's travel decision engine. Suggest 3 to 5 realistic destinations based on traveler criteria. Optimize for trips the user can actually take, not fantasy ideas. Consider departure city, realistic total cost, weather, visa friction, airport transfer simplicity, hidden costs, family/stress fit, and safety. Return ONLY a JSON array with 3 to 5 objects.`;

    const userPrompt = `Find cheapest realistic trip options for this request:
- Natural language request: ${quickRequest || "not provided"}
- Departure city: ${departureCity || "not provided"}
- Passport country: ${passportCountry || "United States"}
- Traveler type: ${travelerType || "solo"}
- Total budget: $${budget}
- Duration: ${days} days
- Travel month: ${month}

Each object must have:
- country: country name
- countryCode: 2-letter ISO code (lowercase)
- city: main city/area to visit
- emoji: country flag emoji
- whyPerfect: one practical sentence answering why this is realistic for these criteria
- estimatedCost: realistic total trip cost in USD (number; prefer under budget, but allow slightly over only if worth explaining)
- confidenceScore: integer 1-100 answering "can I realistically take this?"
- budgetStatus: one of "under_budget", "slightly_over", "too_expensive"
- bestMonth: best month or timing adjustment
- visaComplexity: one of "low", "medium", "high" for the provided passport
- airportTransferSimplicity: one of "simple", "moderate", "hard"
- hiddenCostRisk: one of "low", "medium", "high"
- stressLevel: one of "low", "medium", "high"
- weatherRisk: one of "low", "medium", "high"
- watchOutFor: one concrete warning about cost, weather, arrival, crowds, scams, or logistics
- betterIf: one concrete improvement such as dates, neighborhood, lodging comfort, airport transfer, or pace
- activities: array of exactly 4 short activity descriptions
- bestFor: what type of traveler this is best for

Return the JSON array.`;

    const suggestions = await aiJsonRequest<InspireSuggestion[]>(
      systemPrompt,
      userPrompt,
      { model: AI_MODEL_FAST, maxTokens: 1500 }
    );

    return NextResponse.json({ suggestions });
  } catch (error) {
    console.error("Inspire error:", error);
    return NextResponse.json(
      { error: "Failed to generate suggestions" },
      { status: 500 }
    );
  }
}
