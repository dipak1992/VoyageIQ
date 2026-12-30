import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { PlaceKey } from "../contracts";
import { list, plural } from "../format";
import { PlacePhoto } from "../ui/place-photo";
import { Point } from "../ui/route";

export interface RouteStop {
  name: string;
  days: number;
  photo?: PlaceKey;
}
const words = [
  "",
  "one day",
  "two days",
  "three days",
  "four days",
  "five days",
  "six days",
  "seven days",
  "eight days",
  "nine days",
  "ten days",
];
const long = (n: number) => words[n] ?? plural(n, "day");
/** "Lisbon for two days, followed by Porto for two days." */
export const routeSentence = (stops: RouteStop[]) =>
  stops.length > 3
    ? `${plural(stops.length, "stop")}: ${list(stops.map(s => s.name))}.`
    : stops.map((s, i) => `${i ? (i === 1 ? "followed by " : "then ") : ""}${s.name} for ${long(s.days)}`).join(", ") + ".";

/** The trip as one picture. Each stop gets space for its days, and the route line runs beneath in travel order.
 *  It shows order and time only. It is not a map, and says nothing about distance or transport. */
export function TripRoute({ stops, eager, className }: { stops: RouteStop[]; eager?: boolean; className?: string }) {
  // With no photos at all, the route itself is the picture.
  if (!stops.some(s => s.photo))
    return (
      <div
        className={cn(
          "rounded-surface rounded-bl-[2.5rem] bg-sea-deep px-7 py-9 text-white max-[12rem]:px-4 md:rounded-bl-[4rem] md:px-10 md:py-14",
          className,
        )}
      >
        <RouteLine stops={stops} light />
      </div>
    );
  const many = stops.length > 1,
    // A long stay gets more room, but never so much that a short one can’t be read.
    columns = stops.map(s => `minmax(0, ${Math.min(Math.max(s.days, 2), 4)}fr)`).join(" ");
  return (
    <div className={cn("overflow-hidden rounded-surface rounded-bl-[2.5rem] md:rounded-bl-[4rem]", className)}>
      <div aria-hidden className="grid gap-1" style={{ gridTemplateColumns: columns }}>
        {stops.map((s, i) => (
          <PlacePhoto
            key={s.name + i}
            photo={s.photo}
            name={s.name}
            decorative
            eager={eager && i < 2}
            sizes={many ? "(min-width:768px) 380px, 50vw" : "(min-width:768px) 720px, 100vw"}
            className="h-44 md:h-64 lg:h-72"
          />
        ))}
      </div>
    </div>
  );
}
export function RouteLine({ stops, light, className }: { stops: RouteStop[]; light?: boolean; className?: string }) {
  const columns = stops.map(s => `minmax(0, ${Math.min(Math.max(s.days, 2), 4)}fr)`).join(" ");
  return (
    <ol
      aria-label="Route"
      className={cn("grid gap-x-1 min-[18rem]:grid-cols-[var(--stops)]", className)}
      style={{ "--stops": columns } as CSSProperties}
    >
      {stops.map((s, i) => {
        const last = i === stops.length - 1;
        return (
          <li key={s.name + i} className="relative min-w-0 pr-3 max-[18rem]:pb-3 max-[18rem]:pl-8 max-[12rem]:pl-6 max-[12rem]:pr-0">
            {!last && (
              <span
                aria-hidden
                data-fill
                className={cn("absolute -right-1 left-0 top-[5px] h-0.5 max-[18rem]:hidden", light ? "bg-white/70" : "bg-sea")}
              />
            )}
            <Point
              state={last ? "end" : "settled"}
              className={cn("relative block max-[18rem]:absolute max-[18rem]:left-0 max-[18rem]:top-3", light && !last && "bg-white")}
            />
            <span className={cn("mt-1.5 block font-semibold leading-tight", light && "md:text-lg")}>{s.name}</span>
            <span className={cn("st-small", light ? "text-white/85" : "text-ink-2")}>{plural(s.days, "day")}</span>
          </li>
        );
      })}
    </ol>
  );
}
