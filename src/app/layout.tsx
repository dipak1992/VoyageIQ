import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/layout/providers";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SnapTrip — Travel Decision Hub",
    template: "%s | SnapTrip",
  },
  description:
    "Turn travel inspiration into realistic, budget-aware trip plans with confidence scores, cost checks, and Nepal trekking intelligence.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://snaptripai.com"),
  openGraph: {
    title: "SnapTrip — Snap a Photo. Check If the Trip Works.",
    description: "Upload any travel photo. SnapTrip checks cost, ease, season, and fit, then builds a realistic plan you can save.",
    siteName: "SnapTrip",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SnapTrip — Snap a Photo. Check If the Trip Works.",
    description: "Upload any travel photo. SnapTrip checks cost, ease, season, and fit before you plan.",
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
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
