import { NextRequest, NextResponse } from "next/server";
import { regenerateSchema } from "@/lib/validators/trip-input";
import { generateMockTrip } from "@/lib/ai/mock";
import { runTripPipeline } from "@/lib/ai/pipeline";
import { v4 as uuidv4 } from "uuid";
import type { TripResponse, TripInputData } from "@/types/trip";

export async function POST(req: NextRequest) {
  try {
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

    const adjustedInput = {
      ...originalInput,
      ...parsed.data.adjustments,
    } as TripInputData;

    const useMock = !process.env.ANTHROPIC_API_KEY || process.env.USE_MOCK === "true";

    let destinations;
    try {
      destinations = useMock
        ? generateMockTrip(adjustedInput)
        : await runTripPipeline(adjustedInput);
    } catch {
      destinations = generateMockTrip(adjustedInput);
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
