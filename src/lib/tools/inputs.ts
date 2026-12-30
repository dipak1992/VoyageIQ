import { minor, type Currency } from "../decision/money";

export type Fields = Record<string, string>;
export function count(value: string, label: string, min = 1, max = 20) {
  if (!/^\d+$/.test(value) || +value < min || +value > max)
    throw Error(`Enter a whole number from ${min} to ${max} for ${label}.`);
  return Number(value);
}
export function price(value: string, currency: Currency, label: string) {
  try {
    return minor(value, currency);
  } catch {
    throw Error(
      `Check ${label}. Use a nonnegative amount with ${currency === "JPY" ? "whole yen" : "up to two decimal places"}.`,
    );
  }
}
