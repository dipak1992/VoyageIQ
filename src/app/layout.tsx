import {AvailabilityProvider} from "@/components/availability";
import {enabled} from "@/lib/flights/config";
import { environment } from "@/lib/environment";
import { PUBLIC_ORIGIN } from "@/lib/public-url";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "@/components/layout/providers";

const archivo = localFont({ src: "./fonts/archivo.woff2", variable: "--font-st", weight: "100 900", display: "swap" });
const inter = localFont({ src: "./fonts/inter.woff2", variable: "--font-sans", weight: "100 900", preload:false });
const geistMono = localFont({ src: "./fonts/geist-mono.woff2", variable: "--font-geist-mono", weight: "100 900", preload:false });

export const metadata: Metadata = {
  title: {
    default: "SnapTrip — Travel Decision Hub",
    template: "%s | SnapTrip",
  },
  description:
    "Turn travel inspiration into realistic, budget-aware trip plans with planning estimates, cost checks, and Nepal trekking intelligence.",
  metadataBase: new URL(PUBLIC_ORIGIN),
  openGraph: {
    title: "SnapTrip — Check your trip budget",
    description: "See your group’s estimated total, what you’ve paid and what’s missing before you book.",
    siteName: "SnapTrip",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SnapTrip — Check your trip budget",
    description: "See your group’s estimated total, what you’ve paid and what’s missing before you book.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SnapTrip",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const env = environment();
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {(env.staging || env.ai === "synthetic") && (
          <div data-synthetic-travel className="bg-amber-100 px-3 py-1 text-center text-xs font-bold text-amber-950">
            SYNTHETIC TRAVEL DATA · Demo only. Prices and recommendations are illustrative.
          </div>
        )}
        <AvailabilityProvider flights={enabled()} photo={env.ai!=="off"}>
          <Providers journey={!env.production} synthetic={env.ai === "synthetic"}>{children}</Providers>
        </AvailabilityProvider>
      </body>
    </html>
  );
}
