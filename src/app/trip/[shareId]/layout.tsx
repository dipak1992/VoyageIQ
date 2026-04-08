import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";

interface Props {
  params: Promise<{ shareId: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shareId } = await params;

  try {
    const trip = await prisma.trip.findUnique({
      where: { shareId },
      include: {
        destinations: {
          include: { destination: true },
          orderBy: { rank: "asc" },
        },
        input: true,
      },
    });

    if (!trip || !trip.input) {
      return {
        title: "Trip Plan | SnapTrip",
        description: "AI-powered travel itinerary created with SnapTrip.",
      };
    }

    const destNames = trip.destinations.map((d) => d.destination.name).join(", ");
    const country = trip.input.destinationCountry || trip.destinations[0]?.destination.country || "";
    const days = trip.input.days;
    const totalCost = trip.destinations.reduce((s, d) => s + d.estimatedTotalReal, 0);

    const title = `${days}-Day ${country} Trip: ${destNames} | SnapTrip`;
    const description = `AI-generated ${days}-day itinerary for ${country} visiting ${destNames}. Estimated cost: $${totalCost.toLocaleString()}. Includes daily activities, hotels, restaurants, and budget breakdown.`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "article",
        siteName: "SnapTrip",
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
      },
      robots: {
        index: true,
        follow: true,
      },
    };
  } catch {
    return {
      title: "Trip Plan | SnapTrip",
      description: "AI-powered travel itinerary created with SnapTrip.",
    };
  }
}

export default function SharedTripLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
