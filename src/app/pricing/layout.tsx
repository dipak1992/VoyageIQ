import { publicUrl } from "@/lib/public-url";
const url = publicUrl("/pricing");
const title = "Trip planning prices";
const description = "Compare free planning, single trip benefits and trip packs before checkout.";
export const metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { title, description, url, type: "website", siteName: "SnapTrip" },
  twitter: { title, description, card: "summary_large_image" },
} as const;

export default function Layout({ children }: { children: React.ReactNode }) { return children; }
