import { environment } from "./environment";
import { Conflict, type Tx } from "./commerce/core";
import type { TripSeries } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { FREE_TRIPS_PER_MONTH } from "@/lib/stripe";
import { hasActivePremiumAccess } from "@/lib/entitlements";

export const creditReview = "Your trip credit balance needs review. Contact support before planning or buying credits. Existing trips are still available.";

export interface TripAccess {
  canGenerate: boolean;
  reason?: string;
  plan: string;
  tripsUsed: number;
  tripsLimit: number | null; // null = unlimited
  tripCredits: number;
  isPremium: boolean;
}

export async function checkTripAccess(userId: string, db: Tx = prisma): Promise<TripAccess> {
  const user = await db.user.findUnique({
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
    return {
      canGenerate: false,
      reason: "User not found",
      plan: "free",
      tripsUsed: 0,
      tripsLimit: 0,
      tripCredits: 0,
      isPremium: false,
    };
  }

  const now = new Date();
  const tripsUsed =
    now.toISOString().slice(0, 7) === new Date(user.monthlyTripsResetAt).toISOString().slice(0, 7)
      ? user.monthlyTripsUsed
      : 0;

  // Pro users: check expiry
  const isPremium = hasActivePremiumAccess(user, now);

  if (isPremium) {
    return {
      canGenerate: true,
      plan: "pro",
      tripsUsed,
      tripsLimit: null,
      tripCredits: user.tripCredits,
      isPremium: true,
    };
  }

  // Only a seeded server ID can model a pre-constraint balance. Never store
  // negative credit or allow this simulation to grant a benefit.
  if (userId.startsWith("legacy-review-") && environment().staging && environment().ai === "synthetic") {
    user.tripCredits = -1;
  }
  if (user.tripCredits < 0) {
    return { canGenerate: false, plan: "free", tripsUsed, tripsLimit: FREE_TRIPS_PER_MONTH,
      tripCredits: user.tripCredits, isPremium: false, reason: creditReview };
  }

  // Per-trip credits
  if (user.tripCredits > 0) {
    return {
      canGenerate: true,
      plan: "free",
      tripsUsed,
      tripsLimit: FREE_TRIPS_PER_MONTH,
      tripCredits: user.tripCredits,
      isPremium: false,
    };
  }

  // Free tier
  if (tripsUsed < FREE_TRIPS_PER_MONTH) {
    return {
      canGenerate: true,
      plan: "free",
      tripsUsed,
      tripsLimit: FREE_TRIPS_PER_MONTH,
      tripCredits: 0,
      isPremium: false,
    };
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

export function benefit(access: TripAccess, revision: boolean, series?: TripSeries | null, nepal = false) {
  if (revision && series?.grantSource && !series.revokedAt) return "included";
  if (!revision && nepal) return "nepal";
  if (access.isPremium) return "membership";
  if (access.tripCredits < 0) return null;
  if (!revision && access.tripsUsed < FREE_TRIPS_PER_MONTH) return "monthly";
  if (revision && series?.revokedAt) return null;
  if (access.tripCredits > 0) return "credit";
  return null;
}

export function rights(
  access: TripAccess,
  trip: { id: string; parentId: string | null; series: TripSeries | null },
) {
  const series = trip.series;
  const accessType = benefit(access, true, series);
  return {
    seriesId: series?.id ?? trip.id,
    headId: series?.headId ?? trip.id,
    sequence: series?.sequence ?? 0,
    parentId: series ? trip.parentId : null,
    allDays: true,
    canExport: true,
    canModify: !!accessType && (!series || series.headId === trip.id),
    creditRequired: accessType === "credit",
    included: accessType === "included",
  };
}

// Must run under withAccount in the same transaction as the successful save.
export async function consume(
  tx: Tx,
  userId: string,
  access: TripAccess,
  choice: NonNullable<ReturnType<typeof benefit>>,
) {
  if (choice === "monthly")
    await tx.user.update({
      where: { id: userId },
      data: { monthlyTripsUsed: access.tripsUsed + 1, monthlyTripsResetAt: new Date() },
    });
  if (choice !== "credit") return {};
  const paid = await tx.commercialPurchase.findFirst({
    where: { userId, remaining: { gt: 0 } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const used = await tx.user.updateMany({
    where: { id: userId, tripCredits: { gt: 0 } },
    data: { tripCredits: { decrement: 1 } },
  });
  if (!used.count) throw new Conflict("Balance changed. Review your account.");
  if (paid)
    await tx.commercialPurchase.update({
      where: { id: paid.id, remaining: { gt: 0 } },
      data: { remaining: { decrement: 1 } },
    });
  return {
    grantSource: paid?.product ?? "unallocated",
    purchaseId: paid?.id,
    grantedAt: new Date(),
    revokedAt: null,
  };
}
