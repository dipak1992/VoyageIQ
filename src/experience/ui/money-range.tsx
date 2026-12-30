import type { CurrencyCode, Range } from "../contracts";
import { money, moneyRange, moneyWords } from "../format";
/** "$60 – $1,080" on screen, "$60 to $1,080" read aloud. */
export function MoneyRange({ value, currency }: { value: Range; currency: CurrencyCode }) {
  if (value.low === value.high) return money(value.low, currency);
  return (
    <>
      <span aria-hidden>{moneyRange(value, currency)}</span>
      <span className="sr-only">{moneyWords(value, currency)}</span>
    </>
  );
}
