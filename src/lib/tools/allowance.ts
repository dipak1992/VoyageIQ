import { amount, type Currency } from "../decision/money";
import { ordinal } from "../decision/calendar";
import { count, price, type Fields } from "./inputs";

export function daily(f: Fields) {
  const read = (key: string) => price(f[key] || "0", f.currency as Currency, key);
  const days = count(f.days, "days", 1, 3650),
    left = count(f.left, "days left", 0, days);
  const party = count(f.party, "party size", 1, 100);
  const balance = read("budget") - read("spent") - read("unpaid") - read("reserve");
  const allowance = (n: number) => (n ? Math.floor(Math.max(0, balance) / n) : null);
  return {
    balance,
    group: allowance(left),
    person: allowance(left * party),
    extra: allowance(left + 1),
  };
}

// First deposit today, then anchored anniversaries strictly before the deadline.
// Clamp each anniversary independently so a February deposit never shifts March.
export function savings(f: Fields, today: string) {
  const currency = f.currency as Currency;
  const target = price(f.target, currency, "target");
  const paid = price(f.paid || "0", currency, "paid");
  if (paid > target) throw Error("Paid expenses exceed the full target.");
  const saved = price(f.saved || "0", currency, "current savings");
  const extra = price(f.extra || "0", currency, "one-off contribution");
  const remaining = target - paid,
    gap = Math.max(0, remaining - saved - extra);
  const days = ordinal(f.deadline) - ordinal(today);
  const [y, m, d] = today.split("-").map(Number),
    [ey, em, ed] = f.deadline.split("-").map(Number);
  const anniversary = Math.min(d, new Date(Date.UTC(ey, em, 0)).getUTCDate());
  const months = Math.max(0, (ey - y) * 12 + em - m + Number(ed > anniversary));
  const weeks = Math.max(0, Math.ceil(days / 7));
  const due = (n: number) => (!gap ? 0 : n ? amount(Math.ceil(gap / n)) : null);
  const progress = target
    ? Math.min(100, Number((BigInt(paid + saved) * BigInt(100)) / BigInt(target)))
    : 100;
  return { remaining, gap, months, weeks, weekly: due(weeks), monthly: due(months), progress, days };
}
