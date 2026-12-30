import type { Decision } from "./engine";
import { money, type Currency, type Range } from "./money";

export function range(r: Range, currency: Currency) {
  return money(r.low, currency) + (r.low === r.high ? "" : " – " + money(r.high, currency));
}
export function totalLabel(d?: Decision) {
  if (!d) return "Estimate unavailable";
  if (!d.total) return "No comparable prices";
  return (d.incomplete ? "Partial · " : "") + range(d.total, d.currency);
}
export function unlikely(d: Decision) {
  return d.state === "INCOMPLETE" && d.comparable && !!d.compared && d.compared.low > d.budget;
}
export const verdictLabel = {
  OVER_BUDGET: "Over budget", WITHIN_BUDGET: "Estimate fits your budget", TIGHT: "Tight budget", INCOMPLETE: "Estimate incomplete",
};
