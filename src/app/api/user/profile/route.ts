import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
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

  // Delete user and all related data (cascades via Prisma)
  await prisma.user.delete({ where: { id: payload.id } });

  // Clear auth cookie
  const res = NextResponse.json({ success: true });
  res.cookies.set("token", "", { maxAge: 0, path: "/" });
  return res;
}
