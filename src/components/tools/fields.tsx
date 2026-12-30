import type { Tool } from "@/lib/tools/paths";
import { fromSplitFields, toSplitFields } from "@/experience/adapters/tools";
import type { CurrencyCode } from "@/experience/contracts";
import { money, toMajor } from "@/experience/format";
import { DailyForm, SavingsForm } from "@/experience/tools/allowance";
import { BudgetForm } from "@/experience/tools/budget";
import { showResult } from "@/experience/tools/calculator";
import type { Editor } from "@/experience/tools/fields";
import dynamic from "next/dynamic";
const SplitEditor=dynamic(()=>import("@/experience/tools/split").then(m=>m.SplitEditor));
import { LiveForm } from "@/experience/ui/live-form";

export function Inputs({ tool, today, ...e }: Editor & { tool: Tool; today: string }) {
  if (tool === "split") {
    const { people, expenses } = fromSplitFields(e.f);
    const currency = e.f.currency as CurrencyCode;
    return (
      <SplitEditor
        people={people} expenses={expenses} currency={currency}
        onPeople={(next, updated) => e.edit(toSplitFields(next, updated ?? expenses, currency))}
        onExpenses={next => e.edit(toSplitFields(people, next, currency))}
        onCurrency={next => {
          const cents = expenses.find(x => next === "JPY" && !Number.isInteger(toMajor(x.amount, currency)));
          if (cents) return `Yen has no cents. Change ${money(cents.amount, currency)} for ${cents.label} to a whole number first.`;
          e.edit({ ...e.f, currency: next });
        }}
      />
    );
  }
  return (
    <LiveForm onSubmit={showResult}>
      {tool === "daily" ? <DailyForm {...e} /> :
        tool === "savings" ? <SavingsForm {...e} today={today} /> : <BudgetForm {...e} family={tool === "family"} />}
    </LiveForm>
  );
}
