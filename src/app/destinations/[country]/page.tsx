import {DestinationGuide} from "@/experience/explore/destination";
import {photoFor} from "@/experience/assets/photos";
import {publicUrl} from "@/lib/public-url";
import {notFound} from "next/navigation";
import {getDestinationContent,getAllDestinationCodes} from "@/lib/destinations/content";
import {getCountryByCode} from "@/lib/countries";
import type { Metadata } from "next";

// ─── Static generation ───────────────────────────────

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllDestinationCodes().flatMap(code => [
    { country: code.toLowerCase() }, { country: code.toUpperCase() },
  ]);
}

// ─── SEO metadata ────────────────────────────────────

type Props = { params: Promise<{ country: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { country: code } = await params;
  const content = getDestinationContent(code);
  const country = getCountryByCode(code.toUpperCase());

  if (!content || !country) return { title: "Destination Not Found" };

  const title = `${country.name} Travel Guide — ${content.sampleItinerary.length}-Day Sample Itinerary`;
  const description = `Plan your ${country.name} trip with our AI-generated ${content.sampleItinerary.length}-day sample itinerary. ${content.tagline}. Best time: ${content.bestTime}.`;

  return {
    title,
    description,
    alternates: { canonical: publicUrl(`/destinations/${code.toLowerCase()}`) },
    openGraph: {
      url: publicUrl(`/destinations/${code.toLowerCase()}`),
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

  const photo = country.code==="JP" ? "fuji" : photoFor(country.name);
  const related = getAllDestinationCodes().map(c=>getCountryByCode(c.toUpperCase()))
    .filter(c=>!!c && c.code!==country.code).slice(0,4).map(c=>({code:c!.code,name:c!.name,photo:photoFor(c!.name)}));
  return <DestinationGuide guide={{...content,name:country.name,photo,related,days:content.sampleItinerary,
    lead:content.tagline,highlights:content.highlights.map(h=>{
      const image=photoFor(h.title);
      return {...h,photo:image===photo?undefined:image};
    })}}/>;
}
