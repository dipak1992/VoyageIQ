import { NextRequest, NextResponse } from "next/server";
import { tripInputSchema } from "@/lib/validators/trip-input";
import { runTripPipeline } from "@/lib/ai/pipeline";
import { generateMockTrip } from "@/lib/ai/mock";
import { v4 as uuidv4 } from "uuid";
import type { TripResponse } from "@/types/trip";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = tripInputSchema.safeParse(body.input);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const useMock = !process.env.ANTHROPIC_API_KEY || process.env.USE_MOCK === "true";

    let destinations;
    try {
      destinations = useMock
        ? generateMockTrip(input)
        : await runTripPipeline(input);
    } catch (err) {
      console.error("AI pipeline error, falling back to mock:", err);
      destinations = generateMockTrip(input);
    }

    const response: TripResponse = {
      id: uuidv4(),
      version: 1,
      status: "GENERATED",
      input,
      destinations,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("Trip generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate trip" },
      { status: 500 }
    );
  }
}
