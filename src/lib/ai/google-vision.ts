import { environment } from "../environment";
import { reserveRequest } from "./controls";
import { measured } from "@/lib/measurement/operations";
/**
 * Google Cloud Vision API — Landmark + Web Detection
 *
 * Uses the REST API with an API key (no service account needed).
 * Provides two critical capabilities general-purpose LLM vision alone can't match:
 *
 *   1. LANDMARK_DETECTION — identifies natural & man-made landmarks from
 *      Google's index of billions of images. Returns GPS coordinates.
 *
 *   2. WEB_DETECTION — reverse image search. Finds matching images across
 *      the internet and extracts entity names + page titles.
 *
 * Feature billing depends on enabled detections and account usage.
 */

const VISION_API_URL = "https://vision.googleapis.com/v1/images:annotate";

// ── Types ────────────────────────────────────────────────────

export interface VisionLandmark {
  description: string; // e.g. "Olympic National Park"
  score: number;       // 0–1 confidence
  locations: { latitude: number; longitude: number }[];
}

export interface WebEntity {
  description: string;
  score: number;
}

export interface WebPage {
  url: string;
  pageTitle: string;
  score: number;
}

export interface GoogleVisionResult {
  /** Top landmarks detected (empty if none recognised) */
  landmarks: VisionLandmark[];
  /** Web entities — nouns extracted from reverse-image matched pages */
  webEntities: WebEntity[];
  /** Best-guess label Google assigns to the image */
  bestGuessLabel: string | null;
  /** Pages across the web that contain visually similar images */
  matchingPages: WebPage[];
  /** Text detected in the image, useful for signs, maps, and social screenshots */
  detectedText: string[];
  /** Whether Google found anything useful */
  hasResults: boolean;
  /** Raw error if the API call failed (null on success) */
  error: string | null;
}

// ── API Call ─────────────────────────────────────────────────

/**
 * Analyse an image via Google Cloud Vision API.
 * Returns landmark detections + web entity context.
 *
 * @param base64Image  Base64-encoded image data (no data-uri prefix)
 * @returns            GoogleVisionResult
 */
export async function analyseWithGoogleVision(
  base64Image: string
): Promise<GoogleVisionResult> {
  const apiKey = environment().vision;

  if (!apiKey) {
    return {
      landmarks: [],
      webEntities: [],
      bestGuessLabel: null,
      matchingPages: [],
      detectedText: [],
      hasResults: false,
      error: "GOOGLE_CLOUD_VISION_KEY not configured",
    };
  }

  try {
    reserveRequest("vision");
    const body = {
      requests: [
        {
          image: { content: base64Image },
          features: [
            { type: "LANDMARK_DETECTION", maxResults: 5 },
            { type: "TEXT_DETECTION",     maxResults: 10 },
            { type: "WEB_DETECTION",      maxResults: 10 },
          ],
        },
      ],
    };

    const {response, data} = await measured(null,async()=>{
    const response = await fetch(`${VISION_API_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000), // 10s timeout
    });

    const data=response.ok ? await response.json() : undefined;
    return {response,data,status:response.ok && data?.responses?.[0] && !data.responses[0].error ? "completed" : "failed"};
    },"google_vision");
    if (!response.ok) {
      console.error("[GoogleVision] API error");
      return {
        landmarks: [],
        webEntities: [],
        bestGuessLabel: null,
        matchingPages: [],
        detectedText: [],
        hasResults: false,
        error: `Vision API ${response.status}`,
      };
    }

    const annotations = data.responses?.[0];

    if (!annotations) {
      return {
        landmarks: [],
        webEntities: [],
        bestGuessLabel: null,
        matchingPages: [],
        detectedText: [],
        hasResults: false,
        error: null,
      };
    }

    // ── Parse landmark detections ────────────────────────────
    const landmarks: VisionLandmark[] = (
      annotations.landmarkAnnotations ?? []
    ).map((lm: Record<string, unknown>) => ({
      description: (lm.description as string) || "",
      score: (lm.score as number) || 0,
      locations: (
        (lm.locations as Array<{ latLng?: { latitude?: number; longitude?: number } }>) ?? []
      ).map((loc) => ({
        latitude: loc.latLng?.latitude ?? 0,
        longitude: loc.latLng?.longitude ?? 0,
      })),
    }));

    // ── Parse web detection ──────────────────────────────────
    const webDetection = annotations.webDetection ?? {};

    const webEntities: WebEntity[] = (
      webDetection.webEntities ?? []
    )
      .filter((e: Record<string, unknown>) => e.description)
      .map((e: Record<string, unknown>) => ({
        description: (e.description as string) || "",
        score: (e.score as number) || 0,
      }));

    const bestGuessLabel: string | null =
      webDetection.bestGuessLabels?.[0]?.label ?? null;

    const matchingPages: WebPage[] = (
      webDetection.pagesWithMatchingImages ?? []
    )
      .slice(0, 5)
      .map((p: Record<string, unknown>) => ({
        url: (p.url as string) || "",
        pageTitle: (p.pageTitle as string) || "",
        score: (p.score as number) || 0,
      }));

    const detectedText = (
      annotations.textAnnotations ?? []
    )
      .slice(0, 8)
      .map((t: Record<string, unknown>) => String(t.description || "").trim())
      .filter(Boolean);

    const hasResults = landmarks.length > 0 || webEntities.length > 0 || !!bestGuessLabel || detectedText.length > 0;

    return {
      landmarks,
      webEntities,
      bestGuessLabel,
      matchingPages,
      detectedText,
      hasResults,
      error: null,
    };
  } catch {
    const message = "Vision request failed";
    console.error("[GoogleVision] Request failed");
    return {
      landmarks: [],
      webEntities: [],
      bestGuessLabel: null,
      matchingPages: [],
      detectedText: [],
      hasResults: false,
      error: message,
    };
  }
}

// ── Helper: build context string for OpenAI ──────────────────

/**
 * Converts Google Vision results into a concise context block
 * that gets injected into the OpenAI prompt to dramatically improve
 * location identification accuracy.
 */
export function buildGoogleVisionContext(result: GoogleVisionResult): string {
  if (!result.hasResults) return "";

  const parts: string[] = [];

  // Landmarks with coordinates
  if (result.landmarks.length > 0) {
    const lmLines = result.landmarks.map((lm) => {
      const coords = lm.locations[0];
      const coordStr = coords
        ? ` (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`
        : "";
      return `  - "${lm.description}" (confidence: ${(lm.score * 100).toFixed(0)}%)${coordStr}`;
    });
    parts.push(`GOOGLE LANDMARK DETECTION:\n${lmLines.join("\n")}`);
  }

  // Best guess label
  if (result.bestGuessLabel) {
    parts.push(`GOOGLE BEST GUESS: "${result.bestGuessLabel}"`);
  }

  // Top web entities (filter low-score noise)
  const strongEntities = result.webEntities.filter((e) => e.score > 0.3);
  if (strongEntities.length > 0) {
    const entityNames = strongEntities
      .slice(0, 8)
      .map((e) => `"${e.description}"`)
      .join(", ");
    parts.push(`GOOGLE WEB ENTITIES (from reverse image search): ${entityNames}`);
  }

  // Matching page titles (useful for context)
  const pageTitles = result.matchingPages
    .filter((p) => p.pageTitle)
    .slice(0, 3)
    .map((p) => `"${p.pageTitle}"`);
  if (pageTitles.length > 0) {
    parts.push(`MATCHING WEB PAGES: ${pageTitles.join(", ")}`);
  }

  const textLines = result.detectedText.slice(0, 5);
  if (textLines.length > 0) {
    parts.push(`GOOGLE OCR TEXT: ${textLines.map((t) => `"${t.replace(/\s+/g, " ").slice(0, 180)}"`).join(", ")}`);
  }

  if (parts.length === 0) return "";

  return `\n\nGOOGLE VISION API RESULTS (high-reliability source — trust these over visual guesses):\n${parts.join("\n")}\n\nUse Google's findings as strong evidence. If Google identified a specific landmark, set that as the primary location with confidenceScore 90+.`;
}
