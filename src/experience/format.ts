import type { CurrencyCode, Range } from "./contracts";

const scale = (currency: CurrencyCode) => (currency === "JPY" ? 1 : 100);

/** Amounts are minor units, as in the decision engine. "US$" style symbols keep CAD and AUD distinct. */
export function money(minor: number, currency: CurrencyCode) {
  const value = minor / scale(currency);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}
export function moneyRange(range: Range, currency: CurrencyCode) {
  return range.low === range.high ? money(range.low, currency) : `${money(range.low, currency)} – ${money(range.high, currency)}`;
}
/** Spoken form. A dash is often skipped by screen readers. */
export function moneyWords(range: Range, currency: CurrencyCode) {
  return range.low === range.high ? money(range.low, currency) : `${money(range.low, currency)} to ${money(range.high, currency)}`;
}
/** To the next whole unit. Rounding a savings amount down would leave someone short. */
export const roundUp = (minor: number, currency: CurrencyCode) => Math.ceil(minor / scale(currency)) * scale(currency);
export const toMinor = (major: number, currency: CurrencyCode) => Math.round(major * scale(currency));
export const toMajor = (minor: number, currency: CurrencyCode) => minor / scale(currency);

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export function list(items: string[]) {
  return items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items.at(-1);
}
export function party(p: { adults: number; children: number; infants: number }) {
  return [plural(p.adults, "adult"), p.children && plural(p.children, "child", "children"), p.infants && plural(p.infants, "infant")]
    .filter(Boolean)
    .join(", ");
}
export function day(iso: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
}
/** "15:00" becomes "3:00 PM". */
export function clock(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
export function dates(start: string | undefined, days: number) {
  if (!start) return "Dates open";
  const end = new Date(Date.parse(start + "T00:00:00Z") + (days - 1) * 86_400_000).toISOString().slice(0, 10);
  return `${day(start, { month: "short", day: "numeric" })} – ${day(end, { month: "short", day: "numeric", year: "numeric" })}`;
}
