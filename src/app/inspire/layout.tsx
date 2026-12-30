import { publicUrl } from "@/lib/public-url";
const url = publicUrl("/inspire");
const title = "Travel inspiration";
const description = "Explore destination guides and compare costs for your next trip.";
export const metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { title, description, url, type: "website", siteName: "SnapTrip" },
  twitter: { title, description, card: "summary_large_image" },
} as const;

export default function Layout({ children }: { children: React.ReactNode }) { return children; }
