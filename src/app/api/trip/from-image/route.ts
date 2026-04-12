import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, AI_MODEL } from "@/lib/ai/client";
import { rateLimit } from "@/lib/rate-limit";
import Exifr from "exifr";

export const maxDuration = 60;

// Cost-of-living calibration per region (USD/day budget baseline)
const BUDGET_CALIBRATION: Record<string, number> = {
  // Budget destinations
  nepal: 45, vietnam: 55, cambodia: 50, indonesia: 60, india: 50,
  myanmar: 50, laos: 45, bangladesh: 40, pakistan: 45, ethiopia: 40,
  // Mid-range
  thailand: 80, malaysia: 70, morocco: 75, jordan: 90, turkey: 85,
  mexico: 90, colombia: 80, peru: 75, portugal: 110, spain: 120,
  greece: 110, czech: 100, poland: 85, hungary: 90, croatia: 110,
  "south africa": 85,
  // Premium
  japan: 160, south_korea: 140, singapore: 200, australia: 220,
  "new zealand": 200, france: 200, germany: 170, italy: 160,
  uk: 200, switzerland: 280, norway: 250, sweden: 220, denmark: 230,
  iceland: 260, uae: 200, usa: 200, canada: 180,
};

function getBaseBudget(country: string, days: number): number {
  const key = country.toLowerCase().replace(/\s+/g, "_");
  const daily = BUDGET_CALIBRATION[key] ?? BUDGET_CALIBRATION[country.toLowerCase()] ?? 150;
  return daily * days;
}

// ── GPS helpers ────────────────────────────────────────────

interface GpsLocation {
  city: string;
  country: string;
  neighborhood?: string;
  region?: string;
  lat: number;
  lng: number;
}

async function extractGps(buffer: Buffer): Promise<{ lat: number; lng: number } | null> {
  try {
    const gps = await Exifr.gps(buffer);
    if (gps?.latitude && gps?.longitude) {
      return { lat: gps.latitude, lng: gps.longitude };
    }
    return null;
  } catch {
    return null;
  }
}

async function reverseGeocode(lat: number, lng: number): Promise<GpsLocation | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1&zoom=14`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "SnapTrip/1.0 (snaptripai.com)",
        "Accept-Language": "en",
      },
      signal: AbortSignal.timeout(4000), // 4s timeout, don't block if slow
    });
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address;
    if (!addr) return null;

    const city =
      addr.city || addr.town || addr.village || addr.municipality ||
      addr.county || addr.state_district || addr.state || "";
    const country = addr.country || "";
    if (!city || !country) return null;

    return {
      city,
      country,
      neighborhood: addr.suburb || addr.neighbourhood || addr.quarter || undefined,
      region: addr.state || addr.region || undefined,
      lat,
      lng,
    };
  } catch {
    return null;
  }
}

export interface ImageAnalysis {
  imageType: "real_photo" | "screenshot" | "ai_generated" | "illustration" | "map";
  confidence: "high" | "medium" | "low";
  detectedText: string[];          // text found in image — captions, geotags, hashtags, signs
  location: {
    city: string;
    country: string;
    neighborhood?: string;
    landmark?: string;
    region?: string;               // e.g. "Himalayan region", "Amalfi Coast"
  };
  altLocations?: {                 // alternative possibilities when confidence < high
    city: string;
    country: string;
    reason: string;
  }[];
  activities: string[];
  vibe: string;
  bestFor: string;
  suggestedDays: number;
  suggestedBudgetPerDay: number;
  suggestedInterests: string[];
  suggestedPace: string;
  suggestedSeason: string;
  description: string;
  visualClues: string[];          // what visual evidence was used for detection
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

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64 = buffer.toString("base64");

    const validTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
    type ValidMediaType = typeof validTypes[number];

    function detectMediaType(buf: Buffer, mimeHint: string): ValidMediaType {
      if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
      if (buf[0] === 0xFF && buf[1] === 0xD8) return "image/jpeg";
      if (buf[0] === 0x47 && buf[1] === 0x49) return "image/gif";
      if (buf[0] === 0x52 && buf[1] === 0x49 && buf[8] === 0x57 && buf[9] === 0x45) return "image/webp";
      if (validTypes.includes(mimeHint as ValidMediaType)) return mimeHint as ValidMediaType;
      return "image/jpeg";
    }

    const mediaType = detectMediaType(buffer, file.type);

    if (!base64 || base64.length < 100) {
      return NextResponse.json({ error: "Invalid image file. Please try a different photo." }, { status: 400 });
    }

    // ── GPS extraction (parallel with base64 — no extra latency) ──────────
    const gpsCoords = await extractGps(buffer);
    const gpsLocation = gpsCoords ? await reverseGeocode(gpsCoords.lat, gpsCoords.lng) : null;

    // GPS context injected into Claude prompt when available
    const gpsContext = gpsLocation
      ? `CONFIRMED GPS DATA: This photo was taken at coordinates ${gpsCoords!.lat.toFixed(5)}, ${gpsCoords!.lng.toFixed(5)}.
Reverse geocoding confirms: ${gpsLocation.city}, ${gpsLocation.country}${gpsLocation.neighborhood ? ` (${gpsLocation.neighborhood})` : ""}${gpsLocation.region ? `, ${gpsLocation.region}` : ""}.
Use this as ground truth for location fields — do NOT override it with visual guesses.
Focus your analysis on: activities, vibe, interests, suggested days, season, pace, and a vivid description.`
      : `No GPS data available. Identify the location from visual content and any text in the image.`;

    // ── Smart Vision Analysis ──────────────────────────────────────────────
    const analysisResponse = await anthropic.messages.create({
      model: AI_MODEL,
      max_tokens: 1500,
      system: `You are an expert travel destination analyst with deep knowledge of global geography, landmarks, architecture, cuisine, and travel culture. You analyze images to identify travel destinations with high accuracy.

Your analysis process:
1. FIRST scan ALL visible text (geotags, captions, hashtags, location pins, signs, watermarks, UI overlays, subtitles) — text is always more reliable than visual inference
2. THEN analyze visual content (architecture style, landscape, vegetation, climate, people, clothing, food, vehicles, signage language)
3. CLASSIFY the image type — this changes your approach
4. SYNTHESIZE all evidence to determine location with a confidence level

Image type handling:
- real_photo: use both text and visual clues
- screenshot (TikTok/Instagram/Pinterest/Google Maps): PRIORITIZE any visible text, geotags, UI elements
- ai_generated (Midjourney/DALL-E/Stable Diffusion style): identify the REAL-WORLD inspiration/aesthetic, note it's AI-generated
- illustration/map: extract any labeled locations
- If unsure of type, classify as real_photo

For AI-generated images: still identify the destination aesthetic (e.g., "Japanese cherry blossom aesthetic → Kyoto, Japan") but note imageType as "ai_generated".

Always return ONLY valid JSON, no markdown fences.`,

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
              text: `${gpsContext}

Analyze this image for travel destination planning. Be specific and intelligent.

Return this exact JSON structure:
{
  "imageType": "real_photo" | "screenshot" | "ai_generated" | "illustration" | "map",
  "confidence": "high" | "medium" | "low",
  "detectedText": ["any text you can read in the image — captions, hashtags, location tags, signs, UI text"],
  "location": {
    "city": "Most specific city or town name",
    "country": "Country name",
    "neighborhood": "Neighborhood, district, or area if identifiable",
    "landmark": "Specific landmark, attraction, or place name if visible",
    "region": "Broader region if relevant (e.g. 'Amalfi Coast', 'Himalayan region', 'French Riviera')"
  },
  "altLocations": [
    { "city": "Alternative city", "country": "Country", "reason": "Why this could also be a match" }
  ],
  "activities": ["specific activity 1", "specific activity 2", "specific activity 3", "specific activity 4"],
  "vibe": "one of: adventurous/relaxed/cultural/romantic/spiritual/family-friendly/nightlife/wellness/nature/urban",
  "bestFor": "one of: solo/couple/family/friends/adventure-seekers/culture-lovers",
  "suggestedDays": 5,
  "suggestedBudgetPerDay": 120,
  "suggestedInterests": ["specific interest derived from image", "another interest", "third interest"],
  "suggestedPace": "relaxed" | "moderate" | "packed",
  "suggestedSeason": "spring" | "summer" | "fall" | "winter",
  "description": "2-3 vivid sentences describing what you see and why someone would want to go there",
  "visualClues": ["clue that helped identify this location", "another clue"]
}

Rules:
- detectedText: read EVERY word visible — geotags like '📍 Kathmandu, Nepal', hashtags like '#everestbasecamp', captions, any text
- activities: be SPECIFIC to what's visible (e.g. 'Everest Base Camp trekking' not just 'hiking'; 'gondola ride' not just 'boat trip')
- suggestedInterests: derive from image content (temple photo → 'temple hopping', 'buddhism', 'architecture'; ski photo → 'skiing', 'winter sports', 'mountain views')
- suggestedBudgetPerDay: use real cost-of-living data (Nepal ~$45/day, Tokyo ~$160/day, Paris ~$200/day, Bali ~$60/day)
- confidence high: you are 90%+ certain of city AND country
- confidence medium: you are fairly sure of country, somewhat sure of city
- confidence low: you can only identify region or country
- altLocations: only include when confidence is medium or low, max 2 alternatives
- For AI-generated images: still pick the closest real-world destination the aesthetic resembles`,
            },
          ],
        },
      ],
    });

    const analysisText = analysisResponse.content[0].type === "text" ? analysisResponse.content[0].text : "";

    // Robust JSON extraction — handles markdown fences, preamble text, trailing text
    function extractJson(text: string): string {
      // 1. Try markdown code fence first
      const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (fenceMatch?.[1]) return fenceMatch[1].trim();
      // 2. Try to find the outermost { ... } object
      const start = text.indexOf("{");
      const end = text.lastIndexOf("}");
      if (start !== -1 && end !== -1 && end > start) return text.slice(start, end + 1).trim();
      // 3. Fallback — return as-is
      return text.trim();
    }

    const jsonStr = extractJson(analysisText);

    let analysis: ImageAnalysis;
    try {
      analysis = JSON.parse(jsonStr);
    } catch {
      console.error("JSON parse failed. Raw response:", analysisText.slice(0, 500));
      return NextResponse.json(
        { error: "Could not identify a travel destination in this image. Try a clearer photo or a travel screenshot." },
        { status: 422 }
      );
    }

    // Validate we got a location
    if (!analysis.location?.country) {
      return NextResponse.json(
        { error: "Could not identify a location in this image. Try a photo with a recognizable landmark, city, or a social media screenshot with a location tag." },
        { status: 422 }
      );
    }

    // GPS override — if we have confirmed GPS data, trust it over Claude's visual guess
    if (gpsLocation) {
      analysis.location.city = gpsLocation.city;
      analysis.location.country = gpsLocation.country;
      analysis.location.neighborhood = gpsLocation.neighborhood ?? analysis.location.neighborhood;
      analysis.location.region = gpsLocation.region ?? analysis.location.region;
      analysis.confidence = "high"; // GPS = always high confidence
      analysis.altLocations = [];   // no alternatives needed
    }

    // Fill in city if missing
    if (!analysis.location.city) {
      analysis.location.city = analysis.location.country;
    }

    // Use cost-of-living calibrated budget (override AI guess with real data)
    const calibratedDailyBudget = BUDGET_CALIBRATION[analysis.location.country.toLowerCase()] ?? analysis.suggestedBudgetPerDay ?? 150;
    const days = analysis.suggestedDays || 5;
    const totalBudget = getBaseBudget(analysis.location.country, days);

    // Build the specific destination string — use most specific info available
    const specificDestination = [
      analysis.location.landmark,
      analysis.location.neighborhood,
      analysis.location.city,
    ].filter(Boolean).join(", ");

    // Track snap usage
    if (userId) {
      prisma.user.update({ where: { id: userId }, data: { snapTripsUsed: { increment: 1 } } }).catch(() => {});
    }

    return NextResponse.json({
      analysis,
      gpsConfirmed: !!gpsLocation,
      gpsCoords: gpsLocation ? { lat: gpsCoords!.lat, lng: gpsCoords!.lng } : null,
      prefill: {
        destinationCountry: analysis.location.country,
        specificDestination,                          // city + landmark, not just country
        days,
        budget: totalBudget,
        dailyBudget: calibratedDailyBudget,
        travelerType:
          analysis.bestFor === "couple" ? "couple" :
          analysis.bestFor === "family" ? "family" :
          analysis.bestFor === "friends" ? "friends" : "solo",
        interests: analysis.suggestedInterests?.length ? analysis.suggestedInterests : ["culture", "food"],
        travelPace: analysis.suggestedPace || "moderate",
        season: analysis.suggestedSeason || "summer",
      },
    });
  } catch (err) {
    console.error("Image analysis error:", err);
    return NextResponse.json({ error: "Failed to analyze image" }, { status: 500 });
  }
}
