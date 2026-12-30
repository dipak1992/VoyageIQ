import { publicUrl } from "@/lib/public-url";
import Link from "next/link";
import { Explore } from "@/experience/explore/explore";
import { photoFor } from "@/experience/assets/photos";
import { getAllDestinationCodes, getDestinationContent } from "@/lib/destinations/content";
import { getCountryByCode } from "@/lib/countries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Realistic Travel Destinations",
  description:
    "Browse destination guides, sample routes and travel seasons. Check your trip budget with your own prices.",
  alternates: { canonical: publicUrl(`/destinations`) },
  openGraph: {
    url: publicUrl(`/destinations`),
    title: "Travel Destinations | SnapTrip",
    description: "Browse destination ideas and turn them into realistic trip checks.",
  },
};

export default function DestinationsPage() {
  const places = getAllDestinationCodes().flatMap(code => {
    const country = getCountryByCode(code);
    const guide = getDestinationContent(code);
    if (!country || !guide) return [];
    return [{
      code, name: country.name, region: country.continent, guide: true,
      bestTime: guide.bestTime, photo: photoFor(country.name),
      searchTerms: [guide.tagline, guide.description, guide.bestTime, ...guide.highlights.map(h => h.title)].join(" "),
    }];
  });

  return (
    <div className="st-wrap py-9">
      <h1 className="st-display">Destination guides</h1>
      <p className="st-lead mt-3 mb-7 max-w-2xl">
        Explore sample routes and places to visit. Choose a guide to check your budget using your own prices.
      </p>
      <Explore places={places} />
      <section aria-labelledby="next-trip" className="mt-14 rounded-surface bg-sunk p-6 md:p-9">
        <h2 id="next-trip" className="st-title">Still deciding where to go?</h2>
        <div className="mt-3 flex flex-wrap gap-x-7 font-semibold text-sea underline underline-offset-4">
          {[
            ["/inspire", "Find trip ideas"], ["/snap-trip", "Start from a photo"],
            ["/explore", "Explore all countries"], ["/dashboard", "My dashboard"],
          ].map(([href, label]) => (
            <Link key={href} href={href} prefetch={false} className="inline-flex min-h-12 items-center">{label}</Link>
          ))}
        </div>
      </section>
    </div>
  );
}
