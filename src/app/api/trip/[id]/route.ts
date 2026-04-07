import { NextRequest, NextResponse } from "next/server";

// In-memory store for MVP (replace with DB later)
const tripStore = new Map<string, unknown>();

export function setTrip(id: string, data: unknown) {
  tripStore.set(id, data);
}

export function getTrip(id: string) {
  return tripStore.get(id);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const trip = tripStore.get(id);

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  return NextResponse.json(trip);
}
