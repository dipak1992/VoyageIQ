import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { verifyCredentials, createToken } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  // The protected fixture lab runs multiple independent sessions per IP.
  const env = environment();
  const lab = env.staging && env.ai === "synthetic";
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const rl = rateLimit(`login:${ip}`, lab ? 60 : 10, 15 * 60 * 1000);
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
    if (lab && !rateLimit(`lab-login:${ip}:${email.toLowerCase()}`, 10, 15 * 60 * 1000).success) {
      return NextResponse.json({ error: "Too many login attempts. Please try again later." }, { status: 429 });
    }
    const user = await verifyCredentials(email, password);
    const token = await createToken(user);
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { emailVerified: true },
    });


    const response = NextResponse.json({ user: { ...user, emailVerified: dbUser?.emailVerified ?? false }, emailVerified: dbUser?.emailVerified ?? false });
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch {
    const message = "Invalid email or password";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
