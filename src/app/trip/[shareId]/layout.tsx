import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shared itinerary",
  description: "View a shared SnapTrip itinerary.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function SharedTripLayout({ children }: { children: React.ReactNode }) {
  return children;
}
