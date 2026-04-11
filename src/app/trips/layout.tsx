import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Trips — Your Saved Itineraries",
  description:
    "View and manage all your AI-generated travel itineraries. Revisit, customize, or share your trip plans anytime.",
  openGraph: {
    title: "My Trips | SnapTrip AI",
    description: "All your personalized AI travel plans in one place.",
  },
};

export default function TripsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
