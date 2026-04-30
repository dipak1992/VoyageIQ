import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Plan My Trip — Find a Realistic Trip You Can Take",
  description:
    "Tell SnapTrip your budget, duration, and travel vibe — AI checks cost, ease, season, and fit before building the plan.",
  openGraph: {
    title: "Plan My Trip | SnapTrip AI",
    description:
      "Budget, days, traveler type — SnapTrip finds realistic destinations and shows what to do next.",
  },
};

export default function PlanSurpriseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
