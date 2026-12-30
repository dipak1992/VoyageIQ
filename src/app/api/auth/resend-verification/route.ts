import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/email";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (environment().ai === "synthetic") {
    return NextResponse.json({ error: "Email delivery is disabled in this demo." }, { status: 503 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { emailVerified: true, email: true, tripCredits: true },
  });
  if (!dbUser) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (dbUser.emailVerified) return NextResponse.json({ message: "Already verified" });

  if (dbUser.tripCredits < 0) return NextResponse.json({error:"Contact support for account review."}, {status:409});
  const newToken = crypto.randomBytes(32).toString("hex");
  await prisma.user.update({ where: { id: user.id }, data: { verifyToken: newToken } });
  sendVerificationEmail(dbUser.email, newToken).catch(() => console.error("Background request failed"));

  return NextResponse.json({ message: "Verification email sent" });
}
