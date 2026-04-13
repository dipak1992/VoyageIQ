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
  activities: string[];
  bestFor: string;
}

export async function POST(req: NextRequest) {
  try {
    const { budget, days, month, travelerType } = await req.json();

    // Get user from token (optional)
    let userId: string | null = null;
    const token = req.cookies.get("token")?.value;
    if (token) {
      const user = await verifyToken(token);
      if (user) userId = user.id;
    }

    // Rate limit: 5 inspire requests per hour
    const rateLimitKey =
      userId || req.headers.get("x-forwarded-for") || "anon";
    const rl = rateLimit(`inspire:${rateLimitKey}`, 5, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const systemPrompt = `You are an expert travel advisor. Suggest exactly 3 diverse travel destinations based on traveler criteria. Choose destinations across different continents when possible. Consider weather, affordability, and safety for the given month. Return ONLY a JSON array with exactly 3 objects.`;

    const userPrompt = `Suggest 3 travel destinations for a ${travelerType || "solo"} traveler with a total budget of $${budget} for ${days} days in ${month}.

Each object must have:
- country: country name
- countryCode: 2-letter ISO code (lowercase)
- city: main city/area to visit
- emoji: country flag emoji
- whyPerfect: one compelling sentence why this is perfect for these criteria
- estimatedCost: estimated total trip cost in USD (number, must be within budget)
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
