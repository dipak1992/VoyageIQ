import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Explore Trips",
  description:
    "Browse real AI-generated travel itineraries from the SnapTrip community. Find inspiration for your next trip to Japan, Europe, South America, and more.",
  openGraph: {
    title: "Explore Trips | SnapTrip",
    description:
      "Browse real AI-generated travel itineraries. Find inspiration, save favorites, or duplicate and make them your own.",
  },
};

export default function ExploreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
