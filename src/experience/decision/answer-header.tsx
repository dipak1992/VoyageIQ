import type { ReactNode } from "react";
import type { DecisionView, PlaceKey } from "../contracts";
import { plural } from "../format";
import { PlacePhoto } from "../ui/place-photo";

/** Which trip this answer is about. A small real photo gives a sense of place. The verdict still comes first in size. */
export function AnswerHeader({
  decision: d,
  country,
  origin,
  photo,
  action,
}: {
  decision: DecisionView;
  /** Set when someone named a country and no place in it. The answer is then priced for one city, and says so. */
  country?: string;
  origin?: string;
  photo?: PlaceKey;
  action?: ReactNode;
}) {
  const cities = d.stops.map(s => s.name).join(" → "),
    name = country ?? cities;
  return (
    <div className="flex items-center gap-3 pb-3">
      {photo && (
        <PlacePhoto photo={photo} name={name} decorative eager sizes="96px" className="size-12 shrink-0 rounded-control md:h-14 md:w-20" />
      )}
      <div data-grow="" className="min-w-0 flex-1">
        <p className="st-heading">{name}</p>
        <p className="st-small text-ink-2">
          {plural(d.days, "day")}, {plural(d.party.travelers, "traveler")}
          {origin && ` from ${origin}`}
          {country && country !== cities && `, priced for ${cities}`}
        </p>
      </div>
      {action}
    </div>
  );
}
