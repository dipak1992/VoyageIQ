import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, AI_MODEL_FAST } from "@/lib/ai/client";
import { checkTripAccess, recordTripUsage } from "@/lib/trip-limits";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

interface ImageAnalysis {
  location: {
    city: string;
    country: string;
    neighborhood?: string;
    landmark?: string;
  };
  activities: string[];
  vibe: string;
  bestFor: string;
  suggestedDays: number;
  suggestedBudgetPerDay: number;
  suggestedInterests: string[];
  suggestedPace: string;
  suggestedSeason: string;
  description: string;
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get("token")?.value;
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const user = await verifyToken(token);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Check snap trip access: 1 free for everyone, unlimited for Pro
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { isPremium: true, plan: true, planExpiresAt: true, snapTripsUsed: true },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Rate limit: 5 per hour
    const rl = rateLimit(`snap:${user.id}`, 5, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const now = new Date();
    const isPro = (dbUser.plan === "pro" && (!dbUser.planExpiresAt || dbUser.planExpiresAt > now)) || dbUser.isPremium;

    if (!isPro && dbUser.snapTripsUsed >= 1) {
      return NextResponse.json(
        { error: "You've used your free Snap Trip. Upgrade to Pro for unlimited Snap Trips.", upgradeRequired: true },
        { status: 403 }
      );
    }

    // Check general trip limits
    const access = await checkTripAccess(user.id);
    if (!access.canGenerate) {
      return NextResponse.json(
        { error: access.reason || "Trip limit reached", upgradeRequired: true },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("image") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No image provided" }, { status: 400 });
    }

    // Convert to base64
    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");

    // Determine media type
    let mediaType: "image/jpeg" | "image/png" | "image/gif" | "image/webp" = "image/jpeg";
    if (file.type === "image/png") mediaType = "image/png";
    else if (file.type === "image/gif") mediaType = "image/gif";
    else if (file.type === "image/webp") mediaType = "image/webp";

    // Step 1: Analyze image with Claude Vision
    const analysisResponse = await anthropic.messages.create({
      model: AI_MODEL_FAST,
      max_tokens: 1024,
      system: `You are a travel expert AI. Analyze travel photos/screenshots and extract location and trip planning details. Return ONLY valid JSON, no markdown.`,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data: base64 },
            },
            {
              type: "text",
              text: `Analyze this travel image/screenshot. Identify the location, activities shown, and vibe. Return JSON:
{
  "location": { "city": "City Name", "country": "Country", "neighborhood": "Area if visible", "landmark": "Landmark if visible" },
  "activities": ["activity1", "activity2", "activity3"],
  "vibe": "relaxed/adventurous/cultural/romantic/family-friendly/nightlife",
  "bestFor": "solo/couple/family/friends",
  "suggestedDays": 4,
  "suggestedBudgetPerDay": 150,
  "suggestedInterests": ["culture", "food", "nature"],
  "suggestedPace": "relaxed/moderate/packed",
  "suggestedSeason": "spring/summer/fall/winter",
  "description": "2-3 sentence description of what you see and why it's a great travel destination"
}

If you can't identify the exact location, make your best guess based on visual clues (architecture, signs, landscape, vegetation, etc). Always return valid JSON.`,
            },
          ],
        },
      ],
    });

    const analysisText = analysisResponse.content[0].type === "text" ? analysisResponse.content[0].text : "";
    const jsonMatch = analysisText.match(/```(?:json)?\s*([\s\S]*?)```/) ?? [null, analysisText];
    const jsonStr = jsonMatch[1]?.trim() ?? analysisText.trim();

    let analysis: ImageAnalysis;
    try {
      analysis = JSON.parse(jsonStr);
    } catch {
      return NextResponse.json(
        { error: "Could not identify a travel destination in this image. Try a clearer photo." },
        { status: 422 }
      );
    }

    // Validate we got a location
    if (!analysis.location?.city || !analysis.location?.country) {
      return NextResponse.json(
        { error: "Could not identify a location in this image. Try a screenshot with a recognizable landmark or city." },
        { status: 422 }
      );
    }

    // Record usage (snap counter + general trip usage)
    prisma.user.update({ where: { id: user.id }, data: { snapTripsUsed: { increment: 1 } } }).catch(() => {});
    recordTripUsage(user.id).catch(() => {});

    return NextResponse.json({
      analysis,
      prefill: {
        destinationCountry: analysis.location.country,
        days: analysis.suggestedDays || 4,
        budget: (analysis.suggestedBudgetPerDay || 150) * (analysis.suggestedDays || 4),
        travelerType: analysis.bestFor === "couple" ? "couple" : analysis.bestFor === "family" ? "family" : analysis.bestFor === "friends" ? "friends" : "solo",
        interests: analysis.suggestedInterests || ["culture", "food"],
        travelPace: analysis.suggestedPace || "moderate",
        season: analysis.suggestedSeason || "summer",
      },
    });
  } catch (err) {
    console.error("Image analysis error:", err);
    return NextResponse.json({ error: "Failed to analyze image" }, { status: 500 });
  }
}
