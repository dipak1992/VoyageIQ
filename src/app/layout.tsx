import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/layout/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SnapTrip — AI Travel Planner",
    template: "%s | SnapTrip",
  },
  description:
    "Free AI trip planner for Nepal, Japan, Bali and 77+ countries. Get a personalized day-by-day itinerary with budget breakdown in seconds — no signup needed.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://snaptripai.com"),
  openGraph: {
    title: "SnapTrip — AI Travel Planner",
    description: "Free AI trip planner for Nepal, Japan, Bali and 77+ countries. Get a personalized day-by-day itinerary with budget breakdown in seconds — no signup needed.",
    siteName: "SnapTrip",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SnapTrip — AI Travel Planner",
    description: "Free AI trip planner for Nepal, Japan, Bali and 77+ countries. Personalized itinerary with budget in seconds.",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
