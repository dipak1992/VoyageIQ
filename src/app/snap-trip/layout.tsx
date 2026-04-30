import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Snap Trip — Drop a Photo, Check If the Trip Works",
  description:
    "Upload any travel photo from Instagram, TikTok, or Pinterest. SnapTrip checks cost, ease, season, and fit before building a realistic plan.",
  openGraph: {
    title: "Snap Trip | SnapTrip AI",
    description:
      "Drop a travel photo, get a realistic trip check with budget, ease, season, and fit signals.",
  },
};

export default function SnapTripLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
