import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nepal Travel Guide — Treks, Permits & Hidden Gems",
  description:
    "Plan your Nepal adventure with AI. Discover hidden trekking routes, get permit costs, and build a custom itinerary for Everest Base Camp, Annapurna, and beyond.",
  openGraph: {
    title: "Nepal Travel Guide — Treks, Permits & Hidden Gems",
    description:
      "Plan your Nepal adventure with AI. Discover hidden trekking routes, get permit costs, and build a custom itinerary for Everest Base Camp, Annapurna, and beyond.",
    url: "https://snaptripai.com/nepal",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nepal Travel Guide — AI Trip Planner",
    description:
      "Plan your Nepal adventure with AI. Trek guides, permit costs, hidden gems and custom itineraries.",
  },
  icons: {
    icon: [
      { url: "/favicon-nepal.svg", type: "image/svg+xml" },
    ],
    apple: "/favicon-nepal.svg",
  },
  alternates: {
    canonical: "https://snaptripai.com/nepal",
  },
  keywords: [
    "Nepal trekking",
    "Everest Base Camp trek",
    "Annapurna Circuit",
    "Nepal travel guide",
    "Nepal permits",
    "Nepal hidden gems",
    "Nepal itinerary",
  ],
};

export default function NepalLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
