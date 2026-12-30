import { amount, type Range } from "./money";

export type Verdict = "WITHIN_BUDGET" | "TIGHT" | "OVER_BUDGET" | "INCOMPLETE";
export function verdict(range: Range, budget: number | null, incomplete: boolean): Verdict {
  if (amount(range.low) > amount(range.high)) throw Error("Inverted range");
  if (budget == null || !amount(budget)) return "INCOMPLETE";
  if (range.low > budget) return "OVER_BUDGET";
  if (incomplete) return "INCOMPLETE";
  return range.high <= budget ? "WITHIN_BUDGET" : "TIGHT";
}
export function sumRanges(ranges: Range[]): Range {
  return ranges.reduce((a,b) => ({ low: amount(a.low + b.low), high: amount(a.high + b.high) }), { low: 0, high: 0 });
}
