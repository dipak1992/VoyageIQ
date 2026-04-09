import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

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
      createdAt: true,
      profile: true,
      _count: { select: { trips: true, savedTrips: true } },
    },
  });

  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      isPremium: user.isPremium,
      plan: user.plan,
      createdAt: user.createdAt,
      tripCount: user._count.trips,
      savedTripCount: user._count.savedTrips,
    },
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
    const p = body.preferences;
    await prisma.userProfile.upsert({
      where: { userId: payload.id },
      update: {
        ...(p.defaultBudget !== undefined && { defaultBudget: p.defaultBudget }),
        ...(p.travelerType !== undefined && { travelerType: p.travelerType }),
        ...(p.interests !== undefined && { interests: p.interests }),
        ...(p.preferredPace !== undefined && { preferredPace: p.preferredPace }),
      },
      create: {
        userId: payload.id,
        defaultBudget: p.defaultBudget || null,
        travelerType: p.travelerType || null,
        interests: p.interests || [],
        preferredPace: p.preferredPace || null,
      },
    });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "No valid update provided" }, { status: 400 });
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
