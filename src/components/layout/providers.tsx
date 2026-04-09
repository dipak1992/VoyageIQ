"use client";

import { useEffect } from "react";
import { AuthProvider } from "@/hooks/use-auth";
import { Header } from "./header";
import { Footer } from "./footer";
import { MayaFab } from "./maya-fab";
import { VerifyBanner } from "./verify-banner";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <AuthProvider>
      <Header />
      <VerifyBanner />
      <main className="flex-1">{children}</main>
      <Footer />
      <MayaFab />
    </AuthProvider>
  );
}
