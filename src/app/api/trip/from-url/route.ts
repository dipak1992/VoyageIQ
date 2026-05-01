import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { aiJsonRequest, AI_MODEL_FAST } from "@/lib/ai/client";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";

export const maxDuration = 30;

// ── Cost-of-living calibration (shared with from-image) ───────
const BUDGET_CALIBRATION: Record<string, number> = {
  nepal: 45, vietnam: 55, cambodia: 50, indonesia: 60, india: 50,
  myanmar: 50, laos: 45, bangladesh: 40, pakistan: 45, ethiopia: 40,
  thailand: 80, malaysia: 70, morocco: 75, jordan: 90, turkey: 85,
  mexico: 90, colombia: 80, peru: 75, portugal: 110, spain: 120,
  greece: 110, czech: 100, poland: 85, hungary: 90, croatia: 110,
  "south africa": 85, japan: 160, "south korea": 140, singapore: 200,
  australia: 220, "new zealand": 200, france: 200, germany: 170,
  italy: 160, uk: 200, switzerland: 280, norway: 250, sweden: 220,
  denmark: 230, iceland: 260, uae: 200, usa: 200, canada: 180,
};

function getBaseBudget(country: string, days: number): number {
  const key = country.toLowerCase().replace(/\s+/g, "_");
  const daily = BUDGET_CALIBRATION[key] ?? BUDGET_CALIBRATION[country.toLowerCase()] ?? 150;
  return daily * days;
}

// ── URL type detection ────────────────────────────────────────
type UrlType = "google_maps" | "instagram" | "tiktok" | "pinterest" | "youtube" | "generic";

function detectUrlType(url: string): UrlType {
  if (/maps\.google\.com|google\.com\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(url)) return "google_maps";
  if (/instagram\.com/.test(url)) return "instagram";
  if (/tiktok\.com/.test(url)) return "tiktok";
  if (/pinterest\.com|pin\.it/.test(url)) return "pinterest";
  if (/youtube\.com|youtu\.be/.test(url)) return "youtube";
  return "generic";
}

// ── Google Maps URL parsers ───────────────────────────────────
function extractGoogleMapsCoords(url: string): { lat: number; lng: number } | null {
  // @lat,lng,zoom format
  const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
  // ?q=lat,lng format
  const qMatch = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
  // ll= format
  const llMatch = url.match(/ll=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (llMatch) return { lat: parseFloat(llMatch[1]), lng: parseFloat(llMatch[2]) };
  return null;
}

function extractGoogleMapsPlace(url: string): string | null {
  // /place/PlaceName/ format
  const placeMatch = url.match(/\/place\/([^/@?]+)/);
  if (placeMatch) return decodeURIComponent(placeMatch[1].replace(/\+/g, " "));
  // ?q=place+name format
  const qMatch = url.match(/[?&]q=([^&]+)/);
  if (qMatch) {
    const q = decodeURIComponent(qMatch[1].replace(/\+/g, " "));
    // Skip if it looks like pure coordinates
    if (!/^-?\d+\.\d+,-?\d+\.\d+$/.test(q)) return q;
  }
  return null;
}

// ── Nominatim reverse geocode ─────────────────────────────────
async function reverseGeocode(lat: number, lng: number) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
      {
        headers: { "User-Agent": "SnapTrip/1.0 (snaptripai.com)", "Accept-Language": "en" },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address;
    if (!addr) return null;
    return {
      city: addr.city || addr.town || addr.village || addr.county || addr.state || "",
      country: addr.country || "",
      neighborhood: addr.suburb || addr.neighbourhood || undefined,
      region: addr.state || undefined,
    };
  } catch { return null; }
}

// ── OG metadata fetcher ───────────────────────────────────────
interface OgData {
  title?: string;
  description?: string;
  imageUrl?: string;
  siteName?: string;
  url?: string;
}

interface UrlAnalysis {
  location: {
    city: string;
    country: string;
    neighborhood?: string;
    landmark?: string;
    region?: string;
  };
  confidence: "high" | "medium" | "low";
  activities: string[];
  vibe: string;
  bestFor: string;
  suggestedDays: number;
  suggestedBudgetPerDay: number;
  suggestedInterests: string[];
  suggestedPace: string;
  suggestedSeason: string;
  description: string;
  detectedText: string[];
  visualClues: string[];
  altLocations: Array<{ city: string; country: string; reason?: string; confidenceScore?: number }>;
  imageType?: "real_photo" | "screenshot" | "ai_generated" | "illustration" | "map";
}

async function fetchOgMetadata(url: string): Promise<OgData> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; SnapTripBot/1.0; +https://snaptripai.com)",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(6000),
      redirect: "follow",
    });
    if (!res.ok) return {};
    const html = await res.text();

    const og: OgData = {};
    const extract = (prop: string) => {
      const m = html.match(new RegExp(`<meta[^>]*(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`, "i"))
        ?? html.match(new RegExp(`<meta[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, "i"));
      return m?.[1] ? decodeURIComponent(m[1]).replace(/&#(\d+);/g, (_, c) => String.fromCharCode(parseInt(c))) : undefined;
    };

    og.title = extract("og:title") ?? extract("twitter:title");
    og.description = extract("og:description") ?? extract("twitter:description");
    og.imageUrl = extract("og:image") ?? extract("twitter:image");
    og.siteName = extract("og:site_name");
    og.url = extract("og:url");
    return og;
  } catch { return {}; }
}

// ── Main handler ──────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    let userId: string | null = null;
    const token = req.cookies.get("token")?.value;
    if (token) {
      const user = await verifyToken(token);
      if (user) userId = user.id;
    }

    const rateLimitKey = userId || req.headers.get("x-forwarded-for") || "anon";
    const rl = rateLimit(`snap-url:${rateLimitKey}`, userId ? 15 : 3, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const body = await req.json();
    const rawUrl: string = body?.url?.trim();
    if (!rawUrl) return NextResponse.json({ error: "No URL provided" }, { status: 400 });

    // Validate URL
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`);
    } catch {
      return NextResponse.json({ error: "Invalid URL. Please check and try again." }, { status: 400 });
    }
    const url = parsedUrl.toString();
    const urlType = detectUrlType(url);

    let confirmedLocation: { city: string; country: string; neighborhood?: string; region?: string } | null = null;
    let locationSource: "coordinates" | "place_name" | "og_metadata" | "openai" = "openai";
    let ogData: OgData = {};

    // ── Google Maps: extract coords or place name ─────────────
    if (urlType === "google_maps") {
      // Follow short URL redirects first
      let resolvedUrl = url;
      if (/maps\.app\.goo\.gl|goo\.gl\/maps/.test(url)) {
        try {
          const r = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(4000) });
          resolvedUrl = r.url;
        } catch { /* use original */ }
      }

      const coords = extractGoogleMapsCoords(resolvedUrl);
      if (coords) {
        const geo = await reverseGeocode(coords.lat, coords.lng);
        if (geo?.city && geo?.country) {
          confirmedLocation = geo;
          locationSource = "coordinates";
        }
      }

      if (!confirmedLocation) {
        const place = extractGoogleMapsPlace(resolvedUrl);
        if (place) {
          // Use OpenAI to normalize the place name into structured location
          locationSource = "place_name";
          ogData = { title: place, description: `Google Maps location: ${place}` };
        }
      }
    } else {
      // ── Social / generic: fetch OG metadata ──────────────────
      ogData = await fetchOgMetadata(url);
    }

    // ── Build OpenAI context ──────────────────────────────────
    const locationContext = confirmedLocation
      ? `CONFIRMED LOCATION (from URL coordinates): ${confirmedLocation.city}, ${confirmedLocation.country}${confirmedLocation.neighborhood ? ` (${confirmedLocation.neighborhood})` : ""}. Use this as ground truth.`
      : `Determine location from these signals:\n- URL: ${url}\n- Type: ${urlType}\n- Title: "${ogData.title ?? ""}"\n- Description: "${ogData.description ?? ""}"\n- Site: ${ogData.siteName ?? urlType}`;

    const aiPrompt = `You are a travel destination analyst. Extract travel destination details from a URL's metadata.

${locationContext}

Return ONLY valid JSON (no markdown):
{
  "location": {
    "city": "City name",
    "country": "Country",
    "neighborhood": "Area if known",
    "landmark": "Specific place if mentioned",
    "region": "Broader region if relevant"
  },
  "confidence": "high" | "medium" | "low",
  "activities": ["specific activity 1", "activity 2", "activity 3", "activity 4"],
  "vibe": "adventurous/relaxed/cultural/romantic/spiritual/family-friendly/nightlife/wellness/nature/urban",
  "bestFor": "solo/couple/family/friends/adventure-seekers/culture-lovers",
  "suggestedDays": 5,
  "suggestedBudgetPerDay": 120,
  "suggestedInterests": ["interest from content", "another", "third"],
  "suggestedPace": "relaxed" | "moderate" | "packed",
  "suggestedSeason": "spring" | "summer" | "fall" | "winter",
  "description": "2-3 vivid sentences about this destination and why it's worth visiting",
  "detectedText": ["key phrases or hashtags found in title/description"],
  "visualClues": ["signals used to identify this location"],
  "altLocations": []
}`;

    let analysis: UrlAnalysis;
    try {
      analysis = await aiJsonRequest<UrlAnalysis>(
        "You extract structured travel destination JSON from URL metadata. Return only JSON.",
        aiPrompt,
        { model: AI_MODEL_FAST, maxTokens: 1000 }
      );
    } catch {
      return NextResponse.json(
        { error: "Could not extract a travel destination from this URL. Try a different link or upload a photo instead." },
        { status: 422 }
      );
    }

    if (!analysis?.location?.country) {
      return NextResponse.json(
        { error: "Could not identify a location from this URL. Try a Google Maps link or a travel photo instead." },
        { status: 422 }
      );
    }

    // Apply confirmed GPS location if available
    if (confirmedLocation) {
      analysis.location.city = confirmedLocation.city;
      analysis.location.country = confirmedLocation.country;
      analysis.location.neighborhood = confirmedLocation.neighborhood ?? analysis.location.neighborhood;
      analysis.location.region = confirmedLocation.region ?? analysis.location.region;
      analysis.confidence = "high";
    }

    if (!analysis.location.city) analysis.location.city = analysis.location.country;

    // Add image type field (for UI badge)
    analysis.imageType = urlType === "google_maps" ? "map" : "screenshot";

    const days = analysis.suggestedDays || 5;
    const specificDestination = [
      analysis.location.landmark,
      analysis.location.neighborhood,
      analysis.location.city,
    ].filter(Boolean).join(", ");

    if (userId) {
      prisma.user.update({ where: { id: userId }, data: { snapTripsUsed: { increment: 1 } } }).catch(() => {});
    }

    return NextResponse.json({
      analysis,
      ogData: { title: ogData.title, imageUrl: ogData.imageUrl, siteName: ogData.siteName },
      locationSource,
      gpsConfirmed: locationSource === "coordinates",
      prefill: {
        destinationCountry: analysis.location.country,
        specificDestination,
        days,
        budget: getBaseBudget(analysis.location.country, days),
        dailyBudget: BUDGET_CALIBRATION[analysis.location.country.toLowerCase()] ?? 150,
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
    console.error("URL analysis error:", err);
    return NextResponse.json({ error: "Failed to analyze URL" }, { status: 500 });
  }
}
