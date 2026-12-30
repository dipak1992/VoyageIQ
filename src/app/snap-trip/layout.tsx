import { publicUrl } from "@/lib/public-url";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trip planning options",
  description:
    "Find planning options and compare your trip costs with your budget.",
  alternates: { canonical: publicUrl(`/snap-trip`) },
  openGraph: {
    url: publicUrl(`/snap-trip`),
    title: "Snap Trip | SnapTrip AI",
    description:
      "Check travel costs and discover destinations.",
  },
};

export default function SnapTripLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
