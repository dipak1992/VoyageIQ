import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createToken } from "@/lib/auth";

function safeRedirect(value: string | null): string {
  if (!value || /[\t\r\n]/.test(value) || value.includes("\\") || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  let pending;
  try { pending = JSON.parse(req.cookies.get("oauth_return")?.value ?? "null"); } catch { pending = null; }

  if (!environment().clientId || !code || !state || pending?.nonce !== state) {
    return NextResponse.redirect(new URL("/auth/login?error=oauth-failed", environment().origin));
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch(environment().local ? "http://127.0.0.1:3880/oauth/token" : "https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: environment().clientId,
        client_secret: environment().clientSecret,
        redirect_uri: `${environment().origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/auth/login?error=oauth-failed", environment().origin));
    }

    const tokens = await tokenRes.json();

    // Get user info
    const userRes = await fetch(environment().local ? "http://127.0.0.1:3880/oauth/userinfo" : "https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/auth/login?error=oauth-failed", environment().origin));
    }

    const googleUser = await userRes.json();
    if (!googleUser.verified_email || !googleUser.email) throw Error("Email verification required");
    const { email, name, picture } = googleUser;

    // Find or create user
    let user = await prisma.user.findUnique({ where: { email } });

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
      if (user.tripCredits >= 0 && Object.keys(updates).length > 0) {
        await prisma.user.update({ where: { id: user.id }, data: updates });
      }
    }

    const jwt = await createToken({ id: user.id, email: user.email, name: user.name || "" });


    const response = NextResponse.redirect(new URL(safeRedirect(pending.redirect), environment().origin));
    response.cookies.set("oauth_return", "", { path: "/api/auth/google/callback", maxAge: 0 });
    response.cookies.set("token", jwt, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch {
    console.error("Google OAuth error");
    return NextResponse.redirect(new URL("/auth/login?error=oauth-failed", environment().origin));
  }
}
