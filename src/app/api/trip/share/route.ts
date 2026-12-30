import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { randomBytes } from "node:crypto";
import { routePlaces, savedNepalRoute } from "@/lib/nepal/identity";

const missing = () => NextResponse.json({ error: "Trip not found" }, { status: 404 });

export async function POST(req: NextRequest) {
  const user = await verifyToken(req.cookies.get("token")?.value ?? "");
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { tripId } = await req.json();
  if (typeof tripId !== "string" || tripId.startsWith("check-st4b-")) return missing();
  const where = { id: tripId, userId: user.id };
  // Issue once, even for simultaneous requests. Listing on Explore is separate.
  const issued = await prisma.trip.updateMany({
    where: { ...where, shareId: null },
    data: { shareId: randomBytes(24).toString("hex") },
  });
  const trip = await prisma.trip.findFirst({ where, select: { shareId: true } });
  if (!trip?.shareId) return missing();
  const appUrl = environment().origin;
  return NextResponse.json({ created: issued.count === 1, shareId: trip.shareId, shareUrl: `${appUrl}/trip/${trip.shareId}` });
}

// Legacy unlisted links remain valid until the owner revokes the token.
export async function GET(req: NextRequest) {
  const shareId = req.nextUrl.searchParams.get("shareId");
  if (!shareId) return missing();
  const trip = await prisma.trip.findFirst({
    where: { shareId, NOT:{id:{startsWith:"check-st4b-"}}, userId: { not: null }, status: { in: ["GENERATED", "SAVED"] } },
    select: {
      input: { select: { days: true, destinationCountry: true } },
      destinations: {
        orderBy: { rank: "asc" },
        select: {
          destinationSlug: true,
          destination: { select: { name: true, country: true } },
          rank: true, daysAllocated: true,
          itineraryDays: {
            orderBy: { dayNumber: "asc" },
            select: {
              dayNumber: true, theme: true,
              items: {
                orderBy: { orderIndex: "asc" },
                select: { title: true, timeSlot: true, location: true },
              },
            },
          },
        },
      },
    },
  });
  if (!trip?.input) return missing();
  const destinations = trip.destinations.map(({ destinationSlug, ...d }) => ({ ...d, estimatedTotalReal: null,
    nepalWarnings: savedNepalRoute(destinationSlug, d.destination.name, d.destination.country,
      [trip.input?.destinationCountry, ...routePlaces(d.itineraryDays)])?.warnings,
    itineraryDays: d.itineraryDays.map(day => ({ ...day, items: day.items.map(({ title, timeSlot }) => ({ title, timeSlot, estimatedCost: null })) })),
  }));
  return NextResponse.json({ input: { days: trip.input.days }, destinations }, { headers: { "Cache-Control": "private, no-store" } });
}
