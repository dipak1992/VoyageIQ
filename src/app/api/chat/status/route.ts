import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasActivePremiumAccess } from "@/lib/entitlements";

const FREE_MAYA_LIMIT = 5;

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await verifyToken(token);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      isPremium: true,
      plan: true,
      planExpiresAt: true,
      mayaMessagesUsed: true,
      mayaMessagesResetAt: true,
    },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const now = new Date();
  const isPro = hasActivePremiumAccess(dbUser, now);

  // Reset monthly Maya counter if new month
  let mayaUsed = dbUser.mayaMessagesUsed;
  const resetAt = new Date(dbUser.mayaMessagesResetAt);
  if (
    now.getMonth() !== resetAt.getMonth() ||
    now.getFullYear() !== resetAt.getFullYear()
  ) {
    await prisma.user.updateMany({
      where: { id: user.id, mayaMessagesResetAt:resetAt },
      data: { mayaMessagesUsed: 0, mayaMessagesResetAt: now },
    });
    mayaUsed = 0;
  }

  return NextResponse.json({
    isPro,
    used: mayaUsed,
    limit: isPro ? null : FREE_MAYA_LIMIT,
    remaining: isPro ? null : Math.max(0, FREE_MAYA_LIMIT - mayaUsed),
  });
}
