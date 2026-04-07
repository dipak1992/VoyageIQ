import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { checkTripAccess } from "@/lib/trip-limits";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const access = await checkTripAccess(user.id);
  return NextResponse.json(access);
}
