import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkTripAccess } from "@/lib/trip-limits";
import { hasActivePremiumAccess } from "@/lib/entitlements";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await verifyToken(token);
  if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [user, access, recentSavedTrips, referralCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: payload.id },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        isPremium: true,
        plan: true,
        planExpiresAt: true,
        tripCredits: true,
        snapTripsUsed: true,
        referralCode: true,
        profile: true,
        _count: { select: { trips: true, savedTrips: true } },
      },
    }),
    checkTripAccess(payload.id),
    prisma.savedTrip.findMany({
      where: { userId: payload.id },
      take: 3,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        destinationSlug: true,
        createdAt: true,
        trip: {
          select: {
            id: true,
            shareId: true,
            input: {
              select: {
                budget: true,
                days: true,
                travelerType: true,
                season: true,
                departureCity: true,
              },
            },
            destinations: {
              orderBy: { rank: "asc" },
              select: {
                destinationSlug: true,
                rank: true,
                daysAllocated: true,
                estimatedTotalReal: true,
                destination: {
                  select: {
                    name: true,
                    country: true,
                    continent: true,
                    imageUrl: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.user.count({ where: { referredBy: payload.id } }),
  ]);

  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  let referralCode = user.referralCode;
  if (!referralCode) {
    referralCode = `snap_${payload.id.slice(0, 8)}_${Date.now().toString(36)}`;
    await prisma.user.update({
      where: { id: payload.id },
      data: { referralCode },
      select: { id: true },
    });
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://snaptripai.com";
  const recentTrips = recentSavedTrips
    .map((saved) => {
      const trip = saved.trip;
      const td =
        trip.destinations.find((dest) => dest.destinationSlug === saved.destinationSlug) ??
        trip.destinations[0];
      if (!td) return null;

      return {
        id: trip.id,
        savedId: saved.id,
        destinationSlug: td.destinationSlug,
        shareId: trip.shareId,
        savedAt: saved.createdAt.toISOString(),
        name: td.destination.name,
        country: td.destination.country,
        continent: td.destination.continent,
        imageUrl: td.destination.imageUrl,
        daysAllocated: td.daysAllocated,
        estimatedTotal: td.estimatedTotalReal,
        rank: td.rank,
        input: trip.input,
      };
    })
    .filter(Boolean);

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      isPremium: hasActivePremiumAccess(user),
      plan: user.plan,
      planExpiresAt: user.planExpiresAt,
      tripCount: user._count.trips,
      savedTripCount: user._count.savedTrips,
    },
    tripsCount: user._count.trips,
    preferences: user.profile
      ? {
          defaultBudget: user.profile.defaultBudget,
          travelerType: user.profile.travelerType,
          interests: user.profile.interests,
          preferredPace: user.profile.preferredPace,
        }
      : null,
    planUsage: {
      ...access,
      snapTripsUsed: user.snapTripsUsed,
    },
    referral: {
      referralCode,
      referralUrl: `${baseUrl}/auth/signup?ref=${referralCode}`,
      tripCredits: user.tripCredits,
      referralCount,
    },
    recentTrips,
  });
}
