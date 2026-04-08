"use client";

import { AuthProvider } from "@/hooks/use-auth";
import { Header } from "./header";
import { Footer } from "./footer";
import { MayaFab } from "./maya-fab";
import { VerifyBanner } from "./verify-banner";

export function Providers({ children }: { children: React.ReactNode }) {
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
