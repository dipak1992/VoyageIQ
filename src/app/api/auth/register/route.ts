import { NextRequest, NextResponse } from "next/server";
import { createUser, createToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail, sendWelcomeSequence, notifyAdminNewSignup } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { z } from "zod";
import crypto from "crypto";
import { track, EVENTS } from "@/lib/analytics";
import { getPostHogClient } from "@/lib/posthog-server";

const registerSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().min(1, "Name is required"),
  referralCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(`register:${ip}`, 5, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many signup attempts. Please try again later." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { email, password, name, referralCode: incomingRef } = parsed.data;
    const user = await createUser(email, password, name);
    const token = await createToken(user);

    // Generate unique referral code for this new user
    const newReferralCode = crypto.randomBytes(5).toString("hex"); // 10-char code

    // Handle incoming referral: credit both sides
    let referredById: string | null = null;
    if (incomingRef) {
      const referrer = await prisma.user.findUnique({
        where: { referralCode: incomingRef },
        select: { id: true },
      });
      if (referrer && referrer.id !== user.id) {
        referredById = referrer.id;
        // Credit referrer +1 trip
        prisma.user.update({
          where: { id: referrer.id },
          data: { tripCredits: { increment: 1 } },
        }).catch(console.error);
      }
    }

    // Save referral code + referredBy + verifyToken in one update
    const verifyToken = crypto.randomBytes(32).toString("hex");
    prisma.user.update({
      where: { id: user.id },
      data: {
        verifyToken,
        referralCode: newReferralCode,
        referredBy: referredById,
        // Give referred user a free trip credit too
        ...(referredById ? { tripCredits: { increment: 1 } } : {}),
      },
    }).then(() => {
      sendVerificationEmail(email, verifyToken).catch(console.error);
      sendWelcomeSequence(email, name, newReferralCode).catch(console.error);
      notifyAdminNewSignup(email, name, !!referredById).catch(console.error);
    }).catch(console.error);

    track(EVENTS.SIGNUP, user.id, { method: "email", referred: !!referredById });

    const posthog = getPostHogClient();
    posthog.identify({ distinctId: user.id, properties: { email: user.email, name: user.name } });
    posthog.capture({ distinctId: user.id, event: "user_signed_up", properties: { method: "email", referred: !!referredById } });

    const response = NextResponse.json({ user, emailVerified: false });
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Registration failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
