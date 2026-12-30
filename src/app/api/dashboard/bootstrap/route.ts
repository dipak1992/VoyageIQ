import { environment } from "@/lib/environment";
import { snapshot } from "@/lib/decision/snapshot";
import { totalLabel } from "@/lib/decision/display";
import { tripScope } from "@/lib/trip-access";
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
      where: { userId: payload.id, trip: tripScope(payload.id) },
      take: 3,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        destinationSlug: true,
        createdAt: true,
        trip: {
          select: {
            id: true,
            userId: true,
            shareId: true, decisionSnapshot: true, decisionStale: true,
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
  if (!referralCode && user.tripCredits >= 0) {
    referralCode = `snap_${payload.id.slice(0, 8)}_${Date.now().toString(36)}`;
    await prisma.user.update({
      where: { id: payload.id },
      data: { referralCode },
      select: { id: true },
    });
  }

  const baseUrl = environment().origin;
  const recentTrips = recentSavedTrips
    .map((saved) => {
      const trip = saved.trip;
      if(trip.id.startsWith("check-st4b-"))return null;
      const decision = trip.userId === payload.id && !trip.decisionStale ? snapshot(trip.decisionSnapshot)?.decision : undefined;
      const td =
        trip.destinations.find((dest) => dest.destinationSlug === saved.destinationSlug) ??
        trip.destinations[0];
      if (!td) return null;

      return {
        id: trip.id,
        savedId: saved.id,
        destinationSlug: td.destinationSlug,
        shareId: trip.userId === payload.id ? trip.shareId : null,
          isOwner: trip.userId === payload.id,
        savedAt: saved.createdAt.toISOString(),
        name: td.destination.name,
        country: td.destination.country,
        continent: td.destination.continent,
        imageUrl: td.destination.imageUrl,
        daysAllocated: td.daysAllocated,
        estimate: totalLabel(decision), overBudget: decision?.state === "OVER_BUDGET",
        rank: td.rank,
        input: trip.userId === payload.id ? trip.input : null,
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
      referralUrl: referralCode ? `${baseUrl}/auth/signup?ref=${referralCode}` : "",
      tripCredits: user.tripCredits,
      referralCount,
    },
    recentTrips,
  });
}
