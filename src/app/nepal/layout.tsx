import { publicUrl } from "@/lib/public-url";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nepal Travel Guide — Treks, Permits & Hidden Gems",
  description:
    "Explore Nepal trek guides, listed seasons, altitude and permit considerations for Everest Base Camp, Annapurna and other routes.",
  openGraph: {
    title: "Nepal Travel Guide — Treks, Permits & Hidden Gems",
    description:
      "Explore Nepal trek guides, listed seasons, altitude and permit considerations for Everest Base Camp, Annapurna and other routes.",
    url: publicUrl(`/nepal`),
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nepal Travel Guide — Treks and permits",
    description:
      "Explore Nepal route guides and review altitude, difficulty and permit considerations.",
  },
  icons: {
    icon: [
      { url: "/favicon-nepal.svg", type: "image/svg+xml" },
    ],
    apple: "/favicon-nepal.svg",
  },
  alternates: {
    canonical: publicUrl(`/nepal`),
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
