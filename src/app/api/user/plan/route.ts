import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkTripAccess } from "@/lib/trip-limits";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [access, dbUser] = await Promise.all([
    checkTripAccess(user.id),
    prisma.user.findUnique({
      where: { id: user.id },
      select: { snapTripsUsed: true },
    }),
  ]);

  return NextResponse.json({
    ...access,
    snapTripsUsed: dbUser?.snapTripsUsed ?? 0,
  });
}
