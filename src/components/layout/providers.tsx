"use client";

import { useEffect } from "react";
import { Suspense } from "react";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { Header } from "./header";
import { Footer } from "./footer";
import { MayaFab } from "./maya-fab";
import { VerifyBanner } from "./verify-banner";
import { PostHogProvider, PostHogPageView } from "./posthog-provider";
import posthog from "posthog-js";

function UserIdentifier() {
  const { user } = useAuth();
  useEffect(() => {
    if (user) {
      posthog.identify(user.id, { email: user.email, name: user.name });
    } else {
      posthog.reset();
    }
  }, [user]);
  return null;
}

function AppShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <AuthProvider>
      <UserIdentifier />
      <Header />
      <VerifyBanner />
      <main className="flex-1">{children}</main>
      <Footer />
      <MayaFab />
    </AuthProvider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PostHogProvider>
      <Suspense>
        <PostHogPageView />
      </Suspense>
      <AppShell>{children}</AppShell>
    </PostHogProvider>
  );
}
