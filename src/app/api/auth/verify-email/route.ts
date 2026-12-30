import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(new URL("/auth/login?error=invalid-token", environment().origin));
  }

  const user = await prisma.user.findUnique({ where: { verifyToken: token } });
  if (!user || user.tripCredits < 0) {
    return NextResponse.redirect(new URL("/auth/login?error=invalid-token", environment().origin));
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, verifyToken: null },
  });

  return NextResponse.redirect(new URL("/dashboard?verified=true", environment().origin));
}
