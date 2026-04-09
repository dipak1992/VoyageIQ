import { NextRequest, NextResponse } from "next/server";
import { createUser, createToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { z } from "zod";
import crypto from "crypto";
import { track, EVENTS } from "@/lib/analytics";
import { getPostHogClient } from "@/lib/posthog-server";

const registerSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().min(1, "Name is required"),
});

export async function POST(req: NextRequest) {
  // Rate limit: 5 signups per IP per hour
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

    const { email, password, name } = parsed.data;
    const user = await createUser(email, password, name);
    const token = await createToken(user);

    // Send verification email (fire-and-forget)
    const verifyToken = crypto.randomBytes(32).toString("hex");
    prisma.user.update({ where: { id: user.id }, data: { verifyToken } }).then(() => {
      sendVerificationEmail(email, verifyToken).catch(console.error);
    }).catch(console.error);

    track(EVENTS.SIGNUP, user.id, { method: "email" });

    const posthog = getPostHogClient();
    posthog.identify({ distinctId: user.id, properties: { email: user.email, name: user.name } });
    posthog.capture({ distinctId: user.id, event: "user_signed_up", properties: { method: "email" } });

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
