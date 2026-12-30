// Decides whether a place label means a stop, only from the identity and evidence supplied. Distances are never turned into travel times.
import { HOME, nepalRestriction, type Place, type Stop, type TripPlan } from "@/travel-intelligence";

const letters: Record<string, string> = { ł: "l", ø: "o", đ: "d", ð: "d", ß: "ss", æ: "ae", œ: "oe", ı: "i" };
export const fold = (s: unknown) => (typeof s === "string" ? s : "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[łøđðßæœı]/g, c => letters[c]).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const isVia = (node: string) => node.startsWith("via:");
/** Short and free of control characters. The caller still escapes it. */
const tidyName = (s: string) => s.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 80) || "an unnamed place";
export const nameOf = (plan: TripPlan, node: string) => node === HOME ? "home" : tidyName(isVia(node) ? node.slice(4) : plan.trip.stops.find(s => s.id === node)?.name ?? "an unknown place");

let show: Intl.DisplayNames | undefined, lands: Set<string> | undefined;
const short: Record<string, string> = { uk: "gb", usa: "us", "u k": "gb", "u s": "us", "u s a": "us" };
/** A country field only: "PT" and "Portugal" are one country. Never used for states or towns. */
function land(s: unknown): { name: string; known: boolean } {
  show ??= new Intl.DisplayNames("en", { type: "region", fallback: "none" });
  const az = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  lands ??= new Set([...az].flatMap(a => [...az].map(b => fold(show!.of(a + b)))).filter(Boolean));
  const t = fold(s), code = short[t] ?? t, name = /^[a-z]{2}$/.test(code) ? fold(show.of(code.toUpperCase())) || t : t;
  return { name, known: lands.has(name) };
}
const verified = (plan: TripPlan, id: string) => plan.evidence.some(e => e.id === id && e.verification === "verified" && e.source !== "unknown" && e.source !== "fictional_example");
/** "Atlanta, Georgia" as a town and what follows it. */
const split = (label: string) => { const i = label.lastIndexOf(","); return i > 0 ? { town: fold(label.slice(0, i)), rest: fold(label.slice(i + 1)) } : { town: fold(label), rest: "" }; };

export type Match = { state: "same" | "different" | "unsure"; why: string; alias?: string };
/** Identity, then verified aliases, then country and region. A shared name alone never joins two towns that a field tells apart. */
export function matches(plan: TripPlan, place: Pick<Place, "id" | "city" | "region" | "country">, stop: Stop): Match {
  const { town, rest } = split(place.city ?? ""), own = split(stop.name), abroad = !!place.country && land(place.country).name !== land(stop.country).name;
  const home = [land(stop.country).name, fold(stop.country)], ownRegion = fold(stop.region) || (own.rest && !home.includes(own.rest) ? own.rest : ""), region = fold(place.region) || (rest && !home.includes(rest) && !home.includes(land(rest).name) ? rest : "");
  if (abroad) {
    // "Georgia" can be the state this stop is in, or the country.
    if (fold(place.country) === ownRegion) return { state: "unsure", why: "country_or_region" };
    if (place.id && place.id === stop.id) return { state: "unsure", why: "identity_and_country_disagree" };
    return land(place.country).known && land(stop.country).known ? { state: "different", why: "country" } : { state: "unsure", why: "country_unknown" };
  }
  if (place.id && place.id === stop.id) return region && ownRegion && region !== ownRegion ? { state: "unsure", why: "identity_and_region_disagree" } : { state: "same", why: "identity" };
  if (!town) return { state: "same", why: "assigned" };
  const labels = [fold(place.city), town, ...(region ? [`${town} ${region}`] : [])], alias = stop.aliases?.find(a => verified(plan, a.evidenceId) && fold(a.name) && labels.includes(fold(a.name)));
  // An alias that carries the region, such as "Orlando, FL", settles the region too. A bare one does not.
  if (alias && (!region || !ownRegion || region === ownRegion || fold(alias.name).endsWith(" " + region))) return { state: "same", why: "verified_alias", alias: alias.evidenceId };
  if (town !== own.town && !alias) return { state: "unsure", why: "name_unknown" };
  if (region && ownRegion && region !== ownRegion) return Math.min(region.length, ownRegion.length) <= 3 ? { state: "unsure", why: "region_abbreviated" } : { state: "different", why: "region" };
  if (region && !ownRegion) return { state: "unsure", why: "namesake" };
  return { state: "same", why: "name" };
}
/** Where an item is, as far as its own records say. `sure` is false when the town could be somewhere else. */
export function locate(plan: TripPlan, stopId: string | undefined, place: Place | undefined): { node?: string; sure: boolean; why?: string; conflict?: boolean; alias?: string } {
  const { stops } = plan.trip, stop = stops.find(s => s.id === stopId), via = plan.legs.filter(l => l.status !== "cancelled").flatMap(l => [l.from, l.to]).filter(isVia);
  if (!place || (!place.city && !place.country && !place.id)) return stop ? { node: stop.id, sure: true } : { sure: false, why: "stop_unknown" };
  const own = stop && matches(plan, place, stop);
  if (own?.state === "same") return { node: stop!.id, sure: true, ...(own.alias ? { alias: own.alias } : {}) };
  // An excursion listed on the route, or another stop, can be where this really is.
  const trip = place.city ? via.find(v => fold(v.slice(4)) === fold(place.city)) : undefined, others = stops.filter(s => s !== stop && place.city && matches(plan, place, s).state === "same");
  if (trip && !others.length) return { node: trip, sure: true };
  if (others.length === 1) return stop ? { node: others[0].id, sure: false, conflict: true, why: "other_stop" } : { node: others[0].id, sure: true };
  if (!stop) return { sure: false, why: others.length ? "several_stops" : "town_unknown" };
  return { node: stop.id, sure: false, why: own!.why, conflict: own!.state === "different" };
}
/** The existing recognition decides, on the text as written. Nothing here can clear a hold. Route details count even when they were refused, because the existing review never sees them. */
export function namesRestrictedPlace(plan: TripPlan, raw: unknown): { plan: boolean; details: boolean } {
  const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object";
  // The same two clock rules as the existing engine: this zone and this offset belong to one country.
  const clock = (m: unknown) => typeof m === "string" ? (/^asia\/kath?mandu$/i.test(m) ? "Kathmandu" : m) : object(m) ? (m.offset === "+05:45" ? "Kathmandu" : clock2(m.zone)) : undefined, clock2 = (z: unknown): unknown => typeof z === "string" ? clock(z) : undefined;
  const text: unknown[] = plan.trip.stops.flatMap(s => [s.name, s.region, s.country, clock(s.zone), ...(s.aliases ?? []).map(a => a.name)]), extra: unknown[] = [], legs = new Map(plan.legs.map(l => [l.id, l]));
  // A ride with no leg can start or end at home. That matters only for someone who lives on that clock.
  const lives = clock(plan.trip.originZone) === "Kathmandu";
  for (const l of plan.legs) {
    if (l.status === "cancelled") continue;
    // Where the traveler lives does not count, as in the existing policy.
    if (l.from !== HOME) text.push(nameOf(plan, l.from), clock(l.depart));
    if (l.to !== HOME) text.push(nameOf(plan, l.to), clock(l.arrive));
  }
  for (const x of [...plan.activities, ...plan.bookings]) if (x.status !== "cancelled") text.push(x.place?.name, x.place?.city, x.place?.region, x.place?.country, ...(lives && ["flight", "train", "transfer"].includes((x as { type?: string }).type ?? "") ? [] : [clock(x.start), clock(x.end)]));
  for (const t of plan.transfers) text.push(t.from, t.to);
  if (object(raw) && object(raw.segments)) for (const [id, s] of Object.entries(raw.segments).slice(0, 1000)) {
    const l = legs.get(id);
    if (!object(s) || l?.status === "cancelled") continue;
    if (l?.from !== HOME) extra.push(s.fromPlaceId, clock(s.fromZone));
    if (l?.to !== HOME) extra.push(s.toPlaceId, clock(s.toZone));
  }
  const blank = { destinationCountry: "", kidAges: [], accessibility: [], dietaryNeeds: [] } as unknown as Parameters<typeof nepalRestriction>[0], named = (all: unknown[]) => nepalRestriction(blank, ...all.filter(t => typeof t === "string")).state !== "none";
  return { plan: named(text), details: named(extra) };
}
