import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, AI_MODEL_FAST } from "@/lib/ai/client";
import { rateLimit } from "@/lib/rate-limit";
import { analyseWithGoogleVision } from "@/lib/ai/google-vision";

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
    const exifr = await import("exifr");
    const gps = await exifr.gps(buffer);
    if (gps?.latitude && gps?.longitude) {
      return { lat: gps.latitude, lng: gps.longitude };
    }
    return null;
  } catch (err) {
    console.warn("[SnapTrip] GPS extraction failed (non-critical):", err instanceof Error ? err.message : err);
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

// ── Enhanced ImageAnalysis type ──────────────────────────────
export interface ImageAnalysis {
  imageType: "real_photo" | "screenshot" | "ai_generated" | "illustration" | "map";
  confidence: "high" | "medium" | "low";
  confidenceScore: number; // 0-100 numeric confidence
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
    confidenceScore: number; // how confident for this alternative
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
  // Mood & context extraction from photo aesthetics
  detectedMood: string;       // "golden-hour-warmth" | "misty-morning" | "vibrant-daytime" | "moody-overcast" | "night-city-lights" | "tropical-bright" | "snowy-cold"
  detectedSeason: string;     // "spring" | "summer" | "fall" | "winter" | "dry-season" | "monsoon"
  detectedTimeOfDay: string;  // "sunrise" | "morning" | "midday" | "afternoon" | "golden-hour" | "sunset" | "night"
  activityFocus: string;      // "food-market" | "temple-spiritual" | "beach-relaxation" | "hiking-adventure" | "city-exploration" | "nightlife" | "shopping" | "nature-wildlife" | "historical-ruins" | "water-sports"
  // Rejection fields — set when image is NOT a usable travel photo
  rejected?: boolean;
  rejectionReason?: "ai_generated" | "not_travel" | "too_blurry" | "no_destination";
  detectedContent?: string;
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
  ai_generated: "Beautiful art! But our AI needs real-world destinations to plan your trip. Try a photo from your camera roll, Instagram, or a TikTok travel video — screenshots with location tags work best!",
  not_travel: "We couldn't spot a travel destination in this image. Try a photo with a recognizable landmark, city skyline, beach, or mountain — or a social media screenshot with a location tag.",
  too_blurry: "This image is too blurry for our AI to read clearly. Try a sharper photo or a screenshot from Instagram, TikTok, or Pinterest.",
  no_destination: "We see something interesting but couldn't pin it to a specific destination. Pro tip: screenshots with geotags work like magic! Try one of those.",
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

    // Rate limit by userId or IP — anonymous gets 3/hour, logged-in gets 10/hour
    const rateLimitKey = userId || req.headers.get("x-forwarded-for") || "anon";
    const hourlyLimit = userId ? 10 : 3;
    const rl = rateLimit(`snap:${rateLimitKey}`, hourlyLimit, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    // Check if user is Pro (for Google Vision gating)
    let isProUser = false;
    if (userId) {
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { plan: true, isPremium: true, planExpiresAt: true },
      });
      if (dbUser) {
        const now = new Date();
        isProUser = (dbUser.plan === "pro" && (!dbUser.planExpiresAt || dbUser.planExpiresAt > now)) || dbUser.isPremium;
      }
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

    // ── Phase 1: GPS extraction + Claude Vision (PARALLEL for speed) ──
    // Both run simultaneously — GPS result applied as override after Claude responds
    const gpsPromise = (async () => {
      const coords = await extractGps(buffer);
      const location = coords ? await reverseGeocode(coords.lat, coords.lng) : null;
      return { coords, location };
    })();

    // Enhanced detection tracking
    const enhancedDetection = {
      used: false,
      upgraded: false,
      previousScore: 0,
      finalScore: 0,
    };

    // Claude Vision — runs in parallel with GPS (uses Haiku for 3-5x speed)
    const claudePromise = anthropic.messages.create({
      model: AI_MODEL_FAST,
      max_tokens: 1500,
      system: `You are an expert travel destination analyst with deep knowledge of global geography, landmarks, architecture, cuisine, photography, and travel culture.

DETECTION PROCESS (follow strictly):
1. SCAN all visible text first — geotags, captions, hashtags, location pins, signs, watermarks, UI overlays, subtitles. Text is ALWAYS more reliable than visual guesses.
2. ANALYZE visual content — architecture style, landscape, vegetation, climate, people, clothing, food, vehicles, signage language, terrain, water bodies, sky.
3. ANALYZE photo aesthetics — lighting quality, color temperature, weather conditions, time of day, season clues (snow, blossoms, autumn leaves, green lushness).
4. CLASSIFY the image type — this changes your approach:
   - real_photo: use both text and visual clues
   - screenshot (TikTok/Instagram/Pinterest/Maps): PRIORITIZE visible text, geotags, UI elements
   - ai_generated: if the image has an artificial, rendered, or painterly quality typical of Midjourney/DALL-E/Stable Diffusion
   - illustration/map: extract labeled locations
5. DECIDE: is this a usable travel image?
   - If it shows a real-world destination → return full analysis
   - If it's AI-generated art: still identify the closest real-world destination it resembles, BUT set "imageType" to "ai_generated"
   - If it's NOT a travel image at all (selfie, pet, food without location context, meme, product, document) → set "rejected" to true

CONFIDENCE SCORING (0-100):
- 95-100: GPS confirmed OR famous landmark clearly visible (Eiffel Tower, Taj Mahal, Colosseum)
- 85-94: Strong visual + text evidence (architecture style + language on signs + vegetation all consistent)
- 70-84: Good visual evidence (recognizable architecture or landscape pattern, some text clues)
- 50-69: Moderate evidence (general region identifiable but specific city uncertain) — MUST provide altLocations
- 30-49: Weak evidence (educated guess based on general aesthetics) — MUST provide 2-3 altLocations
- Below 30: Very uncertain — provide 3 altLocations, pick the statistically most likely as primary

MOOD DETECTION from photo aesthetics:
- Analyze the lighting: golden hour warmth, harsh midday sun, blue hour, overcast grey, artificial night lights
- Analyze the color palette: warm oranges/reds vs cool blues vs vibrant tropical vs muted/moody
- Map to: "golden-hour-warmth" | "misty-morning" | "vibrant-daytime" | "moody-overcast" | "night-city-lights" | "tropical-bright" | "snowy-cold" | "dramatic-sunset" | "serene-blue"

SEASON DETECTION:
- Snow/bare trees → winter. Cherry blossoms/fresh green → spring. Lush/bright → summer. Fall colors → fall.
- Dry brown landscape → dry-season. Heavy clouds/rain → monsoon.

TIME OF DAY DETECTION:
- Long shadows/warm light → golden-hour or sunrise/sunset. Harsh overhead light → midday.
- Dark sky/artificial lights → night. Soft even light → morning or overcast.

ACTIVITY FOCUS — what is the photo ABOUT (not just where):
- Food stall/market → "food-market". Temple/monastery → "temple-spiritual". Beach/pool → "beach-relaxation".
- Trail/mountain/hiking → "hiking-adventure". City street/skyline → "city-exploration". Bars/clubs → "nightlife".
- Nature/animals → "nature-wildlife". Ruins/museum → "historical-ruins". Surfing/diving → "water-sports".

MULTI-SOURCE INTELLIGENCE:
- You may receive GOOGLE VISION API RESULTS below the image. These come from Google's landmark database and reverse image search — they are HIGHLY reliable for identifying specific landmarks and locations.
- If Google identified a specific landmark (e.g. "Olympic National Park", "Angkor Wat"), trust it as near-certain and use it as your primary location. Set confidenceScore to 90+.
- If Google provides web entities or best-guess labels, use them as strong supporting evidence to narrow down your visual analysis.
- Priority order: GPS data > Google landmark detection > visible text/geotags > Google web entities > your visual analysis.

CRITICAL RULES:
- NEVER use "unknown", "unidentified", "uncertain", "generic", "N/A" in city or country fields
- Always commit to a specific city and country. Low-confidence best guess > "unknown"
- altLocations: ALWAYS provide when confidenceScore < 80. Include confidenceScore for each alt.
- confidenceScore MUST be a number 0-100, not a string
- When Google Vision provides landmark data, give it priority over your visual-only guesses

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
              text: `Analyze this image for travel destination planning. Identify the location from visual content and any text in the image.

If this image is NOT a travel destination (selfie, pet, meme, food close-up, product, document, etc.), return:
{
  "rejected": true,
  "rejectionReason": "not_travel" | "ai_generated" | "too_blurry" | "no_destination",
  "detectedContent": "brief description of what you actually see in the image",
  "imageType": "real_photo",
  "confidence": "low",
  "confidenceScore": 0,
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
  "visualClues": [],
  "detectedMood": "",
  "detectedSeason": "",
  "detectedTimeOfDay": "",
  "activityFocus": ""
}

Otherwise, return the full analysis:
{
  "imageType": "real_photo" | "screenshot" | "ai_generated" | "illustration" | "map",
  "confidence": "high" | "medium" | "low",
  "confidenceScore": 85,
  "detectedText": ["every visible text — geotags, hashtags, captions, signs"],
  "location": {
    "city": "Specific city name — NEVER 'unknown'",
    "country": "Country name — NEVER 'unknown'",
    "neighborhood": "District or area if identifiable",
    "landmark": "Specific landmark if visible",
    "region": "Broader region (e.g. 'Amalfi Coast', 'French Riviera')"
  },
  "altLocations": [
    { "city": "Alt city", "country": "Country", "reason": "Why this could match", "confidenceScore": 60 }
  ],
  "activities": ["specific activity 1", "activity 2", "activity 3", "activity 4"],
  "vibe": "adventurous|relaxed|cultural|romantic|spiritual|family-friendly|nightlife|wellness|nature|urban",
  "bestFor": "solo|couple|family|friends|adventure-seekers|culture-lovers",
  "suggestedDays": 5,
  "suggestedBudgetPerDay": 120,
  "suggestedInterests": ["interest from image", "another", "third"],
  "suggestedPace": "relaxed|moderate|packed",
  "suggestedSeason": "spring|summer|fall|winter",
  "description": "2-3 vivid, enticing sentences about this destination that capture the mood of the photo",
  "visualClues": ["evidence used to identify location"],
  "detectedMood": "golden-hour-warmth|misty-morning|vibrant-daytime|moody-overcast|night-city-lights|tropical-bright|snowy-cold|dramatic-sunset|serene-blue",
  "detectedSeason": "spring|summer|fall|winter|dry-season|monsoon",
  "detectedTimeOfDay": "sunrise|morning|midday|afternoon|golden-hour|sunset|night",
  "activityFocus": "food-market|temple-spiritual|beach-relaxation|hiking-adventure|city-exploration|nightlife|shopping|nature-wildlife|historical-ruins|water-sports"
}

REMEMBER: commit to a specific city. "Prague" with confidenceScore 45 is useful. "Unknown European city" is not.
altLocations MUST have their own confidenceScore numbers.`,
            },
          ],
        },
      ],
    });

    // Await both GPS + Claude in parallel
    const [gpsResult, analysisResponse] = await Promise.all([gpsPromise, claudePromise]);
    const gpsCoords = gpsResult.coords;
    const gpsLocation = gpsResult.location;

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

    // ── Ensure confidenceScore is a number ─────────────────────
    if (typeof analysis.confidenceScore !== "number") {
      analysis.confidenceScore =
        analysis.confidence === "high" ? 85 :
        analysis.confidence === "medium" ? 60 : 35;
    }

    // ── Fill defaults for new fields if AI omitted them ─────────
    analysis.detectedMood = analysis.detectedMood || "vibrant-daytime";
    analysis.detectedSeason = analysis.detectedSeason || analysis.suggestedSeason || "summer";
    analysis.detectedTimeOfDay = analysis.detectedTimeOfDay || "midday";
    analysis.activityFocus = analysis.activityFocus || "city-exploration";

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
      analysis.confidenceScore = Math.max(analysis.confidenceScore, 95);
      analysis.altLocations = [];
    }

    // Fill in city if missing
    if (!analysis.location.city) {
      analysis.location.city = analysis.location.country;
    }

    // ── Phase 2: Google Vision — only when Claude confidence < 70 ──
    // Saves ~70% of Google Vision API calls (screenshots / GPS photos skip this)
    let googleLandmark: { description: string; score: number; locations: { latitude: number; longitude: number }[] } | undefined;
    let googleVisionResult: Awaited<ReturnType<typeof analyseWithGoogleVision>> = {
      landmarks: [], webEntities: [], bestGuessLabel: null, matchingPages: [], hasResults: false, error: null,
    };

    // Google Vision enhanced detection — Pro only (saves ~$1.50/1000 images)
    const needsEnhancedDetection =
      isProUser &&
      !gpsLocation &&
      analysis.confidenceScore < 70 &&
      !analysis.rejected;

    if (needsEnhancedDetection) {
      enhancedDetection.used = true;
      enhancedDetection.previousScore = analysis.confidenceScore;

      // Call Google Vision API
      googleVisionResult = await analyseWithGoogleVision(base64);

      // Find high-confidence landmark with coordinates
      googleLandmark = googleVisionResult.landmarks.find(
        (lm) => lm.score > 0.7 && lm.locations.length > 0
      );

      // ── Apply Google Vision overrides ────────────────────────
      // Landmark with coordinates → reverse geocode and override
      if (googleLandmark) {
        const coords = googleLandmark.locations[0];
        const googleGeo = await reverseGeocode(coords.latitude, coords.longitude);
        if (googleGeo) {
          analysis.location.city = googleGeo.city;
          analysis.location.country = googleGeo.country;
          analysis.location.landmark = googleLandmark.description;
          analysis.location.region = googleGeo.region ?? analysis.location.region;
          analysis.location.neighborhood = googleGeo.neighborhood ?? analysis.location.neighborhood;
          analysis.confidence = "high";
          analysis.confidenceScore = Math.max(
            analysis.confidenceScore,
            Math.round(googleLandmark.score * 100)
          );
        }
      }

      // Best-guess label match → boost confidence if Claude agrees
      if (
        !googleLandmark &&
        googleVisionResult.bestGuessLabel &&
        analysis.confidenceScore < 80
      ) {
        const guessLower = googleVisionResult.bestGuessLabel.toLowerCase();
        const cityLower = (analysis.location.city || "").toLowerCase();
        const countryLower = (analysis.location.country || "").toLowerCase();
        if (
          guessLower.includes(cityLower) ||
          guessLower.includes(countryLower) ||
          cityLower.includes(guessLower.split(/[\s,]+/)[0])
        ) {
          analysis.confidenceScore = Math.min(analysis.confidenceScore + 15, 88);
          if (analysis.confidenceScore >= 80) analysis.confidence = "high";
        }
      }

      // Fallback: use Google web entities when Claude produced garbage
      if (
        isGarbageLocation(analysis.location.city, analysis.location.country) &&
        googleVisionResult.hasResults
      ) {
        if (googleVisionResult.bestGuessLabel) {
          analysis.location.landmark = googleVisionResult.bestGuessLabel;
          if (isGarbageLocation(analysis.location.city, analysis.location.country)) {
            analysis.location.city = googleVisionResult.bestGuessLabel;
            analysis.location.country = "";
          }
          analysis.confidenceScore = Math.max(analysis.confidenceScore, 55);
          analysis.confidence = "medium";
        }
        if (
          isGarbageLocation(analysis.location.city, analysis.location.country) &&
          googleVisionResult.webEntities.length > 0
        ) {
          const topEntity = googleVisionResult.webEntities[0];
          analysis.location.city = topEntity.description;
          analysis.confidenceScore = Math.max(analysis.confidenceScore, 40);
          analysis.confidence = "low";
        }
      }

      // Track whether enhancement actually improved the result
      enhancedDetection.finalScore = analysis.confidenceScore;
      enhancedDetection.upgraded =
        analysis.confidenceScore > enhancedDetection.previousScore;
    } else {
      enhancedDetection.previousScore = analysis.confidenceScore;
      enhancedDetection.finalScore = analysis.confidenceScore;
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
      enhancedDetection,
      googleVision: {
        landmarkDetected: googleLandmark?.description ?? null,
        landmarkConfidence: googleLandmark ? Math.round(googleLandmark.score * 100) : null,
        bestGuessLabel: googleVisionResult.bestGuessLabel,
        webEntities: googleVisionResult.webEntities.slice(0, 5).map((e) => e.description),
        hasResults: googleVisionResult.hasResults,
      },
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
        travelPace: (["relaxed", "moderate", "packed"].includes(analysis.suggestedPace) ? analysis.suggestedPace : "moderate"),
        season: (["spring", "summer", "fall", "winter"].includes(analysis.detectedSeason || analysis.suggestedSeason || "") ? (analysis.detectedSeason || analysis.suggestedSeason) : "summer"),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const stack = err instanceof Error ? err.stack : undefined;
    console.error("Image analysis error:", { message, stack, name: err instanceof Error ? err.name : "unknown" });
    return NextResponse.json({ error: "Something went wrong while analyzing your image. Please try again." }, { status: 500 });
  }
}
