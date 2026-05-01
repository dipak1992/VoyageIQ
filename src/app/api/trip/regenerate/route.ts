import { NextRequest, NextResponse } from "next/server";
import { regenerateSchema } from "@/lib/validators/trip-input";
import { generateMockTrip } from "@/lib/ai/mock";
import { runTripPipeline } from "@/lib/ai/pipeline";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { v4 as uuidv4 } from "uuid";
import type { SmartRewriteType, TripResponse, TripInputData } from "@/types/trip";
import { smartRewriteAdjustments } from "@/lib/smart-rewrites";
import { hasActivePremiumAccess } from "@/lib/entitlements";

export const maxDuration = 60;

/**
 * POST /api/trip/regenerate
 *
 * Regenerates a trip with adjustments.
 * REQUIRES: Pro plan or trip credits (same as customize).
 */
export async function POST(req: NextRequest) {
  try {
    // ── Auth: must be logged in ────────────────────────────────
    const token = req.cookies.get("token")?.value;
    if (!token) {
      return NextResponse.json(
        { error: "Sign in to regenerate your trip.", upgradeRequired: true },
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

    // ── Plan check: must be Pro or have credits ────────────────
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
    const isPro = hasActivePremiumAccess(user, now);
    const hasCredits = user.tripCredits > 0;

    if (!isPro && !hasCredits) {
      return NextResponse.json(
        {
          error: "Trip regeneration requires Pro. Upgrade to adjust and regenerate your trips.",
          upgradeRequired: true,
        },
        { status: 403 }
      );
    }

    // Rate limit: 10 regenerations per hour
    const rl = rateLimit(`regenerate:${payload.id}`, 10, 60 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many regenerations. Please wait a bit." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = regenerateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // For regeneration, we need the original input with adjustments applied
    const originalInput = body.originalInput as TripInputData;
    if (!originalInput) {
      return NextResponse.json(
        { error: "Original input required for regeneration" },
        { status: 400 }
      );
    }

    const rewriteType = body.rewriteType as SmartRewriteType | undefined;
    const rewriteAdjustments = rewriteType ? smartRewriteAdjustments(originalInput, rewriteType) : {};

    const adjustedInput = {
      ...originalInput,
      ...rewriteAdjustments,
      ...parsed.data.adjustments,
    } as TripInputData;

    const useMock = !process.env.OPENAI_API_KEY || process.env.USE_MOCK === "true";

    let destinations;
    try {
      destinations = useMock
        ? generateMockTrip(adjustedInput)
        : await runTripPipeline({ ...adjustedInput, isPro } as typeof adjustedInput & { isPro: boolean });
    } catch {
      destinations = generateMockTrip(adjustedInput);
    }

    // Deduct a credit if user is on per-trip plan (not pro subscription)
    if (!isPro && hasCredits) {
      await prisma.user.update({
        where: { id: payload.id },
        data: { tripCredits: { decrement: 1 } },
      });
    }

    const response: TripResponse = {
      id: uuidv4(),
      version: 2,
      status: "GENERATED",
      input: adjustedInput,
      destinations,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("Regeneration error:", err);
    return NextResponse.json(
      { error: "Failed to regenerate trip" },
      { status: 500 }
    );
  }
}
