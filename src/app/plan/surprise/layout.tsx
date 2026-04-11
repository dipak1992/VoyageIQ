import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Plan My Trip — AI Builds Your Perfect Itinerary",
  description:
    "Tell SnapTrip your budget, duration, and travel vibe — AI handpicks your destination and builds a full personalized itinerary with hotels and day-by-day plans.",
  openGraph: {
    title: "Plan My Trip | SnapTrip AI",
    description:
      "Budget, days, traveler type — SnapTrip AI does the rest. Get a complete trip plan in seconds.",
  },
};

export default function PlanSurpriseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
