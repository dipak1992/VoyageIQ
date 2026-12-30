import type { TripInputData } from "@/types/trip";
import type { CurrencyCode, DraftField, Season, TripDraft } from "../contracts";

export const emptyDraft: TripDraft = {
  country: "",
  places: [],
  origin: "",
  days: null,
  flexibleDates: true,
  party: { adults: 1, children: 0, infants: 0, childAges: [], rooms: null },
  budget: null,
  currency: "USD",
  costs: [],
  unknown: [],
  pace: "moderate",
  interests: [],
};

/** Starts from a place someone chose. Prices belong to the trip they were entered for, so they don't follow to another country. */
export function withDestination(d: TripDraft, country: string, places: string[] = []): TripDraft {
  if (d.country === country) return places.some(p => !d.places.includes(p)) ? { ...d, places } : d;
  return { ...d, country, places, ...(d.country ? { costs: [], unknown: [], season: undefined, comfort: undefined } : {}) };
}
/** A price the engine accepts: not negative, no more decimals than the currency has. */
export const validPrice = (price: number, currency: CurrencyCode) =>
  Number.isFinite(price) && price >= 0 && Number.isInteger(Math.round(price * 1e6) / (currency === "JPY" ? 1e6 : 1e4));
export const priceHelp = (currency: CurrencyCode) =>
  currency === "JPY" ? "Use a whole number for yen." : "Use numbers only, like 1250 or 1,250.50.";
/** Why an entered cost can't be used, or undefined when it can. */
export function costProblem(c: { price: number; paid: number; unit: string; currency: CurrencyCode }) {
  if (!validPrice(c.price, c.currency)) return priceHelp(c.currency);
  if (c.unit === "trip" && c.paid > c.price) return "This is less than you’ve already paid.";
}

/** What still has to be answered before the engine can run. */
export function missingFields(d: TripDraft): DraftField[] {
  const missing: DraftField[] = [];
  if (!d.country.trim()) missing.push("country");
  if (!d.days) missing.push("days");
  if (!d.origin.trim()) missing.push("origin");
  // Nepal route checks depend on the season, so an undated trip has to say.
  if (d.country === "Nepal" && !d.startDate && !d.season) missing.push("season");
  if (d.partyUnclear) missing.push("people");
  if (d.party.childAges.slice(0, d.party.children).some(a => a == null) || d.party.childAges.length < d.party.children)
    missing.push("party");
  if (!d.party.rooms && (d.days ?? 0) > 1 + (d.overnightAfterDays?.length ?? 0)) missing.push("rooms");
  if (!d.budget || !validPrice(d.budget, d.currency)) missing.push("budget");
  if (d.costs.some(c => costProblem(c))) missing.push("prices");
  return missing;
}

const seasonOf = (iso: string): Season => {
  const m = Number(iso.slice(5, 7)) - 1;
  return m >= 2 && m <= 4 ? "spring" : m >= 5 && m <= 7 ? "summer" : m >= 8 && m <= 10 ? "fall" : "winter";
};
const addDays = (iso: string, n: number) => {
  const t = new Date(iso + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
/** Opens a saved trip in the form. Pair it with `toTripInput(draft, saved)`, which keeps whatever the form doesn't show.
 *  Ages nobody gave stay open, and so does a room count, so the form asks instead of guessing. */
export function fromTripInput(i: TripInputData): TripDraft {
  const x = i.details,
    children = i.kids ?? 0,
    infants = x?.infants ?? 0;
  return {
    country: i.destinationCountry ?? "",
    // Only listed stops are several places. "Fushimi Inari, Kyoto" is one place written with a comma.
    places: x?.destinations ?? (i.specificDestination?.trim() ? [i.specificDestination.trim()] : []),
    origin: i.departureCity,
    days: i.days,
    ...(x?.overnightAfterDays?.length ? { overnightAfterDays: x.overnightAfterDays } : {}),
    startDate: i.departureDate,
    flexibleDates: i.flexibility !== "rigid",
    party: {
      adults: x?.adults ?? Math.max(1, i.travelers - children - infants),
      children,
      infants,
      childAges: Array.from({ length: children }, (_, n) => i.kidAges?.[n] ?? null),
      rooms: x?.rooms ?? null,
    },
    budget: i.budget,
    currency: i.currency as CurrencyCode,
    costs: (x?.costs ?? []).map(c => ({ ...c })),
    unknown: x?.unknown ?? [],
    ...(x?.comfort === "economy" ? { comfort: "economy" as const } : {}),
    ...(x?.scope ? { scope: x.scope } : {}),
    season: i.departureDate ? undefined : i.season,
    pace: i.travelPace,
    interests: i.interests,
  };
}
/** Maps the form to the existing API input. Existing validation still runs on the server.
 *  Pass the saved input as `base` when editing a trip. Fields this form doesn't show
 *  (budget scope, exclusions, locked bookings, transport, return dates) are kept from it. */
export function toTripInput(d: TripDraft, base?: TripInputData): TripInputData {
  const { adults, children, infants, childAges, rooms } = d.party;
  const travelers = adults + children + infants;
  const places = d.places.map(p => p.trim()).filter(Boolean);
  const saved = base?.details,
    days = d.days ?? 1,
    moved = !!base && ((base.departureDate || undefined) !== (d.startDate || undefined) || base.days !== days);
  return {
    ...base,
    destinationCountry: d.country,
    specificDestination: places.join(", ") || undefined,
    departureCity: d.origin.trim(),
    days: d.days ?? 1,
    departureDate: d.startDate || undefined,
    budget: d.budget ?? 0,
    currency: d.currency,
    travelers,
    kids: children,
    kidAges: childAges.slice(0, children).filter((a): a is number => a != null),
    travelerType: children || infants ? "family" : travelers === 1 ? "solo" : travelers === 2 ? "couple" : "friends",
    interests: d.interests.length ? d.interests : (base?.interests ?? ["culture"]),
    travelPace: d.pace,
    // "summer" is the current form's default when nobody says.
    season: d.startDate ? seasonOf(d.startDate) : (d.season ?? base?.season ?? "summer"),
    // The form only asks yes or no, so a saved "moderate" stays while the answer is still yes.
    flexibility: !d.flexibleDates ? "rigid" : base && base.flexibility !== "rigid" ? base.flexibility : "flexible",
    dietaryNeeds: base?.dietaryNeeds ?? [],
    accessibility: base?.accessibility ?? [],
    details: {
      ...saved,
      ...(d.costs.some(c=>c.example)?{attributed:true as const}:{}),
      // Dates that depend on the trip dates can't be kept once those change. The return date is worked out again. A stay has to be re-entered.
      ...(moved
        ? {
            returnDate: saved?.returnDate && d.startDate ? addDays(d.startDate, days - 1) : undefined,
            checkIn: undefined,
            checkOut: undefined,
            startInstant: undefined,
            endInstant: undefined,
            bookings: saved?.bookings?.filter(b => b.day <= days),
          }
        : {}),
      // Counted in trip days, not dates. Always taken from the form, so nights it cleared never come back from the saved trip.
      overnightAfterDays: d.overnightAfterDays?.length ? d.overnightAfterDays : undefined,
      confirmed: true,
      adults,
      infants,
      ...(rooms ? { rooms } : {}),
      ...(d.comfort ? { comfort: d.comfort } : {}),
      // Always set, so a stop someone removed doesn’t come back from the saved trip.
      destinations: places.length > 1 ? places : undefined,
      ...(d.scope ? { scope: d.scope } : {}),
      ...(d.costs.length || base?.details?.costs ? { costs: d.costs.map(c => ({ ...c })) } : {}),
      ...(d.unknown.length || base?.details?.unknown ? { unknown: d.unknown } : {}),
    },
  };
}
