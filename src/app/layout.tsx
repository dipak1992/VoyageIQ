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
    "Plan your perfect trip with AI. Get personalized destinations, day-by-day itineraries, and budget breakdowns in seconds.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://snaptripai.com"),
  openGraph: {
    title: "SnapTrip — AI Travel Planner",
    description: "Plan your perfect trip with AI. Get personalized destinations, day-by-day itineraries, and budget breakdowns in seconds.",
    siteName: "SnapTrip",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "SnapTrip — AI Travel Planner",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SnapTrip — AI Travel Planner",
    description: "Plan your perfect trip with AI. Get personalized destinations, day-by-day itineraries, and budget breakdowns in seconds.",
    images: ["/og-image.png"],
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
