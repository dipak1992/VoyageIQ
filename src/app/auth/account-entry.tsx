"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthForm } from "@/experience/commerce/auth-form";
import { Notice } from "@/experience/ui/feedback";
import { useAuth } from "@/hooks/use-auth";

function safeRedirect(value: string | null) {
  if (!value || /[\t\r\n]/.test(value) || value.includes("\\") || !value.startsWith("/") || value.startsWith("//")) return;
  return value;
}

export function AccountEntry({ mode, google }: { mode: "login" | "signup"; google: boolean }) {
  const { user, loading, login, signup } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const redirect = safeRedirect(params.get("redirect"));
  const query = redirect ? "?redirect=" + encodeURIComponent(redirect) : "";
  const check = redirect === "/plan/check";
  const oauthError = params.get("error");
  useEffect(() => {
    if (!loading && user) router.replace(redirect || "/dashboard");
  }, [loading, redirect, router, user]);

  if (loading || user) return <p role="status" className="p-8 text-center">Checking your session…</p>;

  return (
    <div className="mx-auto max-w-md space-y-6 px-5 py-10 md:py-16">
      {oauthError === "oauth-failed" && <Notice tone="error" live>Google sign-in failed. Please try again.</Notice>}
      {oauthError === "oauth-disabled" && <Notice>Google sign-in is unavailable. Use your email instead.</Notice>}
      <AuthForm mode={mode}
        redirect={redirect}
        googleHref={google && !check ? "/api/auth/google" + query : undefined}
        returnTo={check ? "Continue to your budget check. No itinerary will be generated when you sign in."
          : redirect?.startsWith("/plan/") ? "Continue planning your itinerary."
          : redirect?.startsWith("/trip/") ? "Continue to the shared trip."
          : redirect?.startsWith("/pricing") ? "Review your planning options before checkout." : undefined}
        onSubmit={async ({ name, email, password }) => {
          try {
            if (mode === "signup") await signup(email, password, name, params.get("ref") || undefined);
            else await login(email, password);
            return null;
          } catch (error) {
            return error instanceof Error ? error.message : "Please try again.";
          }
        }}
      />
    </div>
  );
}
