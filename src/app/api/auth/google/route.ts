import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";

function safeRedirect(value: string | null): string {
  if (!value || /[\t\r\n]/.test(value) || value.includes("\\") || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export async function GET(req: NextRequest) {
  if (!environment().clientId) return NextResponse.redirect(new URL("/auth/login?error=oauth-disabled", environment().origin));
  const redirect = safeRedirect(req.nextUrl.searchParams.get("redirect"));

  const nonce = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: environment().clientId,
    redirect_uri: `${environment().origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state: nonce,
    prompt: "select_account",
  });

  const response = NextResponse.redirect(environment().local ? `http://127.0.0.1:3880/oauth/auth?${params}` : `https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  response.cookies.set("oauth_return", JSON.stringify({ nonce, redirect }), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/api/auth/google/callback", maxAge: 600,
  });
  return response;
}
