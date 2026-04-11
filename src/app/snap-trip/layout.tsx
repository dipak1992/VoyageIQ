import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Snap Trip — Drop a Photo, Get a Full Itinerary",
  description:
    "Upload any travel photo — Instagram, TikTok, or Pinterest — and SnapTrip AI builds your full day-by-day itinerary with hotels and budget breakdown in seconds.",
  openGraph: {
    title: "Snap Trip | SnapTrip AI",
    description:
      "The world's first Snap-to-Trip AI. Drop a photo, get a personalized travel plan instantly.",
  },
};

export default function SnapTripLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
