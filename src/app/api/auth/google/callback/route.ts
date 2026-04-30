import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createToken } from "@/lib/auth";
import { getPostHogClient } from "@/lib/posthog-server";

function safeRedirect(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = safeRedirect(req.nextUrl.searchParams.get("state"));

  if (!code) {
    return NextResponse.redirect(new URL("/auth/login?error=oauth-failed", req.url));
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/auth/login?error=oauth-failed", req.url));
    }

    const tokens = await tokenRes.json();

    // Get user info
    const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/auth/login?error=oauth-failed", req.url));
    }

    const googleUser = await userRes.json();
    const { email, name, picture } = googleUser;

    // Find or create user
    let user = await prisma.user.findUnique({ where: { email } });
    const isNewUser = !user;

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name: name || email.split("@")[0],
          passwordHash: "", // OAuth users don't have passwords
          avatarUrl: picture || null,
          emailVerified: true,
        },
      });
    } else {
      // Update avatar if missing, mark email as verified
      const updates: Record<string, unknown> = {};
      if (!user.avatarUrl && picture) updates.avatarUrl = picture;
      if (!user.emailVerified) updates.emailVerified = true;
      if (Object.keys(updates).length > 0) {
        await prisma.user.update({ where: { id: user.id }, data: updates });
      }
    }

    const jwt = await createToken({ id: user.id, email: user.email, name: user.name || "" });

    const posthog = getPostHogClient();
    posthog.identify({ distinctId: user.id, properties: { email: user.email, name: user.name || "" } });
    posthog.capture({ distinctId: user.id, event: "google_auth", properties: { is_new_user: isNewUser } });

    const response = NextResponse.redirect(new URL(state, req.url));
    response.cookies.set("token", jwt, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch (err) {
    console.error("Google OAuth error:", err);
    return NextResponse.redirect(new URL("/auth/login?error=oauth-failed", req.url));
  }
}
