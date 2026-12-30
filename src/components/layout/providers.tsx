"use client";
import { SyntheticTravel } from "../synthetic-travel";
import { LocalMeasurement } from "./local-measurement";

import { useEffect, useState } from "react";
import { ViewTransition } from "react";
import { SiteShell } from "@/experience/shell/site-shell";
import { usePathname } from "next/navigation";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import {toolPages} from "@/lib/tools/paths";
import { VerifyBanner } from "./verify-banner";
import { PushPrompt } from "@/components/push-prompt";

// ─── PWA Install Prompt ────────────────────────────────
function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<Event | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Don't show if already installed or dismissed recently
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    try { if (localStorage.getItem("pwa_dismiss") && Date.now() - Number(localStorage.getItem("pwa_dismiss")) < 7 * 86400000) return; } catch { return; }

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
    await (deferredPrompt as BeforeInstallPromptEvent).userChoice;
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
            <p className="text-xs text-slate-500 mt-0.5">Open SnapTrip from your home screen. Trips require internet.</p>
          </div>
          <button type="button" aria-label="Dismiss install prompt" onClick={handleDismiss} className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100">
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

type ShellProps = { children: React.ReactNode; synthetic: boolean; journey:boolean };

function AppShell({ children, synthetic, journey }: ShellProps) {
  const pathname = usePathname();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const calculator=toolPages.includes(pathname);
  const hideFooter = pathname==="/plan/check" || [
    "/account",
    "/budget",
    "/bucket-list",
    "/chat",
    "/dashboard",
    "/notifications",
    "/shared",
    "/trips",
  ].some((path) => pathname === path || pathname.startsWith(`${path}/`));

  return (
    <AuthProvider>
      {process.env.NEXT_PUBLIC_ST1D_LOCAL === "1" && <LocalMeasurement />}
      <Navigation journey={journey} focused={hideFooter} synthetic={synthetic}>
        <ViewTransition>{children}</ViewTransition>
      </Navigation>
      {!calculator && !synthetic && <PushPrompt />}
      {!calculator && !synthetic && <PwaInstallBanner />}
    </AuthProvider>
  );
}

function Navigation({children, focused, synthetic, journey}:ShellProps & {focused:boolean}) {
  const { user } = useAuth();
  return <SiteShell journey={journey} user={user} focused={focused} banner={<VerifyBanner mailDisabled={synthetic} />}>{children}</SiteShell>;
}

export function Providers(props: ShellProps) {
  return <SyntheticTravel value={props.synthetic}><AppShell {...props} /></SyntheticTravel>;
}
