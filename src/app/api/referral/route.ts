import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await verifyToken(token);
  if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { referralCode: true, tripCredits: true },
  });

  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (user.tripCredits < 0) return NextResponse.json({error:"Contact support for a credit balance review."}, {status:409});
  // Auto-generate referral code if user doesn't have one
  if (!user.referralCode) {
    const code = `snap_${payload.id.slice(0, 8)}_${Date.now().toString(36)}`;
    user = await prisma.user.update({
      where: { id: payload.id },
      data: { referralCode: code },
      select: { referralCode: true, tripCredits: true },
    });
  }

  const baseUrl = environment().origin;
  const referralUrl = `${baseUrl}/auth/signup?ref=${user.referralCode}`;

  // Count how many users were referred
  const referralCount = await prisma.user.count({
    where: { referredBy: payload.id },
  });

  return NextResponse.json({
    referralCode: user.referralCode,
    referralUrl,
    tripCredits: user.tripCredits,
    referralCount,
  });
}
