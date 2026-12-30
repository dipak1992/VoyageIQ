import type { Tx } from "./commerce/core";

// A guest check's place names are traveler input, unlike catalog destinations.
// Capture only this owner's affected rows. Other versions can reference the
// same places, so remove a place only after its final reference disappears.
export async function deleteOwnedTrips(tx: Tx, userId: string, id?: string) {
  const where = id === undefined ? { userId } : { userId, id };
  const places = await tx.tripDestination.findMany({
    where: { trip: where, destinationSlug: { startsWith: "check-" } },
    select: { destinationSlug: true },
    distinct: ["destinationSlug"],
  });
  const slugs = places.map(p => p.destinationSlug)
    .filter(slug => /^check-(?:example-)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}-\d+$/.test(slug));
  const deleted = await tx.trip.deleteMany({ where });
  if (deleted.count && slugs.length) {
    await tx.destination.deleteMany({
      where: { slug: { in: slugs }, tripDestinations: { none: {} } },
    });
  }
  return deleted;
}
