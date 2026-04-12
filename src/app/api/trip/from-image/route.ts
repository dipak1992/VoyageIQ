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
      signal: AbortSignal.timeout(4000),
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
  detectedText: string[];
  location: {
    city: string;
    country: string;
    neighborhood?: string;
    landmark?: string;
    region?: string;
  };
  altLocations?: {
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
  visualClues: string[];
  // Rejection fields — set when image is NOT a usable travel photo
  rejected?: boolean;
  rejectionReason?: "ai_generated" | "not_travel" | "too_blurry" | "no_destination";
  detectedContent?: string;  // what the AI DID see (e.g. "a cat on a couch")
}

// ── Robust JSON extraction ─────────────────────────────────
function extractJson(text: string): string {
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch?.[1]) return fenceMatch[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) return text.slice(start, end + 1).trim();
  return text.trim();
}

// ── Validate location isn't garbage ────────────────────────
const REJECT_WORDS = /unknown|unidentified|unrecognized|generic|uncertain|not sure|cannot identify|unable to determine|n\/a|none/i;
function isGarbageLocation(city: string, country: string): boolean {
  return REJECT_WORDS.test(city) || REJECT_WORDS.test(country) || city.length < 2 || country.length < 2;
}

// ── Creative error messages ────────────────────────────────
const REJECTION_MESSAGES: Record<string, string> = {
  ai_generated: "Beautiful art! 🎨 But our AI needs real-world destinations to plan your trip. Try a photo from your camera roll, Instagram, or a TikTok travel video — screenshots with location tags work best!",
  not_travel: "We couldn't spot a travel destination in this image. Try a photo with a recognizable landmark, city skyline, beach, or mountain — or a social media screenshot with a 📍 location tag.",
  too_blurry: "This image is too blurry for our AI to read clearly. Try a sharper photo or a screenshot from Instagram, TikTok, or Pinterest.",
  no_destination: "We see something interesting but couldn't pin it to a specific destination. Pro tip: screenshots with geotags (📍 Paris, France) work like magic! Try one of those.",
};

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

    // ── GPS extraction ────────────────────────────────────────────
    const gpsCoords = await extractGps(buffer);
    const gpsLocation = gpsCoords ? await reverseGeocode(gpsCoords.lat, gpsCoords.lng) : null;

    const gpsContext = gpsLocation
      ? `CONFIRMED GPS DATA: This photo was taken at coordinates ${gpsCoords!.lat.toFixed(5)}, ${gpsCoords!.lng.toFixed(5)}.
Reverse geocoding confirms: ${gpsLocation.city}, ${gpsLocation.country}${gpsLocation.neighborhood ? ` (${gpsLocation.neighborhood})` : ""}${gpsLocation.region ? `, ${gpsLocation.region}` : ""}.
Use this as ground truth for location fields — do NOT override it with visual guesses.
Focus your analysis on: activities, vibe, interests, suggested days, season, pace, and a vivid description.`
      : `No GPS data available. Identify the location from visual content and any text in the image.`;

    // ── Smart Vision Analysis (hardened prompt) ───────────────────
    const analysisResponse = await anthropic.messages.create({
      model: AI_MODEL,
      max_tokens: 1800,
      system: `You are an expert travel destination analyst with deep knowledge of global geography, landmarks, architecture, cuisine, and travel culture.

DETECTION PROCESS (follow strictly):
1. SCAN all visible text first — geotags, captions, hashtags, location pins, signs, watermarks, UI overlays, subtitles. Text is ALWAYS more reliable than visual guesses.
2. ANALYZE visual content — architecture style, landscape, vegetation, climate, people, clothing, food, vehicles, signage language, terrain, water bodies, sky.
3. CLASSIFY the image type — this changes your approach:
   - real_photo: use both text and visual clues
   - screenshot (TikTok/Instagram/Pinterest/Maps): PRIORITIZE visible text, geotags, UI elements
   - ai_generated: if the image has an artificial, rendered, or painterly quality typical of Midjourney/DALL-E/Stable Diffusion
   - illustration/map: extract labeled locations
4. DECIDE: is this a usable travel image?
   - If it shows a real-world destination (city, landscape, landmark, beach, mountain, etc.) → return full analysis
   - If it's AI-generated art: still identify the closest real-world destination it resembles, BUT set "imageType" to "ai_generated"
   - If it's NOT a travel image at all (selfie, pet, food without location context, meme, product, document) → set "rejected" to true

CRITICAL RULES:
- NEVER use words like "unknown", "unidentified", "uncertain", "generic", "N/A" in city or country fields
- If you can identify the COUNTRY but not the exact city → use the most famous/likely city in that region as city, set confidence "low", and provide altLocations
- If you see European architecture but aren't sure where → pick the MOST LIKELY specific city (e.g. "Prague" not "Unknown European City"), set confidence "low"
- If you see tropical beach but can't tell which → pick the most likely destination (e.g. "Bali" or "Phuket"), set confidence "low"
- ALWAYS commit to a specific city and country. Your best guess with low confidence is infinitely better than "unknown"
- altLocations: provide 1-2 alternatives when confidence is medium or low

Return ONLY valid JSON, no markdown.`,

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

Analyze this image for travel destination planning.

If this image is NOT a travel destination (selfie, pet, meme, food close-up, product, document, etc.), return:
{
  "rejected": true,
  "rejectionReason": "not_travel" | "ai_generated" | "too_blurry" | "no_destination",
  "detectedContent": "brief description of what you actually see in the image",
  "imageType": "real_photo",
  "confidence": "low",
  "detectedText": [],
  "location": { "city": "", "country": "" },
  "activities": [],
  "vibe": "",
  "bestFor": "",
  "suggestedDays": 0,
  "suggestedBudgetPerDay": 0,
  "suggestedInterests": [],
  "suggestedPace": "moderate",
  "suggestedSeason": "summer",
  "description": "",
  "visualClues": []
}

Otherwise, return the full analysis:
{
  "imageType": "real_photo" | "screenshot" | "ai_generated" | "illustration" | "map",
  "confidence": "high" | "medium" | "low",
  "detectedText": ["every visible text — geotags, hashtags, captions, signs"],
  "location": {
    "city": "Specific city name — NEVER 'unknown'",
    "country": "Country name — NEVER 'unknown'",
    "neighborhood": "District or area if identifiable",
    "landmark": "Specific landmark if visible",
    "region": "Broader region (e.g. 'Amalfi Coast', 'French Riviera')"
  },
  "altLocations": [
    { "city": "Alt city", "country": "Country", "reason": "Why this could match" }
  ],
  "activities": ["specific activity 1", "activity 2", "activity 3", "activity 4"],
  "vibe": "adventurous|relaxed|cultural|romantic|spiritual|family-friendly|nightlife|wellness|nature|urban",
  "bestFor": "solo|couple|family|friends|adventure-seekers|culture-lovers",
  "suggestedDays": 5,
  "suggestedBudgetPerDay": 120,
  "suggestedInterests": ["interest from image", "another", "third"],
  "suggestedPace": "relaxed|moderate|packed",
  "suggestedSeason": "spring|summer|fall|winter",
  "description": "2-3 vivid, enticing sentences about this destination",
  "visualClues": ["evidence used to identify location"]
}

REMEMBER: commit to a specific city. "Prague" with low confidence is useful. "Unknown European city" is not.`,
            },
          ],
        },
      ],
    });

    const analysisText = analysisResponse.content[0].type === "text" ? analysisResponse.content[0].text : "";
    const jsonStr = extractJson(analysisText);

    let analysis: ImageAnalysis;
    try {
      analysis = JSON.parse(jsonStr);
    } catch {
      console.error("JSON parse failed. Raw response:", analysisText.slice(0, 500));
      return NextResponse.json(
        {
          error: REJECTION_MESSAGES.no_destination,
          rejectionReason: "no_destination" as const,
        },
        { status: 422 }
      );
    }

    // ── Handle rejected images ──────────────────────────────────
    if (analysis.rejected) {
      const reason = analysis.rejectionReason || "no_destination";
      const message = REJECTION_MESSAGES[reason] || REJECTION_MESSAGES.no_destination;
      return NextResponse.json(
        {
          error: message,
          rejectionReason: reason,
          detectedContent: analysis.detectedContent,
        },
        { status: 422 }
      );
    }

    // ── Validate location ───────────────────────────────────────
    if (!analysis.location?.country || isGarbageLocation(analysis.location.city || "", analysis.location.country)) {
      return NextResponse.json(
        {
          error: REJECTION_MESSAGES.no_destination,
          rejectionReason: "no_destination" as const,
        },
        { status: 422 }
      );
    }

    // GPS override — trust GPS over visual guess
    if (gpsLocation) {
      analysis.location.city = gpsLocation.city;
      analysis.location.country = gpsLocation.country;
      analysis.location.neighborhood = gpsLocation.neighborhood ?? analysis.location.neighborhood;
      analysis.location.region = gpsLocation.region ?? analysis.location.region;
      analysis.confidence = "high";
      analysis.altLocations = [];
    }

    // Fill in city if missing
    if (!analysis.location.city) {
      analysis.location.city = analysis.location.country;
    }

    // Use cost-of-living calibrated budget
    const calibratedDailyBudget = BUDGET_CALIBRATION[analysis.location.country.toLowerCase()] ?? analysis.suggestedBudgetPerDay ?? 150;
    const days = analysis.suggestedDays || 5;
    const totalBudget = getBaseBudget(analysis.location.country, days);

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
        specificDestination,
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
    return NextResponse.json({ error: "Something went wrong while analyzing your image. Please try again." }, { status: 500 });
  }
}
