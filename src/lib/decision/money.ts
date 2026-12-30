export const currencies = ["USD", "EUR", "GBP", "JPY", "NPR", "INR", "CAD", "AUD"] as const;
export type Currency = typeof currencies[number];
export type Money = { currency: Currency; minor: number };
export type Range = { low: number; high: number };
export type Rate = { from: Currency; to: Currency; value: string; source: string; asOf: string };

export function scale(currency: Currency) {
  if (!currencies.includes(currency)) throw Error("Unsupported currency");
  return currency === "JPY" ? 1 : 100;
}

export function amount(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error("Invalid amount");
  return n;
}

// Incoming decimal prices are parsed once. Never round excess customer precision.
export function minor(value: number | string, currency: Currency) {
  const text = String(value);
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(text)) throw Error("Invalid price");
  const [whole, fraction = ""] = text.split(".");
  const factor = scale(currency);
  if (factor === 1 && fraction) throw Error("Use whole yen");
  return amount(Number(whole) * factor + Number(fraction.padEnd(2, "0")));
}

export function money(n: number, currency: Currency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "code" }).format(n / scale(currency));
}

// Direct, dated, trusted rates only. Round once, half up, per extended line.
export function convert(price: Money, target: Currency, rates: Rate[]) {
  const n = amount(price.minor);
  const factor = scale(price.currency);
  if (price.currency === target) return { minor: n, currency: target };
  const rate = rates.find(r => r.from === price.currency && r.to === target);
  if (!rate || !rate.source.trim() || !Number.isFinite(Date.parse(rate.asOf)) ||
      !/^\d{1,9}(\.\d{1,12})?$/.test(rate.value) || Number(rate.value) <= 0) return null;
  const digits = rate.value.split(".")[1]?.length ?? 0;
  const denominator = BigInt(factor) * BigInt(10 ** digits);
  const numerator = BigInt(n) * BigInt(rate.value.replace(".", "")) * BigInt(scale(target));
  return { minor: amount(Number((numerator + denominator / BigInt(2)) / denominator)), currency: target, rate };
}
