import { getCountryByCodeOrName } from "../countries";
import { scale } from "../decision/money";
import type { Details, Cost } from "../decision/contract";
import type { Category } from "../decision/categories";
import { budget, familyItems, names, example } from "./budget";
import type { Fields } from "./inputs";

export function planner(f: Fields) {
  const b = budget(f);
  const country = getCountryByCodeOrName(f.destination?.trim() || "");
  if (!country) throw Error("Enter a supported destination country to plan.");
  if (!b.cap) throw Error("Enter your total trip budget before planning.");
  const major = (n: number) => {
    const v = n / scale(b.currency);
    if (v > 100_000_000)
      throw Error("Planner totals must be at most 100 million per category and budget.");
    return v;
  };
  const costs: Cost[] = [];
  const unknown: Category[] = [...b.missing] as Category[];
  const estimates: string[] = [];
  const checking = f.mode === "check";
  const sample = f.sample ? example(f.tool === "family") : undefined;
  const parts: NonNullable<Cost["parts"]> = [];
  for (const l of b.lines) {
    const category = familyItems.some((item) => item === l.key) ? "other" : (l.key as Category);
    if (checking) {
      const key = l.key;
      const value = {
        price: major(l.low), paid: major(l.paid),
        ...(!l.confirmed ? { estimateHigh: major(l.high) } : {}),
        ...(sample && f[key] === sample[key] && !f[key + "Entered"] ? {example:true as const} : {}),
      };
      if (key === "other" || key === "adult" || key === "child" || key === "infant") {
        parts.push({key, ...value});
      } else costs.push({category, unit:"trip", currency:b.currency, ...(l.paid ? {paymentEntered:true as const} : {}), ...value});
      continue;
    }
    if (!l.confirmed) {
      if (l.paid) throw Error("Confirm the full cost of paid items before planning.");
      estimates.push(names[l.key]);
      if (!unknown.includes(category)) unknown.push(category);
      continue;
    }
    const old = costs.find((c) => c.category === category);
    if (old) {
      old.price = major(Math.round(old.price * scale(b.currency)) + l.low);
      old.paid = major(Math.round(old.paid * scale(b.currency)) + l.paid);
    } else
      costs.push({
        category,
        price: major(l.low),
        paid: major(l.paid),
        unit: "trip",
        currency: b.currency,
      });
  }
  if (parts.length) {
    const rows = b.lines.filter(l => parts.some(part => part.key === l.key));
    const total = (k: "low" | "high" | "paid") => major(rows.reduce((n, row) => n + row[k], 0));
    costs.push({category:"other", currency:b.currency, unit:"trip", parts,
      price:total("low"), paid:total("paid"),
      ...(total("paid") ? {paymentEntered:true as const} : {}),
      ...(rows.some(l => !l.confirmed) ? {estimateHigh:total("high")} : {}),
      ...(parts.some(part => part.example) ? {example:true as const} : {}),
    });
  }
  if (unknown.includes("other") && costs.some((c) => c.category === "other"))
    throw Error("Confirm all family extras and other costs together before planning.");
  const details: Details = {
    rooms: b.rooms,
    infants: b.infants,
    costs,
    unknown,
    scope: "total",
    confirmed: false,
    overnightAfterDays: Array.from({ length: b.days - 1 - b.nights }, (_, i) => b.days - 1 - i),
  };
  return {
    sample: !!f.sample,
    tool: f.tool === "family" ? ("family" as const) : ("trip" as const),
    country,
    details,
    estimates,
    budget: major(b.cap),
    origin: f.origin || "",
    date: f.date || "",
    ...b,
  };
}
