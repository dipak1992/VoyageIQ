import { labels, type Category } from "../decision/categories";
import { costQuantities } from "../decision/quantities";
import { sumRanges, verdict } from "../decision/affordability";
import { amount, type Currency, type Range } from "../decision/money";
import { ordinal } from "../decision/calendar";
import { count, price, type Fields } from "./inputs";

export const units = {
  trip: "Total",
  group: "Per group",
  traveler: "Per person",
  room: "Per room",
  night: "Per night",
  "room-night": "Per room per night",
  "traveler-day": "Per person per day",
  adult: "Per adult",
  child: "Per child",
  infant: "Per infant",
};
type Unit = keyof typeof units;
export const core = [
  "flights",
  "accommodation",
  "food",
  "transport",
  "intercity",
  "activities",
] as const;
export const extras = [
  "other",
  "emergency_buffer",
  "airport_transfer",
  "taxes",
  "visa_permits",
  "insurance",
  "guide",
] as const;
export const familyItems = ["adult", "child", "infant"] as const;
type Item = Category | (typeof familyItems)[number];
export const names = {
  ...labels,
  adult: "Adult extras",
  child: "Child extras",
  infant: "Infant extras",
};
export type Line = Range & { key: Item; unit: Unit; quantity: number; paid: number; confirmed: boolean };
export function initialBudget(family: boolean): Fields {
  return {
    currency: "USD",
    adults: family ? "2" : "1",
    children: family ? "2" : "0",
    infants: "0",
    rooms: family ? "" : "1",
    days: "7",
    nights: "6",
    accommodationUnit: "room-night",
    foodUnit: "traveler-day",
  };
}
export function example(family: boolean): Fields {
  return {
    ...initialBudget(family),
    sample: "yes",
    origin: "Dallas",
    destination: "Japan",
    rooms: family ? "2" : "1",
    ages: family ? "1, 4" : "",
    budget: family ? "5000" : "2400",
    flights: family ? "2400" : "800",
    accommodation: "125",
    food: "25",
    transport: "180",
    intercity: "100",
    activities: "150",
    emergency_buffer: "100",
    ...(family ? { adult: "40", child: "20" } : {}),
  };
}
// A country alone can include many stops. Exemption requires the traveler's
// explicit confirmation, and overnight travel reopens the question.
export function singleStop(f: Fields) {
  return f.routeScope === "single" && Number(f.nights) === Number(f.days) - 1;
}

export function budget(f: Fields) {
  const currency = f.currency as Currency;
  const read = (v: string, label: string) => price(v, currency, label);
  const cap = read(f.budget || "0", "total budget");
  const adults = count(f.adults, "adults"),
    kids = count(f.children, "children", 0, 19);
  const infants = count(f.infants, "infants", 0, 19),
    travelers = adults + kids + infants;
  if (travelers > 20) throw Error("Use up to 20 travelers including infants.");
  const ages = f.ages?.trim() ? f.ages.split(",").map((x) => count(x.trim(), "child ages", 0, 17)) : [];
  if (ages.length > kids) throw Error("Enter at most one age per child.");
  const days = count(f.days, "trip days", 1, 60),
    nights = count(f.nights, "hotel nights", 0, days - 1);
  if (f.date) ordinal(f.date);
  const rooms = f.rooms ? count(f.rooms, "rooms") : undefined;
  const quantities = costQuantities({ travelers, days, kids, details: { rooms, infants } }, nights);
  const missing: Item[] = [],
    lines: Line[] = [];
  const required = new Set<Item>(core);
  if (!nights) required.delete("accommodation");
  if (singleStop(f)) {
    // Never silently drop a previously priced or partly paid transfer.
    if (f.intercity || f.intercityPaid || f.intercityHigh)
      throw Error("A transfer is still priced. Clear it first or select a route with intercity travel.");
    required.delete("intercity");
  }
  for (const key of [...core, ...extras, ...familyItems]) {
    const unit = (f[key + "Unit"] || (key in units ? key : "trip")) as Unit;
    if (!Object.hasOwn(units, unit)) throw Error("Check pricing unit.");
    const paid = read(f[key + "Paid"] || "0", names[key] + " paid");
    const upper = f[key + "High"];
    if (!f[key]) {
      if (paid || upper) throw Error("Enter the full cost for " + names[key] + ".");
      if (required.has(key)) missing.push(key);
      continue;
    }
    const quantity = quantities[unit];
    if (unit.includes("room") && !rooms) throw Error("Enter the number of rooms to price lodging.");
    const low = amount(read(f[key], names[key]) * quantity);
    const high = upper ? amount(read(upper, names[key] + " upper estimate") * quantity) : low;
    if (!quantity && (read(f[key], names[key]) || (upper && read(upper, names[key]))))
      throw Error("Check party or nights for " + names[key] + ".");
    if (high < low || paid > low)
      throw Error("Check the price range and paid portion for " + names[key] + ".");
    const confirmed = f[key + "Source"] === "confirmed";
    if (confirmed && high !== low) throw Error("Use a single confirmed amount for " + names[key] + ".");
    lines.push({ key, unit, quantity, low, high, paid, confirmed });
  }
  const total = sumRanges(lines),
    paid = lines.reduce((n, l) => n + l.paid, 0);
  const confirmed = sumRanges(lines.filter((l) => l.confirmed)).low;
  const largest = lines.reduce<Line | undefined>((a, b) => (!a || a.high < b.high ? b : a), undefined);
  const floor = confirmed + lines.reduce((n, l) => n + (l.confirmed ? 0 : l.paid), 0);
  const state = verdict(missing.length ? { low: floor, high: floor } : total, cap, !!missing.length);
  return {
    currency,
    cap,
    adults,
    kids,
    infants,
    ages,
    travelers,
    days,
    nights,
    rooms,
    lines,
    total,
    confirmed,
    paid,
    remaining: { low: total.low - paid, high: total.high - paid },
    largest,
    missing,
    state,
  };
}
export type Budget = ReturnType<typeof budget>;
export function compare(f: Fields, key: "accommodation" | "flights" | "activities", changes: Fields) {
  const allowed = key === "accommodation" ? [key, key + "High", "rooms", "nights"] : [key, key + "High"];
  if (Object.keys(changes).some((k) => !allowed.includes(k))) throw Error("Change just one expense.");
  const before = budget(f),
    after = budget({ ...f, ...changes });
  const old = before.lines.find((l) => l.key === key),
    next = after.lines.find((l) => l.key === key);
  const unchanged = (b: Budget) => JSON.stringify(b.lines.filter((l) => l.key !== key));
  if (
    !old ||
    !next ||
    old.paid ||
    before.missing.length ||
    after.missing.length ||
    unchanged(before) !== unchanged(after) ||
    before.currency !== after.currency ||
    before.cap !== after.cap ||
    before.travelers !== after.travelers ||
    before.days !== after.days
  )
    throw Error(
      "Complete all core costs and compare an unpaid item. Keep other expenses and trip days unchanged.",
    );
  // Identical unit price assumptions move together when changing only the quantity.
  const paired =
    (old.low === next.low && old.high === next.high) ||
    Object.keys(changes).every((k) => k === "rooms" || k === "nights");
  const delta = paired
    ? [old.low - next.low, old.high - next.high]
    : [old.low - next.high, old.high - next.low];
  return { total: after.total, low: Math.min(...delta), high: Math.max(...delta) };
}
