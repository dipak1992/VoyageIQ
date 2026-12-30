import type { TripInputData } from "@/types/trip";
import type { Trek } from "./treks";

export class NepalSelectionError extends Error {}

const childWarning = "High-altitude treks are not recommended for children under 10.";
const verify = "Check altitude, fitness, permits and evacuation insurance before booking.";
const seasons = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "fall", "fall", "fall", "winter"];

function coversDates(input: TripInputData, trek: Trek) {
  if (!trek.bestSeasons.includes(input.season)) return false;
  if (!input.departureDate) return true;
  const date = new Date(input.departureDate);
  for (let d = 0; d < input.days; d++) {
    if (!trek.bestSeasons.includes(seasons[date.getUTCMonth()])) return false;
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return true;
}

// Do not infer that the adults' fitness applies to children or fill missing
// child ages from a group label. The catalogue has no infant suitability data.
function childFitUnknown(input: TripInputData) {
  return !!input.details?.infants || (input.kids ?? 0) > (input.kidAges?.length ?? 0)
    || input.kidAges?.some(age => age < 10);
}

export function requestLimits(input: TripInputData) {
  if (childFitUnknown(input)) {
    return `Nepal route unavailable. ${childWarning} Child suitability is unconfirmed. Check winter pass conditions. ${verify}`;
  }
  if (input.details?.constraints?.length || input.accessibility?.length || input.dietaryNeeds?.length ||
      input.details?.bookings?.length || input.details?.restMinutes ||
      input.details?.arrivalMinute !== undefined || input.details?.departureMinute !== undefined ||
      input.details?.transitMinutes !== undefined || input.details?.overnightAfterDays?.length) {
    return `Nepal route unavailable. We cannot verify your access, food, timing or other requirements. ${verify}`;
  }
}

export function matchesRoute(input: TripInputData, trek: Trek) {
  // No evidence of good/excellent fitness is collected. Never infer it from
  // interests or trip length. Strenuous/extreme guides remain available.
  if (trek.id === "ebc" || trek.difficulty !== "moderate" || trek.fitnessRequired !== "average") return false;
  if (trek.id === "tsum-valley" && input.travelers < 2) return false;
  if (input.days < trek.durationDays.min || !coversDates(input, trek)) return false;
  if (trek.id === "pokhara-chitwan" && input.days < 7) return false; // full template
  if (childFitUnknown(input)) return false;
  const stops = input.details?.destinations ?? [];
  // The expense engine allocates exact stops. Only the open place query can
  // match a city within a longer, named route.
  if (stops.length && (stops.length !== 1 || stops[0].toLowerCase() !== trek.name.toLowerCase())) return false;
  const names = [trek.name.toLowerCase(), trek.id, trek.id.replaceAll("-", " ")];
  if (trek.id === "pokhara-chitwan") names.push("pokhara", "chitwan");
  return [input.specificDestination, ...stops].every(place =>
    !place?.trim() || names.includes(place.trim().toLowerCase()));
}

// Deliberately independent of private inputs for shared itineraries. Rebuild
// from the current catalogue on every read, including legacy saved routes.
export function routeWarnings(trek?: Trek, input?: TripInputData): string[] {
  const warnings = ["Route information only. Personal suitability and current trail conditions are unconfirmed."];
  if (!trek) return [...warnings, childWarning, "Check winter conditions and route-specific restrictions.", verify];
  if (input && (!matchesRoute(input, trek) || requestLimits(input))) {
    warnings.unshift("This saved route does not pass the current planning checks. Do not rely on it as a recommendation.");
  }
  warnings.push(
    `Listed maximum altitude ${trek.maxAltitudeM.toLocaleString("en-US")} m. ${trek.difficulty} difficulty, ${trek.fitnessRequired} fitness required. Confirm the elevation profile and acclimatization schedule.`,
    `Listed seasons are ${trek.bestSeasons.join(" and ")}. Confirm your dates locally.`
  );
  if (trek.id === "ebc") warnings.push("The listed altitude conflicts with the route outline. Verify the actual high point before planning.");
  if (trek.id === "pokhara-chitwan") warnings.push("The Sarangkot stop exceeds the listed maximum. Confirm the full elevation profile.");
  if (trek.maxAltitudeM > 4000) warnings.push(childWarning);
  if (trek.maxAltitudeM > 3000) warnings.push("Check altitude sickness risks with a clinician and verify high-altitude evacuation insurance.");
  if (!trek.bestSeasons.includes("winter")) warnings.push("Winter snow can block high passes. Verify current conditions.");
  if (!trek.bestSeasons.includes("summer")) warnings.push("Check monsoon trail conditions and transport disruptions.");
  if (trek.permitRequired.length) {
    const permits = trek.permitRequired.map(p => p.replace(/\s*\([^)]*\)/g, "").trim());
    warnings.push(`Verify current permits, fees and agency requirements before booking. Listed permits include ${permits.join(", ")}.`);
  }
  if (trek.id === "upper-mustang") {
    warnings.push("The guide lists Upper Mustang as a restricted area requiring a registered trekking agency. Independent trekking is not permitted.");
  } else if (trek.permitRequired.some(p => /restricted/i.test(p)) || trek.difficulty === "extreme") {
    warnings.push("Check restricted-area rules and licensed guide or agency requirements. Do not assume independent trekking is allowed.");
  }
  return warnings;
}
