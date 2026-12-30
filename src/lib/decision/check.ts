import { getCountryByCodeOrName } from "../countries";
import { tripInputSchema } from "../validators/trip-input";
import { checkGenericRoute } from "../nepal/identity";
import { allocateDays } from "./calendar";
import { calculate } from "./engine";

// Undated USD profiles used by the staging planner. No fallback to an
// unrelated destination when a country has no reviewed profile.
const profiles = new Map([["Japan", 4], ["Portugal", 3], ["Thailand", 2]]);
export function checkBudget(raw: unknown) {
  const input = tripInputSchema.parse(raw);
  checkGenericRoute(input);
  const country = getCountryByCodeOrName(input.destinationCountry?.trim() ?? "");
  const details = input.details;
  if (!country || !details?.confirmed || !details.adults || input.kids !== input.kidAges.length ||
      input.departureCity.length > 120 || (input.days > 1 + (details.overnightAfterDays?.length ?? 0) && !details.rooms)) {
    throw Error("Check destination and group details");
  }
  input.destinationCountry = country.name;
  const names = details.destinations ?? [input.specificDestination?.trim() || country.name];
  checkGenericRoute(input, ...names);
  const days = allocateDays(input.days, names.map(() => 1));
  const decision = calculate(input, names.map((name, i) => ({
    name, country: country.name, daysAllocated: days[i], costIndex: profiles.get(country.name),
  })));
  return {input, decision};
}
