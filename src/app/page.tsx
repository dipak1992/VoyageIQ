import { publicUrl } from "@/lib/public-url";
const url = publicUrl("/");
const title = "Trip budget planner and travel tools";
const description = "Plan a trip with SnapTrip. Check your budget, see which costs are missing and compare destinations before you book.";
export const metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { title, description, url, type: "website", siteName: "SnapTrip" },
  twitter: { title, description, card: "summary_large_image" },
} as const;

import LandingPage from "./home-content";
import { workedExamples } from "@/components/check/examples";
export default function Home() {return <LandingPage samples={workedExamples()} />;}
