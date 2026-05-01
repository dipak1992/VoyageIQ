import { NextRequest, NextResponse } from "next/server";
import { verifyCredentials, createToken } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { z } from "zod";
import { getPostHogClient } from "@/lib/posthog-server";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  // Rate limit: 10 attempts per 15 min per IP
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(`login:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many login attempts. Please try again later." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const user = await verifyCredentials(email, password);
    const token = await createToken(user);
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { emailVerified: true },
    });

    const posthog = getPostHogClient();
    posthog.identify({ distinctId: user.id, properties: { email: user.email, name: user.name } });
    posthog.capture({ distinctId: user.id, event: "user_logged_in", properties: { method: "email" } });

    const response = NextResponse.json({ user: { ...user, emailVerified: dbUser?.emailVerified ?? false }, emailVerified: dbUser?.emailVerified ?? false });
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Login failed";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
