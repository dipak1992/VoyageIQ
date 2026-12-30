import type { TripInputData } from "@/types/trip";
import { NEPAL_TREKS } from "./treks";
import { NepalSelectionError, requestLimits, routeWarnings } from "./safety";

// Recognition only. No name match, including a catalogue ID, grants suitability.
export const nepalClarification = "This may be a Nepal route. Confirm the location and use the Nepal planner to review restrictions. Personal suitability is unconfirmed.";

function normalize(value: unknown) {
  return typeof value === "string" ? value.normalize("NFKD").toLowerCase()
    .replace(/[\p{M}\p{Cf}]/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim() : "";
}

const aliases: Record<string, string[]> = {
  ebc: ["e b c", "everest basecamp", "everest bc", "everest south base camp", "everest north base camp",
    "mount everest", "mt everest", "sagarmatha", "qomolangma", "chomolungma"],
  abc: ["a b c trek", "annapurna basecamp", "annapurna sanctuary", "annapurna bc"],
  "upper-mustang": ["lo manthang"],
  "poon-hill": ["ghorepani"],
  "three-passes": ["everest three passes", "3 passes trek"],
  kanchenjunga: ["kangchenjunga base camp"],
};
const routes = NEPAL_TREKS.map(trek => ({
  trek,
  names: [trek.name, trek.id, ...(aliases[trek.id] ?? [])]
    .map(normalize).flatMap(name => [name, name.replaceAll(" ", "")]),
}));
const places = [
  "nepal", "नेपाल", "सगरमाथा", "kathmandu", "katmandu", "pokhara", "chitwan", "lukla", "khumbu",
  "namche", "tengboche", "kala patthar", "kala pattar", "gorak shep", "gorakshep", "dingboche",
  "annapurna", "sarangkot", "thorong la", "muktinath", "machapuchare", "dolpo", "lumbini",
  "bhaktapur", "everest trek", "everest region", "base camp of everest", "everest expedition",
  "everest base", "everest mountain", "everest summit", "everest national park", "trek to everest",
].map(normalize);

function contains(text: string, name: string) {
  return (" " + text + " ").includes(" " + name + " ");
}

function matches(text: string, name: string) {
  // Ambiguous short IDs should not match e.g. ABC Islands or an unrelated shop.
  if (name === "abc" || name === "rara") return text === name ||
    [name + " trek", "nepal " + name, name + " nepal", name + " route"].some(alias => contains(text, alias));
  return contains(text, name);
}

export function hasNepalEvidence(...values: unknown[]) {
  return values.some(value => {
    const text = normalize(value);
    if (!text) return false;
    return text === "np" || text === "npl" || text === "everest" ||
      places.some(place => contains(text, place)) ||
      routes.some(({ names }) => names.some(name => matches(text, name)));
  });
}

export function nepalLocation(place?: {
  city?: string; country?: string; landmark?: string; neighborhood?: string; region?: string;
} | null) {
  return hasNepalEvidence(place?.city, place?.country, place?.landmark, place?.neighborhood, place?.region);
}

export function checkGenericRoute(input: TripInputData, ...stops: unknown[]) {
  if (hasNepalEvidence(input.destinationCountry, input.specificDestination,
    ...(input.details?.destinations ?? []), ...stops)) {
    throw new NepalSelectionError([nepalClarification, requestLimits(input)].filter(Boolean).join(" "));
  }
}

type RouteDay = { theme: string; items: { title: string; location?: string | null }[] };
export function routePlaces(days: RouteDay[]) {
  return days.flatMap(day => [day.theme, ...day.items.flatMap(item => [item.title, item.location])]);
}

// Shareable warnings use only route evidence. Never echo private inputs.
export function savedNepalRoute(slug: string, name: string, country: string, clues: unknown[], input?: TripInputData) {
  if (!hasNepalEvidence(slug, name, country, ...clues)) return;
  const texts = [normalize(slug), normalize(name)];
  const candidates = routes.filter(({ names }) => texts.some(t => names.some(n => matches(t, n))));
  const trek = candidates.length === 1 ? candidates[0].trek : undefined;
  const warnings = routeWarnings(trek, input);
  if (!/^(nepal|np|npl)$/i.test(country?.trim()) || candidates.length > 1) warnings.unshift(nepalClarification);
  return { trek, warnings };
}
