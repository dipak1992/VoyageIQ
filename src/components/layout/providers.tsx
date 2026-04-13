"use client";

import { useEffect, useState } from "react";
import { Suspense } from "react";
import { ViewTransition } from "react";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { Header } from "./header";
import { Footer } from "./footer";
import { MayaFab } from "./maya-fab";
import { VerifyBanner } from "./verify-banner";
import { PostHogProvider, PostHogPageView } from "./posthog-provider";
import { PushPrompt } from "@/components/push-prompt";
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

// ─── PWA Install Prompt ────────────────────────────────
function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<Event | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Don't show if already installed or dismissed recently
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    if (localStorage.getItem("pwa_dismiss") && Date.now() - Number(localStorage.getItem("pwa_dismiss")) < 7 * 86400000) return;

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Delay showing the banner so it doesn't interrupt first interaction
      setTimeout(() => setShow(true), 8000);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    (deferredPrompt as BeforeInstallPromptEvent).prompt();
    const result = await (deferredPrompt as BeforeInstallPromptEvent).userChoice;
    if (result.outcome === "accepted") {
      posthog.capture("pwa_installed");
    }
    setShow(false);
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShow(false);
    localStorage.setItem("pwa_dismiss", String(Date.now()));
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-sm animate-in slide-in-from-bottom-4 duration-500">
      <div className="rounded-2xl bg-white border border-slate-200 shadow-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-pink-500">
            <span className="text-lg">✈️</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-900">Add SnapTrip to Home Screen</p>
            <p className="text-xs text-slate-500 mt-0.5">Instant access to your trips — works offline too</p>
          </div>
          <button onClick={handleDismiss} className="shrink-0 text-slate-400 hover:text-slate-600">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            onClick={handleInstall}
            className="flex-1 rounded-lg bg-gradient-to-r from-violet-600 to-pink-600 px-3 py-2 text-xs font-bold text-white hover:from-violet-700 hover:to-pink-700 transition-colors"
          >
            Install App
          </button>
          <button
            onClick={handleDismiss}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}

// Type for beforeinstallprompt event
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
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
      <ViewTransition>
        <main className="flex-1">{children}</main>
      </ViewTransition>
      <Footer />
      <MayaFab />
      <PushPrompt />
      <PwaInstallBanner />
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
