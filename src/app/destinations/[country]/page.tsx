import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getDestinationContent, getAllDestinationCodes } from "@/lib/destinations/content";
import { getCountryByCode } from "@/lib/countries";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { JourneySteps, PublicConversionStrip } from "@/components/public/public-conversion";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  DollarSign,
  Info,
  MapPin,
  Sparkles,
  Sun,
} from "lucide-react";
import type { Metadata } from "next";

// ─── Static generation ───────────────────────────────

export function generateStaticParams() {
  return getAllDestinationCodes().map((code) => ({
    country: code.toLowerCase(),
  }));
}

// ─── SEO metadata ────────────────────────────────────

type Props = { params: Promise<{ country: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { country: code } = await params;
  const content = getDestinationContent(code);
  const country = getCountryByCode(code.toUpperCase());

  if (!content || !country) return { title: "Destination Not Found" };

  const title = `${country.name} Travel Guide — ${content.sampleItinerary.length}-Day Sample Itinerary`;
  const description = `Plan your ${country.name} trip with our AI-generated ${content.sampleItinerary.length}-day sample itinerary. ${content.tagline}. Budget: ${content.budgetRange}. Best time: ${content.bestTime}.`;

  return {
    title,
    description,
    openGraph: {
      title: `${title} | SnapTrip`,
      description,
      images: [{ url: content.imageUrl, width: 1200, height: 630 }],
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [content.imageUrl],
    },
  };
}

// ─── Page ────────────────────────────────────────────

export default async function DestinationPage({ params }: Props) {
  const { country: code } = await params;
  const content = getDestinationContent(code);
  const country = getCountryByCode(code.toUpperCase());

  if (!content || !country) notFound();

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <div className="relative h-72 md:h-96 bg-slate-100">
        <Image
          src={content.imageUrl}
          alt={country.name}
          fill
          className="object-cover"
          sizes="100vw"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 mx-auto max-w-4xl px-4 pb-8">
          <Link href="/destinations">
            <Button variant="ghost" size="sm" className="mb-3 text-white/70 hover:text-white hover:bg-white/10">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              All destinations
            </Button>
          </Link>
          <h1 className="text-4xl md:text-5xl font-bold text-white drop-shadow-lg">
            {country.emoji} {country.name}
          </h1>
          <p className="mt-2 text-lg text-white/80 italic">{content.tagline}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge className="bg-white/20 text-white backdrop-blur-sm border-white/30">
              <MapPin className="mr-1 h-3 w-3" />
              {country.continent}
            </Badge>
            <Badge className="bg-white/20 text-white backdrop-blur-sm border-white/30">
              <DollarSign className="mr-1 h-3 w-3" />
              {content.budgetRange}
            </Badge>
            <Badge className="bg-white/20 text-white backdrop-blur-sm border-white/30">
              <Sun className="mr-1 h-3 w-3" />
              {content.bestTime.split(" ").slice(0, 4).join(" ")}
            </Badge>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-10">
        {/* Description */}
        <p className="text-lg text-slate-600 leading-relaxed">{content.description}</p>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_280px]">
          <PublicConversionStrip
            title={`Build my ${content.sampleItinerary.length}-day ${country.name} plan`}
            description={`Customize this sample with your budget, season, traveler type, departure city, restaurants, hotels, and daily timing.`}
            primaryHref={`/plan/${code.toLowerCase()}`}
            primaryLabel={`Plan ${country.name}`}
            secondaryHref="/snap-trip"
            secondaryLabel="Start from a photo"
            variant="blue"
          />
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Trip preview</p>
            <div className="mt-4 space-y-3">
              <div>
                <p className="text-xs font-bold text-slate-400">Best time</p>
                <p className="text-sm font-semibold text-slate-800">{content.bestTime}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400">Budget range</p>
                <p className="text-sm font-semibold text-slate-800">{content.budgetRange}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400">Sample length</p>
                <p className="text-sm font-semibold text-slate-800">{content.sampleItinerary.length} days</p>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Facts */}
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {content.facts.map((fact) => (
            <div key={fact.label} className="rounded-xl border bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-400">{fact.label}</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">{fact.value}</p>
            </div>
          ))}
        </div>

        {/* Highlights */}
        <h2 className="mt-12 text-2xl font-bold text-slate-900">Top Highlights</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {content.highlights.map((h) => (
            <Card key={h.title} className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{h.icon}</span>
                  <div>
                    <h3 className="font-bold text-slate-900">{h.title}</h3>
                    <p className="mt-1 text-sm text-slate-500">{h.description}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Sample Itinerary */}
        <h2 className="mt-12 text-2xl font-bold text-slate-900">
          Sample {content.sampleItinerary.length}-Day Trip Preview
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          A preview of the plan. Generate your version to see confidence, budget fit, hidden-cost risk, and best timing.
        </p>

        <div className="mt-6 space-y-4">
          {content.sampleItinerary.map((day) => (
            <Card key={day.day} className="overflow-hidden">
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-sm font-bold text-white">
                    {day.day}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-slate-900">{day.title}</h3>
                    <ul className="mt-2 space-y-1.5">
                      {day.activities.map((activity, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          {activity}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Best Time */}
        <div className="mt-8 rounded-xl border-2 border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-5 w-5 text-amber-600 shrink-0" />
            <div>
              <h3 className="font-bold text-amber-900">Best Time to Visit</h3>
              <p className="mt-1 text-sm text-amber-800">{content.bestTime}</p>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-4 flex items-start gap-2 text-xs text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            This is a sample itinerary preview. Sign up for SnapTrip to generate a fully personalized
            trip check with realistic budget, decision signals, readiness steps, and day-by-day timing.
          </p>
        </div>

        <div className="mt-8">
          <JourneySteps />
        </div>

        {/* CTA */}
        <div className="mt-12 rounded-2xl bg-gradient-to-r from-blue-50 via-violet-50 to-pink-50 border-2 border-blue-200 p-8 text-center">
          <Sparkles className="mx-auto mb-3 h-8 w-8 text-violet-500" />
          <h2 className="text-2xl font-bold text-slate-900">
            Want a personalized {country.name} trip?
          </h2>
          <p className="mt-2 text-slate-500 max-w-md mx-auto">
            SnapTrip checks cost, ease, season, hidden costs, and fit before building the itinerary around your travel style and budget.
          </p>
          <div className="mt-5 flex justify-center gap-3 flex-wrap">
            <Link href={`/plan/${code.toLowerCase()}`}>
              <Button size="lg" className="bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700">
                <Sparkles className="mr-2 h-4 w-4" />
                Plan My {country.name} Trip
              </Button>
            </Link>
            <Link href="/destinations">
              <Button size="lg" variant="outline">
                Browse More Destinations
              </Button>
            </Link>
          </div>
          <p className="mt-3 text-xs text-slate-400">Free — no credit card required</p>
        </div>
      </div>
    </div>
  );
}
