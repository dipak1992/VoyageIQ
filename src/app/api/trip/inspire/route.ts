import { environment } from "@/lib/environment";
import { z } from "zod";
import { hasNepalEvidence, nepalClarification } from "@/lib/nepal/identity";
import { NextRequest, NextResponse } from "next/server";
import { aiJsonRequest, AI_MODEL_FAST } from "@/lib/ai/client";
import { verifyToken } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 30;

const text = z.string().trim().min(1);
const level = z.enum(["low", "medium", "high"]);
const result = z.object({
  suggestions: z.array(z.object({
    country: text, countryCode: text.regex(/^[a-z]{2}$/i), city: text, emoji: text,
    whyPerfect: text, bestMonth: text,
    visaComplexity: level, airportTransferSimplicity: z.enum(["simple", "moderate", "hard"]),
    hiddenCostRisk: level, stressLevel: level, weatherRisk: level, watchOutFor: text,
    betterIf: text, activities: z.array(text).length(4), bestFor: text,
  })).min(3).max(5),
});

export async function POST(req: NextRequest) {
  try {
    if (environment().ai === "synthetic") {
      return NextResponse.json({ error: "Destination suggestions are disabled in this demo." }, { status: 503 });
    }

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

    const systemPrompt = `You are SnapTrip's travel decision engine. Suggest 3 to 5 realistic destinations based on traveler criteria. Optimize for trips the user can actually take, not fantasy ideas. Consider departure city, realistic total cost, weather, visa friction, airport transfer simplicity, hidden costs, family/stress fit, and safety. Return a JSON object with a suggestions array of 3 to 5 objects. Avoid affordability claims and guarantees.`;

    const userPrompt = `Suggest possible destinations for this request:
- Natural language request: ${quickRequest || "not provided"}
- Departure city: ${departureCity || "not provided"}
- Passport country: ${passportCountry || "not provided"}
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
- Do not claim affordability or quote prices. The planner separately checks costs.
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

Return {"suggestions": [...]} as JSON.`;

    if (hasNepalEvidence(quickRequest)) return NextResponse.json({ error: nepalClarification }, { status: 422 });
    const response = await aiJsonRequest<unknown>(
      systemPrompt,
      userPrompt,
      { model: AI_MODEL_FAST, maxTokens: 1500 }
    );

    const { suggestions } = result.parse(response);
    const alternatives = suggestions.filter(d => !hasNepalEvidence(d.city, d.country, d.countryCode,
      d.whyPerfect, d.betterIf, ...d.activities));
    if (!alternatives.length) return NextResponse.json({ error: nepalClarification }, { status: 422 });
    return NextResponse.json({ suggestions: alternatives });
  } catch {
    console.error("Inspire error");
    return NextResponse.json(
      { error: "Could not generate suggestions. Please retry." },
      { status: 500 }
    );
  }
}
