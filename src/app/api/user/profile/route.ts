import { deleteOwnedTrips } from "@/lib/delete-owned-trips";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { getStripe } from "@/lib/stripe";
import { boundSession, expireUnpaid } from "@/lib/commerce/abandon";
import { hasActivePremiumAccess } from "@/lib/entitlements";

function normalizeBudget(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  if (typeof value !== "string") return null;

  const budgetMap: Record<string, number> = {
    low: 1000,
    mid: 3000,
    high: 5000,
    premium: 7500,
  };

  return budgetMap[value] ?? null;
}

async function savePreferences(
  userId: string,
  preferences: {
    defaultBudget?: unknown;
    budget?: unknown;
    travelerType?: unknown;
    interests?: unknown;
    preferredPace?: unknown;
  }
) {
  const defaultBudget = normalizeBudget(preferences.defaultBudget ?? preferences.budget);
  const travelerType =
    typeof preferences.travelerType === "string" ? preferences.travelerType : null;
  const preferredPace =
    typeof preferences.preferredPace === "string" ? preferences.preferredPace : null;
  const interests = Array.isArray(preferences.interests)
    ? preferences.interests.filter((i): i is string => typeof i === "string").slice(0, 12)
    : [];

  await prisma.userProfile.upsert({
    where: { userId },
    update: {
      ...(defaultBudget !== null && { defaultBudget }),
      ...(travelerType !== null && { travelerType }),
      ...(preferences.interests !== undefined && { interests }),
      ...(preferredPace !== null && { preferredPace }),
    },
    create: {
      userId,
      defaultBudget,
      travelerType,
      interests,
      preferredPace,
    },
  });
}

// GET — full profile data
export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await verifyToken(token);
  if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      isPremium: true,
      plan: true,
      planExpiresAt: true,
      createdAt: true,
      profile: true,
      _count: { select: { trips: true, savedTrips: true } },
    },
  });

  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const activePremium = hasActivePremiumAccess(user);

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      isPremium: activePremium,
      plan: user.plan,
      planExpiresAt: user.planExpiresAt,
      createdAt: user.createdAt,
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
  });
}

// PATCH — update name
export async function PATCH(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await verifyToken(token);
  if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  if (body.name !== undefined || (body.currentPassword && body.newPassword)) {
    const account = await prisma.user.findUnique({ where: { id: payload.id }, select: { tripCredits: true } });
    if (account && account.tripCredits < 0)
      return NextResponse.json({ error: "Contact support for account review." }, { status: 409 });
  }
  // Update name
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name || name.length < 2 || name.length > 50) {
      return NextResponse.json({ error: "Name must be 2-50 characters" }, { status: 400 });
    }

    await prisma.user.update({ where: { id: payload.id }, data: { name } });
    return NextResponse.json({ success: true, name });
  }

  // Change password
  if (body.currentPassword && body.newPassword) {
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { passwordHash: true },
    });

    if (!user?.passwordHash) {
      return NextResponse.json({ error: "Account uses Google sign-in. Password cannot be changed." }, { status: 400 });
    }

    const valid = await bcrypt.compare(body.currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
    }

    if (body.newPassword.length < 8) {
      return NextResponse.json({ error: "New password must be at least 8 characters" }, { status: 400 });
    }

    const hash = await bcrypt.hash(body.newPassword, 12);
    await prisma.user.update({ where: { id: payload.id }, data: { passwordHash: hash } });
    return NextResponse.json({ success: true });
  }

  // Update preferences
  if (body.preferences) {
    await savePreferences(payload.id, body.preferences);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "No valid update provided" }, { status: 400 });
}

// POST — save onboarding preferences
export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await verifyToken(token);
  if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  await savePreferences(payload.id, body);
  return NextResponse.json({ success: true });
}

// DELETE — delete account
export async function DELETE(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await verifyToken(token);
  if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));

  if (body.confirm !== "DELETE") {
    return NextResponse.json({ error: "Please confirm deletion by sending { confirm: \"DELETE\" }" }, { status: 400 });
  }

  const userId = payload.id;
  const paused = () => NextResponse.json({
    error: "Deletion paused. Contact support to review billing or unused benefits before closing this account.",
  }, { status: 409 });
  const billing = {
    orders: true, stripeSubscriptionId: true, stripeCustomerId: true, tripCredits: true,
    isPremium: true, plan: true, planExpiresAt: true, _count: { select: { purchases: true } },
  } as const;
  const before = await prisma.user.findUnique({ where: { id: userId }, select: billing });
  const blocked = (user: typeof before) => !user || user._count.purchases > 0 ||
    !!user.stripeSubscriptionId || user.tripCredits !== 0 || hasActivePremiumAccess(user) ||
    user.orders.some(order => !["OPEN", "EXPIRED"].includes(order.status) ||
      order.customerId !== user.stripeCustomerId || !order.sessionId || !!order.subscriptionId);
  if (!before || blocked(before)) return paused();

  // Confirm terminal unpaid status at the provider before removing any order link.
  // Neither a client cancel nor a failed asynchronous payment is proof of abandonment.
  try {
    for (const order of before.orders) {
      const stripe = getStripe();
      await expireUnpaid(stripe, order, await boundSession(stripe, order));
    }
  } catch {
    return paused();
  }

  // Serialize with payment fulfillment and check all associations again after I/O.
  const deleted = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId }, select: billing });
    if (!user || blocked(user) || user.orders.length !== before.orders.length ||
        user.orders.some(order => !before.orders.some(previous =>
          previous.id === order.id && previous.sessionId === order.sessionId &&
          previous.customerId === order.customerId))) return false;
    if (user.orders.length) {
      const sessions = user.orders.map(order => order.sessionId!);
      if (await tx.commerceEvent.findFirst({
        where: { objectId: { in: sessions }, status: { not: "EXPIRED" } },
      })) return false;
      // A later notification without an order is retained for review, never relinked by email.
      await tx.checkoutOrder.deleteMany({ where: { userId, sessionId: { in: sessions } } });
    }
    // Trip.user is SetNull. Remove owned trips first, including shared and unsaved versions.
    await deleteOwnedTrips(tx, userId);
    await tx.analyticsEvent.deleteMany({ where: { userId } });
    await tx.user.updateMany({ where: { referredBy: userId }, data: { referredBy: null } });
    await tx.user.delete({ where: { id: userId } });
    return true;
  }, { isolationLevel: "Serializable" });

  if (!deleted) return paused();

  // Clear auth cookie
  const res = NextResponse.json({ success: true });
  res.cookies.set("token", "", { maxAge: 0, path: "/" });
  return res;
}
