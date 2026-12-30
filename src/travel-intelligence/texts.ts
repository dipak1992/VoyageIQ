// Every text in a plan that could name a place, so a mention cannot hide in a label, a note or a source.
import { HOME, type Moment, type Place, type Suitability, type PriceEvidence, type TripPlan } from "./contracts";
import { isVia, nodeName } from "./journey";

const where = (p?: Place) => [p?.name, p?.city, p?.region, p?.country], live = <T extends { status: string }>(all: T[]) => all.filter(x => x.status !== "cancelled");
const sources = (all: (TripPlan["evidence"][number] | PriceEvidence)[]) => all.flatMap(e => [e.reference, ...(e.places ?? []), ...(e.assumptions ?? [])]);
/** Only Nepal uses this zone and this offset. Where the traveler lives does not count. */
export const clocks = (...all: (Moment | string | undefined)[]) => all.map(m => (typeof m === "string" ? /^asia\/kath?mandu$/i.test(m) : !!m && (/^asia\/kath?mandu$/i.test(m.zone ?? "") || m.offset === "+05:45")) ? "Kathmandu" : undefined);
const needs = (all: { suitability?: Suitability[] }[]) => all.flatMap(x => (x.suitability ?? []).map(s => s.need));
/** Text the customer typed into the saved trip, wherever it is kept. Their home town is left out, as in the existing policy. */
export function savedTexts(value: unknown, depth = 0): string[] {
  if (typeof value === "string") return [value];
  if (!value || typeof value !== "object" || depth > 5) return [];
  const { startInstant: from, endInstant: to } = value as Record<string, { zone?: string } | undefined>;
  return Object.entries(value).filter(([k]) => !/^(departure(City|Country)|origin|startInstant)$/.test(k) && !(k === "endInstant" && to?.zone === from?.zone)).flatMap(([, v]) => savedTexts(v, depth + 1));
}
export function placeTexts(plan: TripPlan, evidence: PriceEvidence[] = []): (string | undefined)[] {
  const { trip, party: { constraints: c } } = plan, fromNepal = !!clocks(trip.originZone)[0];
  return [...live(plan.activities).flatMap(a => [a.title, a.description, a.tip, a.category, a.repeatReason, ...where(a.place)]), ...live(plan.bookings).flatMap(b => [b.label, b.changeTerms, ...where(b.place)]),
    ...live(plan.stays).map(s => s.changeTerms), ...trip.stops.flatMap(s => [s.name, s.region, s.country, ...(s.aliases ?? []).map(a => a.name)]), ...live(plan.legs).flatMap(l => [l.from, l.to].filter(n => n !== HOME).map(n => nodeName(plan, n))),
    ...clocks(...trip.stops.map(s => s.zone), ...[...live(plan.activities), ...live(plan.bookings).filter(b => !(fromNepal && b.type === "flight"))].flatMap(x => [x.start, x.end]), ...live(plan.legs).flatMap(l => [l.from === HOME ? undefined : l.depart, l.to === HOME ? undefined : l.arrive])),
    ...needs([...live(plan.activities), ...live(plan.bookings), ...live(plan.legs), ...live(plan.stays)]), ...[...plan.transfers.flatMap(t => [t.from, t.to]), ...evidence.flatMap(e => e.covers ?? [])].filter(isVia).map(n => n.slice(4)),
    trip.purpose, ...(trip.themes ?? []), ...(c.notes ?? []), ...(c.access ?? []).map(a => a.need), ...[...(c.rest ?? []), ...(c.meals ?? [])].map(w => w.label), ...sources(plan.evidence), ...sources(evidence)];
}
