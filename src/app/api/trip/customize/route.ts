import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { runTripPipeline } from "@/lib/ai/pipeline";
import { generateMockTrip } from "@/lib/ai/mock";
import { enrichDestinationsWithImages } from "@/lib/unsplash";
import { isNepalTrip } from "@/lib/nepal";
import { v4 as uuidv4 } from "uuid";
import type { TripResponse, TripInputData } from "@/types/trip";

export const maxDuration = 60;

/**
 * POST /api/trip/customize
 *
 * Regenerates a snap-trip with user-chosen preferences.
 * REQUIRES: paid plan (pro or per-trip credits).
 * Free users are blocked — customization is a Pro feature.
 */
export async function POST(req: NextRequest) {
  try {
    // ── Auth: must be logged in ────────────────────────────────
    const token = req.cookies.get("token")?.value;
    if (!token) {
      return NextResponse.json(
        { error: "Sign in to customize your trip.", upgradeRequired: true },
        { status: 401 }
      );
    }

    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { error: "Session expired. Please sign in again." },
        { status: 401 }
      );
    }

    // ── Plan check: must be Pro ────────────────────────────────
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: {
        plan: true,
        isPremium: true,
        planExpiresAt: true,
        tripCredits: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const now = new Date();
    const isPro =
      (user.plan === "pro" && (!user.planExpiresAt || user.planExpiresAt > now)) ||
      user.isPremium;
    const hasCredits = user.tripCredits > 0;

    if (!isPro && !hasCredits) {
      return NextResponse.json(
        {
          error: "Trip customization is a Pro feature. Upgrade to adjust days, budget, pace & more.",
          upgradeRequired: true,
        },
        { status: 403 }
      );
    }

    // ── Rate limit: 10 customizations per hour ─────────────────
    const rl = rateLimit(`customize:${payload.id}`, 10, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many customizations. Please wait a bit and try again." },
        { status: 429 }
      );
    }

    // ── Parse input ────────────────────────────────────────────
    const body = await req.json();
    const { originalInput, adjustments } = body as {
      originalInput: TripInputData;
      adjustments: Partial<TripInputData>;
    };

    if (!originalInput) {
      return NextResponse.json(
        { error: "Original trip input is required." },
        { status: 400 }
      );
    }

    // Merge adjustments into original input
    const customizedInput: TripInputData = {
      ...originalInput,
      ...adjustments,
      // Recalculate budget if days changed but budget wasn't explicitly set
      budget:
        adjustments.budget ??
        (adjustments.days
          ? Math.round(
              (originalInput.budget / originalInput.days) *
                (adjustments.days ?? originalInput.days)
            )
          : originalInput.budget),
    };

    // ── Generate trip ──────────────────────────────────────────
    const useMock = !process.env.ANTHROPIC_API_KEY || process.env.USE_MOCK === "true";

    let destinations;
    try {
      // Check if Nepal trip for deterministic pipeline
      if (isNepalTrip(customizedInput)) {
        const { runNepalPipeline } = await import("@/lib/nepal");
        destinations = await runNepalPipeline(customizedInput);
      } else {
        destinations = useMock
          ? generateMockTrip(customizedInput)
          : await runTripPipeline(customizedInput);
      }
    } catch {
      destinations = generateMockTrip(customizedInput);
    }

    // Enrich with images
    try {
      destinations = await enrichDestinationsWithImages(destinations);
    } catch {
      /* images are optional */
    }

    const response: TripResponse = {
      id: uuidv4(),
      version: 2,
      status: "GENERATED",
      input: customizedInput,
      destinations,
      createdAt: new Date().toISOString(),
    };

    // Deduct a credit if user is on per-trip plan (not pro subscription)
    if (!isPro && hasCredits) {
      await prisma.user.update({
        where: { id: payload.id },
        data: { tripCredits: { decrement: 1 } },
      });
    }

    return NextResponse.json(response);
  } catch (err) {
    console.error("Customize trip error:", err);
    return NextResponse.json(
      { error: "Something went wrong while customizing your trip. Please try again." },
      { status: 500 }
    );
  }
}
