import {
  plainMessage, toBudgetView, toDailyView, toPlannerDraft, toSavingsView, toSplitFields, toSplitView,
} from "@/experience/adapters/tools";
import type { CalculatorResult, CurrencyCode, SplitExpense } from "@/experience/contracts";
import type { Fields } from "./inputs";
import { daily, savings } from "./allowance";
import { budget, compare } from "./budget";
import { planner } from "./planner";
import { ledger } from "./split";

function evaluate<T>(read: () => T | undefined): CalculatorResult<T> {
  try {
    const data = read();
    return data ? { state: "ready", data } : { state: "empty" };
  } catch (e) {
    return { state: "invalid", message: e instanceof Error ? plainMessage(e.message) : "Check your numbers." };
  }
}

export function budgetView(f: Fields, family: boolean) {
  return evaluate(() => {
    const priced = budget(f);
    if (priced.lines.length) return toBudgetView(priced, family);
  });
}

export const compareView = (f: Fields, key: Parameters<typeof compare>[1], changes: Fields) =>
  evaluate(() => compare(f, key, changes));

export const dailyView = (f: Fields) =>
  evaluate(() => f.budget ? toDailyView(daily(f), f) : undefined);

export const savingsView = (f: Fields, today: string) =>
  evaluate(() => today && f.target && f.deadline ? toSavingsView(savings(f, today), f) : undefined);

export const splitView = (people: string[], expenses: SplitExpense[], currency: CurrencyCode) =>
  evaluate(() => people.length >= 2 && expenses.length
    ? toSplitView(ledger(toSplitFields(people, expenses, currency)), currency)
    : undefined);

export const toDraft = (f: Fields, typical: boolean) =>
  evaluate(() => toPlannerDraft(planner(f), typical));
