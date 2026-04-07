import { prisma } from "@/lib/prisma";
import { FREE_TRIPS_PER_MONTH } from "@/lib/stripe";

export interface TripAccess {
  canGenerate: boolean;
  reason?: string;
  plan: string;
  tripsUsed: number;
  tripsLimit: number | null; // null = unlimited
  tripCredits: number;
  isPremium: boolean;
}

export async function checkTripAccess(userId: string): Promise<TripAccess> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      plan: true,
      isPremium: true,
      planExpiresAt: true,
      tripCredits: true,
      monthlyTripsUsed: true,
      monthlyTripsResetAt: true,
    },
  });

  if (!user) {
    return { canGenerate: false, reason: "User not found", plan: "free", tripsUsed: 0, tripsLimit: 0, tripCredits: 0, isPremium: false };
  }

  // Reset monthly counter if new month
  const now = new Date();
  const resetAt = new Date(user.monthlyTripsResetAt);
  let tripsUsed = user.monthlyTripsUsed;

  if (now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear()) {
    await prisma.user.update({
      where: { id: userId },
      data: { monthlyTripsUsed: 0, monthlyTripsResetAt: now },
    });
    tripsUsed = 0;
  }

  // Pro users: check expiry
  const isPro = user.plan === "pro" && (!user.planExpiresAt || user.planExpiresAt > now);
  const isPremium = isPro || user.isPremium;

  if (isPremium) {
    return { canGenerate: true, plan: "pro", tripsUsed, tripsLimit: null, tripCredits: user.tripCredits, isPremium: true };
  }

  // Per-trip credits
  if (user.tripCredits > 0) {
    return { canGenerate: true, plan: user.plan, tripsUsed, tripsLimit: FREE_TRIPS_PER_MONTH, tripCredits: user.tripCredits, isPremium: false };
  }

  // Free tier
  if (tripsUsed < FREE_TRIPS_PER_MONTH) {
    return { canGenerate: true, plan: "free", tripsUsed, tripsLimit: FREE_TRIPS_PER_MONTH, tripCredits: 0, isPremium: false };
  }

  return {
    canGenerate: false,
    reason: `You've used all ${FREE_TRIPS_PER_MONTH} free trips this month. Upgrade to Pro or buy a trip credit.`,
    plan: "free",
    tripsUsed,
    tripsLimit: FREE_TRIPS_PER_MONTH,
    tripCredits: 0,
    isPremium: false,
  };
}

export async function recordTripUsage(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { plan: true, isPremium: true, planExpiresAt: true, tripCredits: true },
  });

  if (!user) return;

  const now = new Date();
  const isPro = (user.plan === "pro" && (!user.planExpiresAt || user.planExpiresAt > now)) || user.isPremium;

  if (isPro) {
    // Pro users: just increment counter for stats
    await prisma.user.update({
      where: { id: userId },
      data: { monthlyTripsUsed: { increment: 1 } },
    });
  } else if (user.tripCredits > 0) {
    // Use a trip credit
    await prisma.user.update({
      where: { id: userId },
      data: { tripCredits: { decrement: 1 }, monthlyTripsUsed: { increment: 1 } },
    });
  } else {
    // Free tier: increment monthly usage
    await prisma.user.update({
      where: { id: userId },
      data: { monthlyTripsUsed: { increment: 1 } },
    });
  }
}
