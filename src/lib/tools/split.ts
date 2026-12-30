import { amount, type Currency } from "../decision/money";
import { count, price, type Fields } from "./inputs";

export type Expense = { payer: number; total: number; weights: number[]; personal?: boolean };
export function split(size: number, expenses: Expense[]) {
  count(String(size), "participants", 2);
  const people = Array.from({ length: size }, () => ({ paid: 0, share: 0, balance: 0 }));
  let total = 0;
  for (const { payer, total: cost, weights, personal } of expenses) {
    amount(cost);
    if (!Number.isInteger(payer) || !people[payer]) throw Error("Choose a valid payer.");
    if (personal) continue;
    if (weights.length !== size) throw Error("Check participants.");
    const sum = weights.reduce((a, w) => amount(a + amount(w)), 0);
    if (!sum) throw Error("Include at least one person with a positive share.");
    total = amount(total + cost);
    people[payer].paid += cost;
    // Largest remainder, stable participant order breaks equal fractions.
    let left = cost;
    const fractions = weights.map((weight, id) => {
      const product = BigInt(weight) * BigInt(cost);
      const base = Number(product / BigInt(sum));
      people[id].share += base;
      left -= base;
      return { id, remainder: Number(product % BigInt(sum)) };
    });
    for (const { id } of fractions.sort((a, b) => b.remainder - a.remainder).slice(0, left))
      people[id].share++;
  }
  const balances = people.map((p) => (p.balance = p.paid - p.share));
  const transfers: { from: number; to: number; value: number }[] = [];
  for (let from = 0; from < size; from++) {
    for (let to = 0; balances[from] < 0 && to < size; to++) {
      const value = Math.min(-balances[from], balances[to]);
      if (value <= 0) continue;
      transfers.push({ from, to, value });
      balances[from] += value;
      balances[to] -= value;
    }
  }
  if (balances.some(Boolean)) throw Error("Balances failed to reconcile.");
  return { total, people, transfers };
}
export function participants(f: Fields) {
  return Array.from(
    { length: count(f.party, "people", 2) },
    (_, i) => f["name" + i]?.trim() || "Person " + (i + 1),
  );
}
export function ledger(f: Fields) {
  const names = participants(f);
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length)
    throw Error("Choose distinct labels.");
  const rows = Array.from({ length: count(f.rows, "expenses", 1, 50) }, (_, i) => {
    const payer = count(f["payer" + i] || "1", "payer", 1, names.length) - 1;
    const total = price(f["cost" + i], f.currency as Currency, "expense " + (i + 1));
    const personal = f["mode" + i] === "personal";
    if (!personal && !total) throw Error("Enter an amount above zero for a shared expense.");
    const weights = names.map((_, j) => {
      const id = i + "-" + j;
      if (personal || f["skip" + id]) return 0;
      return f["mode" + i] === "shares" ? count(f["share" + id] ?? "1", "shares", 0, 10000) : 1;
    });
    return { payer, total, weights, personal };
  });
  return { names, ...split(names.length, rows) };
}
