import Link from "next/link";
import { cn } from "@/lib/utils";

export const tripViews = [
  ["overview", "Overview"],
  ["itinerary", "Itinerary"],
  ["budget", "Budget"],
  ["details", "Details"],
] as const;
export type TripViewKey = (typeof tripViews)[number][0];
/** Links, not client tabs. Each view has an address, so Back, refresh and sharing with yourself all work. */
export function TripNav({ id, view }: { id: string; view: TripViewKey }) {
  return (
    <nav
      data-trip-bar=""
      aria-label="This trip"
      className="no-print sticky top-0 z-20 border-b border-line bg-paper md:top-[4.25rem] [@media(max-height:480px)]:top-0!"
    >
      <div className="st-wrap grid grid-cols-4 gap-0 max-sm:px-1 sm:flex">
        {tripViews.map(([key, label]) => (
          <Link
            prefetch={false} key={key}
            href={key === "overview" ? `/trips/${id}` : `/trips/${id}?view=${key}`}
            aria-current={view === key ? "page" : undefined}
            className={cn(
              "relative flex min-h-12 items-center justify-center px-1 text-[clamp(.8125rem,3.7vw,.9375rem)] [overflow-wrap:anywhere] font-medium text-ink-2 hover:text-ink sm:px-4 sm:text-base",
              view === key && "font-semibold text-ink after:absolute after:inset-x-1 after:-bottom-px after:h-[3px] after:bg-sea",
            )}
          >
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
