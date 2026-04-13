import Link from "next/link";
import Image from "next/image";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Sparkles, ArrowRight } from "lucide-react";
import { getAllDestinationCodes, getDestinationContent } from "@/lib/destinations/content";
import { getCountryByCode } from "@/lib/countries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Travel Destinations",
  description:
    "Explore top travel destinations with AI-generated sample itineraries. Japan, France, Italy, Thailand, and more — browse free trip previews and plan your perfect vacation.",
  openGraph: {
    title: "Travel Destinations | SnapTrip",
    description: "Browse AI-generated itineraries for the world's top destinations.",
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Hero */}
      <div className="bg-gradient-to-br from-blue-600 via-violet-600 to-pink-600 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center">
          <h1 className="text-3xl md:text-4xl font-bold">
            Top Travel Destinations
          </h1>
          <p className="mt-3 text-white/80 max-w-lg mx-auto">
            Browse sample AI-generated itineraries for the world&apos;s most popular destinations.
            Find inspiration, then create your own personalized trip.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {destinations.map(({ content, country }) => (
            <Link key={country.code} href={`/destinations/${country.code.toLowerCase()}`}>
              <Card className="group overflow-hidden h-full transition-all hover:shadow-xl hover:-translate-y-1">
                <div className="relative h-48 overflow-hidden bg-slate-100">
                  <Image
                    src={content.imageUrl}
                    alt={country.name}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-110"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3">
                    <h2 className="text-xl font-bold text-white drop-shadow-lg">
                      {country.emoji} {country.name}
                    </h2>
                    <p className="text-white/80 text-sm flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {country.continent}
                    </p>
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-sm font-medium text-violet-600 italic mb-1">
                    {content.tagline}
                  </p>
                  <p className="text-sm text-slate-500 line-clamp-2">
                    {content.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge variant="secondary" className="text-xs">{content.budgetRange}</Badge>
                    <Badge variant="outline" className="text-xs">{content.sampleItinerary.length} day sample</Badge>
                  </div>
                  <div className="mt-3 flex items-center text-sm text-blue-600 font-medium group-hover:underline">
                    View itinerary
                    <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>

        {/* CTA */}
        <div className="mt-14 text-center">
          <h2 className="text-2xl font-bold text-slate-900">
            Don&apos;t see your destination?
          </h2>
          <p className="mt-2 text-slate-500">
            SnapTrip supports 77+ countries. Generate a personalized itinerary for anywhere in 60 seconds.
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
