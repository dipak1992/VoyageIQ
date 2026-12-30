import type {
  BudgetToolView,
  Category,
  DraftCost,
  CurrencyCode,
  DailyToolView,
  Range,
  SavingsToolView,
  SplitCategory,
  SplitExpense,
  SplitToolView,
  ToolFields,
  TripDraft,
  VerdictKind,
} from "../contracts";
import { plural, toMajor, toMinor } from "../format";
import { costNames } from "./decision-view";
import { emptyDraft } from "./trip-input";

/* Between ST-2B's calculators and the screens. The shapes below are what `src/lib/tools` already returns, written out
 * structurally so this folder doesn’t import it. No price is ever filled in here: a blank field stays missing. */

export type BudgetTool = "trip" | "family";
/** The field rules from ST-2B’s own form: nights follow days until someone changes them, and a confirmed price has no upper end. */
export function editFields(f: ToolFields, patch: ToolFields, tool?: "daily"): ToolFields {
  const next = { ...f, ...patch };
  if (patch.days && f.manualNights !== "yes" && /^\d+$/.test(patch.days) && +patch.days > 0) next.nights = String(+patch.days - 1);
  if ("nights" in patch) next.manualNights = "yes";
  if (tool === "daily" && patch.days && f.manualLeft !== "yes") next.left = patch.days;
  if ("left" in patch) next.manualLeft = "yes";
  for (const k of Object.keys(patch)) if (k.endsWith("Source") && patch[k] === "confirmed") next[k.slice(0, -6) + "High"] = "";
  return next;
}

/** ST-2B’s own messages, in the words the forms use. */
export const plainMessage = (m: string) =>
  m
    .replace(/Use a nonnegative amount with up to two decimal places\./, "Use numbers only, like 150 or 150.50.")
    .replace(/Use a nonnegative amount with whole yen\./, "Use a whole number for yen.");
export const toolNames: Record<string, string> = {
  ...costNames,
  emergency_buffer: "Emergency buffer",
  adult: "Adult extras",
  child: "Child extras",
  infant: "Infant extras",
};
/** ST-2B’s pricing units, in the words the forms use. */
export const unitNames: Record<string, string> = {
  trip: "in total",
  group: "per group",
  traveler: "per person",
  room: "per room",
  night: "per night",
  "room-night": "per room/night",
  "traveler-day": "per person/day",
  adult: "per adult",
  child: "per child",
  infant: "per infant",
};
interface BudgetLine extends Range {
  key: string;
  unit: string;
  quantity: number;
  paid: number;
  confirmed: boolean;
}
/** The return value of ST-2B’s `budget()`. */
export interface BudgetResult {
  currency: string;
  cap: number;
  adults: number;
  kids: number;
  infants: number;
  travelers: number;
  days: number;
  nights: number;
  rooms?: number;
  lines: BudgetLine[];
  total: Range;
  confirmed: number;
  paid: number;
  remaining: Range;
  largest?: BudgetLine;
  missing: string[];
  state: "WITHIN_BUDGET" | "TIGHT" | "OVER_BUDGET" | "INCOMPLETE";
}
const kinds: Record<BudgetResult["state"], VerdictKind> = {
  WITHIN_BUDGET: "fits",
  TIGHT: "tight",
  OVER_BUDGET: "over",
  INCOMPLETE: "incomplete",
};
export function toBudgetView(b: BudgetResult, family: boolean): BudgetToolView {
  const label = (k: string) => toolNames[k] ?? k,
    // Same rounding as ST-2B’s own result.
    share = (n: number): Range => ({ low: Math.round(b.total.low / n), high: Math.round(b.total.high / n) }),
    add = (rows: BudgetLine[]): Range => rows.reduce((t, l) => ({ low: t.low + l.low, high: t.high + l.high }), { low: 0, high: 0 });
  const covers = (l: BudgetLine) =>
    ({
      traveler: b.travelers > 1 ? `For each of ${b.travelers} people` : "One person",
      room: plural(b.rooms ?? 0, "room"),
      night: plural(b.nights, "night"),
      "room-night": `${plural(b.rooms ?? 0, "room")} × ${plural(b.nights, "night")}`,
      "traveler-day": `${b.travelers === 1 ? "1 person" : `${b.travelers} people`} × ${plural(b.days, "day")}`,
      adult: plural(b.adults, "adult"),
      child: plural(b.kids, "child", "children"),
      infant: plural(b.infants, "infant"),
    })[l.unit] ?? (b.travelers > 1 ? `Everyone, all ${b.travelers}` : "Whole trip");
  const estimates = b.lines.filter(l => !l.confirmed),
    group = (l: BudgetLine) =>
      ["adult", "child", "infant"].includes(l.unit) ? l.unit : l.unit.startsWith("traveler") ? "traveler" : "shared";
  return {
    kind: kinds[b.state],
    currency: b.currency as CurrencyCode,
    budget: b.cap,
    travelers: b.travelers,
    days: b.days,
    entered: b.total,
    partial: b.missing.length > 0,
    confirmed: b.confirmed,
    estimated: estimates.length ? add(estimates) : null,
    paid: b.paid,
    remaining: b.remaining,
    difference: { low: b.total.low - b.cap, high: b.total.high - b.cap },
    perTraveler: share(b.travelers),
    perDay: share(b.days),
    lines: b.lines.map(l => ({
      key: l.key,
      label: label(l.key),
      covers: covers(l),
      amount: { low: l.low, high: l.high },
      paid: l.paid,
      confirmed: l.confirmed,
    })),
    missing: b.missing.map(key => ({ key, label: label(key) })),
    largest: b.largest && b.largest.high > 0 ? { key: b.largest.key, label: label(b.largest.key), amount: b.largest } : undefined,
    groups: !family
      ? []
      : (
          [
            ["adult", "Adults"],
            ["child", "Children"],
            ["infant", "Infants"],
            ["traveler", "Priced per person"],
            ["shared", "Shared by everyone"],
          ] as const
        ).flatMap(([k, name]) => {
          const rows = b.lines.filter(l => group(l) === k);
          return rows.length ? [{ label: name, amount: add(rows) }] : [];
        }),
  };
}

const minor = (f: ToolFields, key: string) => toMinor(Number(f[key] || 0), f.currency as CurrencyCode);
/** From ST-2B’s `daily()`. */
export function toDailyView(
  r: { balance: number; group: number | null; person: number | null; extra: number | null },
  f: ToolFields,
): DailyToolView {
  const parts: DailyToolView["parts"] = [
    { label: "Already spent", amount: minor(f, "spent"), kind: "spent" },
    { label: "Bookings still to pay", amount: minor(f, "unpaid"), kind: "owed" },
    { label: "Kept in reserve", amount: minor(f, "reserve"), kind: "reserve" },
    { label: "Free to spend", amount: Math.max(0, r.balance), kind: "left" },
  ];
  return {
    currency: f.currency as CurrencyCode,
    balance: r.balance,
    perDay: r.group,
    perPerson: r.person,
    oneMoreDay: r.extra,
    daysLeft: Number(f.left),
    travelers: Number(f.party),
    parts: parts.filter(p => p.amount > 0 || p.kind === "left"),
  };
}
/** From ST-2B’s `savings()`. */
export function toSavingsView(
  r: {
    remaining: number;
    gap: number;
    months: number;
    weeks: number;
    weekly: number | null;
    monthly: number | null;
    progress: number;
    days: number;
  },
  f: ToolFields,
): SavingsToolView {
  return {
    currency: f.currency as CurrencyCode,
    target: minor(f, "target"),
    saved: minor(f, "saved"),
    paid: minor(f, "paid"),
    extra: minor(f, "extra"),
    gap: r.gap,
    stillToPay: r.remaining,
    progress: r.progress,
    daysLeft: r.days,
    deadline: f.deadline,
    frequency: f.frequency === "monthly" ? "monthly" : "weekly",
    weekly: { amount: r.weekly, deposits: r.weeks },
    monthly: { amount: r.monthly, deposits: r.months },
  };
}

const canEstimate: Category[] = ["accommodation", "food", "transport", "activities"];
/** The signed-in planner sends confirmed costs. Check my trip also carries explicit estimates.
 *  `typical` is the traveler’s own choice to let Check my trip use typical prices for what is missing. */
export function toPlannerDraft(
  p: {
    country: { name: string };
    origin: string;
    date: string;
    days: number;
    adults: number;
    kids: number;
    infants: number;
    ages: number[];
    rooms?: number;
    budget: number;
    currency: string;
    estimates: string[];
    details: {
      costs?: (Omit<DraftCost,"currency"|"paid"> & {paid?:number})[];
      unknown?: Category[];
      overnightAfterDays?: number[];
    };
  },
  typical: boolean,
): { draft: TripDraft; left: string[] } {
  const currency = p.currency as CurrencyCode;
  return {
    left: p.estimates,
    draft: {
      ...emptyDraft,
      country: p.country.name,
      origin: p.origin,
      startDate: p.date || undefined,
      days: p.days,
      // Nights they didn’t pay a hotel for stay out of the hotel cost.
      ...(p.details.overnightAfterDays?.length ? { overnightAfterDays: p.details.overnightAfterDays } : {}),
      party: {
        adults: p.adults,
        children: p.kids,
        infants: p.infants,
        childAges: Array.from({ length: p.kids }, (_, i) => p.ages[i] ?? null),
        rooms: p.rooms ?? null,
      },
      budget: p.budget,
      currency,
      costs: (p.details.costs ?? []).map(c => ({ ...c, paid: c.paid ?? 0, currency })),
      unknown: (p.details.unknown ?? []).filter(c => !(typical && canEstimate.includes(c))),
    },
  };
}

/** The expense list as the numbered fields ST-2B’s `ledger()` reads. */
export function toSplitFields(people: string[], expenses: SplitExpense[], currency: CurrencyCode): ToolFields {
  const f: ToolFields = { currency, party: String(people.length), rows: String(expenses.length) };
  people.forEach((name, i) => (f["name" + i] = name));
  expenses.forEach((e, i) => {
    f["label" + i] = e.label;
    f["cost" + i] = String(toMajor(e.amount, currency));
    f["payer" + i] = String(people.indexOf(e.paidBy) + 1);
    f["mode" + i] = e.mode ?? "equal";
    f["category" + i] = e.category ?? "other";
    people.forEach((p, j) => {
      if (!e.sharedBy.includes(p)) f[`skip${i}-${j}`] = "1";
      else if (e.mode === "shares") f[`share${i}-${j}`] = String(e.shares?.[p] ?? 1);
    });
  });
  return f;
}
/** ST-2B’s limits for one split. */
export const splitLimits = { people: 20, expenses: 50 };
/** Reads an ST-2B draft back into the list. ST-2B has no expense names, so an old draft is named by its category. */
export function fromSplitFields(f: ToolFields): { people: string[]; expenses: SplitExpense[] } {
  const words: Record<string, string> = { food: "Food", stay: "Lodging", ride: "Transport", activity: "Activity" },
    // A saved draft can hold anything, so counts stay inside ST-2B’s limits.
    size = (v: string, max: number) => Math.min(Math.max(Math.trunc(Number(v)) || 0, 0), max),
    people = Array.from({ length: size(f.party, splitLimits.people) }, (_, i) => f["name" + i]?.trim() || `Person ${i + 1}`);
  return {
    people,
    expenses: Array.from({ length: size(f.rows, splitLimits.expenses) }, (_, i) => i)
      .filter(i => f["cost" + i])
      .map(i => ({
        id: "e" + i,
        label: f["label" + i] || (words[f["category" + i]] ?? `Expense ${i + 1}`),
        amount: toMinor(Number(f["cost" + i]), f.currency as CurrencyCode),
        paidBy: people[Number(f["payer" + i] || 1) - 1],
        sharedBy: people.filter((_, j) => !f[`skip${i}-${j}`]),
        mode: (f["mode" + i] || "equal") as SplitExpense["mode"],
        shares: f["mode" + i] === "shares" ? Object.fromEntries(people.map((p, j) => [p, Number(f[`share${i}-${j}`] ?? 1)])) : undefined,
        category: (f["category" + i] || "other") as SplitCategory,
      })),
  };
}
export const toSplitView = (
  r: {
    names: string[];
    total: number;
    people: { paid: number; share: number; balance: number }[];
    transfers: { from: number; to: number; value: number }[];
  },
  currency: CurrencyCode,
): SplitToolView => ({
  currency,
  total: r.total,
  people: r.people.map((p, i) => ({ name: r.names[i], ...p })),
  repayments: r.transfers.map(t => ({ from: r.names[t.from], to: r.names[t.to], amount: t.value })),
});
