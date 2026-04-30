import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import { getAllDestinationCodes, getDestinationContent } from "@/lib/destinations/content";
import { getCountryByCode } from "@/lib/countries";
import { DestinationExplorer } from "@/components/public/destination-explorer";
import { JourneySteps, PublicConversionStrip } from "@/components/public/public-conversion";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Realistic Travel Destinations",
  description:
    "Explore top destinations through realistic trip checks. Compare budget fit, best time, travel ease, and confidence before planning.",
  openGraph: {
    title: "Travel Destinations | SnapTrip",
    description: "Browse destination ideas and turn them into realistic trip checks.",
  },
};

export default function DestinationsPage() {
  const codes = getAllDestinationCodes();
  const destinations = codes
    .map((code) => {
      const content = getDestinationContent(code);
      const country = getCountryByCode(code);
      return content && country ? { content, country } : null;
    })
    .filter(Boolean) as { content: NonNullable<ReturnType<typeof getDestinationContent>>; country: NonNullable<ReturnType<typeof getCountryByCode>> }[];
  const items = destinations.map(({ content, country }) => ({
    code: country.code,
    name: country.name,
    emoji: country.emoji,
    continent: country.continent,
    imageUrl: content.imageUrl,
    tagline: content.tagline,
    description: content.description,
    budgetRange: content.budgetRange,
    bestTime: content.bestTime,
    days: content.sampleItinerary.length,
  }));

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Hero */}
      <div className="bg-gradient-to-br from-blue-600 via-violet-600 to-pink-600 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center">
          <h1 className="text-3xl md:text-4xl font-bold">
            Find Destinations You Can Actually Take
          </h1>
          <p className="mt-3 text-white/80 max-w-lg mx-auto">
            Browse destination ideas, then check realistic cost, timing, travel ease,
            and fit before you spend hours planning.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-8">
          <PublicConversionStrip
            title="Find a destination that fits your budget and month"
            description="Browse sample ideas, then generate a personalized confidence check with your traveler type, pace, budget, season, and departure city."
            primaryHref="/inspire"
            primaryLabel="Find my best match"
            secondaryHref="/snap-trip"
            secondaryLabel="Start from a photo"
            variant="blue"
          />
        </div>
        <DestinationExplorer destinations={items} />
        <div className="mt-10">
          <JourneySteps />
        </div>

        {/* CTA */}
        <div className="mt-14 text-center">
          <h2 className="text-2xl font-bold text-slate-900">
            Don&apos;t see your destination?
          </h2>
          <p className="mt-2 text-slate-500">
            Start with your budget, dates, departure city, and travel style. SnapTrip will find a realistic match.
          </p>
          <Link href="/dashboard" className="inline-block mt-5">
            <Button size="lg">
              <Sparkles className="mr-2 h-4 w-4" />
              Plan My Trip Free
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
