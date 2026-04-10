import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payload = await verifyToken(token);
  if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { referralCode: true, tripCredits: true },
  });

  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://snaptripai.com";
  const referralUrl = user.referralCode
    ? `${baseUrl}/auth/signup?ref=${user.referralCode}`
    : null;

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
