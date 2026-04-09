import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, AI_MODEL_FAST } from "@/lib/ai/client";
// Trip limits checked during generation, not during image analysis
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
    // Allow anonymous access — Snap Mode detection is free for everyone
    let userId: string | null = null;
    const token = req.cookies.get("token")?.value;
    if (token) {
      const user = await verifyToken(token);
      if (user) userId = user.id;
    }

    // Rate limit by userId or IP
    const rateLimitKey = userId || req.headers.get("x-forwarded-for") || "anon";
    const rl = rateLimit(`snap:${rateLimitKey}`, 10, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("image") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No image provided" }, { status: 400 });
    }

    // Convert to base64
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64 = buffer.toString("base64");

    // Determine media type from file bytes (magic number) for reliability
    const validTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
    type ValidMediaType = typeof validTypes[number];

    function detectMediaType(buf: Buffer, mimeHint: string): ValidMediaType {
      // Check magic bytes
      if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
      if (buf[0] === 0xFF && buf[1] === 0xD8) return "image/jpeg";
      if (buf[0] === 0x47 && buf[1] === 0x49) return "image/gif";
      if (buf[0] === 0x52 && buf[1] === 0x49 && buf[8] === 0x57 && buf[9] === 0x45) return "image/webp";
      // Fall back to MIME hint if it's valid
      if (validTypes.includes(mimeHint as ValidMediaType)) return mimeHint as ValidMediaType;
      return "image/jpeg";
    }

    const mediaType = detectMediaType(buffer, file.type);

    // Validate it's actually an image we can process
    if (!base64 || base64.length < 100) {
      return NextResponse.json({ error: "Invalid image file. Please try a different photo." }, { status: 400 });
    }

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

    // Track snap usage for analytics (no gating)
    if (userId) {
      prisma.user.update({ where: { id: userId }, data: { snapTripsUsed: { increment: 1 } } }).catch(() => {});
    }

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
