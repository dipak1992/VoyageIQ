import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Spoken } from "../ui/spoken";
import { RouteLine, routeSentence, TripRoute, type RouteStop } from "./trip-route";

/** The trip’s own identity: its name, its places in order, and when it happens. Money stays below, in the overview. */
export function TripHeader({
  title,
  meta,
  stops,
  origin,
  notice,
  compact,
}: {
  title: string;
  meta: string;
  stops: RouteStop[];
  origin?: string;
  notice?: ReactNode;
  compact?: boolean;
}) {
  const back = (
    <Link href="/trips" className="no-print inline-flex min-h-11 items-center gap-1.5 font-medium text-ink-2 hover:text-ink">
      <ArrowLeft aria-hidden className="size-4" />
      My Trips
    </Link>
  );
  if (compact)
    return (
      <header className="st-wrap pb-4 pt-3 md:pt-5">
        {back}
        <h1 className="st-heading">{title}</h1>
        <p className="st-small text-ink-2">
          <Spoken>{meta}</Spoken>
        </p>
      </header>
    );
  return (
    <header className="st-wrap grid gap-x-12 pb-5 pt-2 md:pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:pb-8">
      <div className="min-w-0 lg:flex lg:flex-col lg:pb-2">
        {back}
        <h1 className="st-display mt-1 lg:mt-auto">{title}</h1>
        <p className="st-lead mt-2">
          <Spoken>{meta}</Spoken>
        </p>
        <p className="mt-1 text-ink-2">
          {routeSentence(stops)}
          {origin && ` Leaving from ${origin}.`}
        </p>
        {notice && <div className="mt-3 flex flex-wrap items-center gap-3">{notice}</div>}
      </div>
      <div className="mt-4 min-w-0 lg:mt-0">
        <TripRoute stops={stops} eager />
        {stops.length > 1 && stops.some(s => s.photo) && <RouteLine stops={stops} className="mt-3" />}
      </div>
    </header>
  );
}
