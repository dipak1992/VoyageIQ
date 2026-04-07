"use client";

import { AuthProvider } from "@/hooks/use-auth";
import { Header } from "./header";
import { MayaFab } from "./maya-fab";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Header />
      <main className="flex-1">{children}</main>
      <MayaFab />
    </AuthProvider>
  );
}
