import type { TripResponse } from "@/types/trip";

export function RouteNotice({ warnings }: { warnings?: string[] }) {
  if (!warnings?.length) return null;
  return (
    <section aria-label="Nepal route restrictions" className="my-4 min-w-0 rounded-xl border border-amber-400 bg-amber-50 p-4 text-left text-sm leading-relaxed text-amber-950">
      <h2 className="font-bold">Check the Nepal route before making plans</h2>
      <p className="mt-1 font-semibold">{warnings[0]}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">{warnings.slice(1).map(warning => <li key={warning}>{warning}</li>)}</ul>
    </section>
  );
}

export function NepalNotice({ trip }: { trip: TripResponse }) {
  return trip.destinations.map(stop =>
    <RouteNotice key={stop.destinationSlug} warnings={stop.nepalWarnings} />
  );
}
