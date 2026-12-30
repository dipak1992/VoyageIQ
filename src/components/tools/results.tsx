import type { Tool } from "@/lib/tools/paths";
import { budgetView, compareView, dailyView, savingsView, splitView } from "@/lib/tools/views";
import { countries } from "@/lib/countries";
import { fromSplitFields } from "@/experience/adapters/tools";
import { money, moneyRange } from "@/experience/format";
import type { CurrencyCode } from "@/experience/contracts";
import type { Editor } from "@/experience/tools/fields";
import { DailyResult, SavingsResult, CompareSavings } from "@/experience/tools/allowance";
import { BudgetResult, CompareChange, PlannerStep, type Change } from "@/experience/tools/budget";
import dynamic from "next/dynamic";
const SplitResult=dynamic(()=>import("@/experience/tools/split").then(m=>m.SplitResult));
import { ResultState } from "@/experience/tools/calculator";
import { Button, ButtonLink } from "@/experience/ui/button";
import { focusSoon } from "@/experience/ui/focus";

type Props = Editor & {
  tool: Tool; today: string; typical: boolean; setTypical: (v: boolean) => void;
  proceed: (mode: "check" | "plan") => void; error: string; compared: () => void;
};

export function results({ tool, f, edit, today, typical, setTypical, proceed, error, compared }: Props) {
  const after = <ButtonLink href="/plan/check" kind="text">Check a whole trip instead</ButtonLink>;
  const currency = f.currency as CurrencyCode;
  const m = (n: number) => money(n, currency);
  const copy = (summary?: string, details = "") => ({
    summary,
    copyText: summary && `${f.sample ? "Example · " : ""}${currency} · ${summary}. ${details}`.trim(),
  });
  if (tool === "daily") {
    const result = dailyView(f);
    const v = result.data;
    const summary = v && (v.balance < 0 ? m(-v.balance) + " over budget" :
      v.perDay === null ? m(v.balance) + " left with no days to go" : m(v.perDay) + " per day");
    return {
      ...copy(summary, v && v.balance >= 0 && v.perPerson != null && v.travelers > 1 ? m(v.perPerson) + " per person." : ""),
      after, result: <ResultState result={result} empty="Enter the original budget first. Add what you’ve spent and any money you want to keep aside.">
        {view => <DailyResult view={view} />}
      </ResultState>,
    };
  }
  if (tool === "savings") {
    const result = savingsView(f, today);
    const v = result.data;
    const other = f.altTarget || f.altDate ?
      savingsView({ ...f, target: f.altTarget || f.target, deadline: f.altDate || f.deadline }, today) : undefined;
    const due = v?.[v.frequency].amount;
    const summary = v && (!v.gap ?
      (v.paid + v.saved < v.target ? "Covered if your " + m(v.extra) + " arrives" : "Your goal is covered")
      : due == null ? m(v.gap) + " left to save" : m(due) + " " + v.frequency);
    return {
      ...copy(summary), after,
      result: <ResultState result={result} empty="Enter your goal and deadline to compare weekly and monthly deposits.">
        {view => <SavingsResult view={view}>
          {v && <div className="no-print" onBlur={() => { if (other?.data) compared(); }}>
            <CompareSavings result={other} f={f} edit={edit} />
          </div>}
        </SavingsResult>}
      </ResultState>,
    };
  }
  if (tool === "split") {
    const { people, expenses } = fromSplitFields(f);
    const result = splitView(people, expenses, currency);
    const v = result.data;
    return {
      ...copy(v && m(v.total) + " shared", v && (v.repayments.map(r => r.from + " pays " + r.to + " " + m(r.amount) + ".").join(" ") || "Everyone is even.")),
      after, result: <ResultState result={result} empty={people.length < 2 ? "Add at least two people, then enter your first expense." : "Add an expense to see who owes what."}>
        {view => <SplitResult view={view} />}
      </ResultState>,
    };
  }
  const result = budgetView(f, tool === "family");
  const v = result.data;
  const paid = v?.lines.find(l => l.paid && !l.confirmed);
  const goTo = (key: string) => focusSoon(() => {
    const field = document.getElementById("price-" + key);
    if (field?.closest("details")) field.closest("details")!.open = true;
    field?.scrollIntoView({ block: "center" });
    return field;
  });
  const compareChange = (kind: Change, value: string) =>
    kind === "shorter" ? compareView(f, "accommodation", { nights: String(Number(f.nights) - 1) }) :
    kind === "rooms" ? compareView(f, "accommodation", { rooms: value }) :
    compareView(f, kind, { [kind]: value, [kind + "High"]: "" });
  return {
    ...copy(v && moneyRange(v.entered, currency) + (v.partial ? " priced so far" : " in total"),
      v && (v.partial ? "Missing " + v.missing.map(x => x.label).join(", ") + ". " : "") +
      (v.paid ? m(v.paid) + " paid. " + moneyRange(v.remaining, currency) + " left on these costs." : "")),
    result: <ResultState result={result} empty="Enter your first price, such as flights for the group. Choose the unit for each cost. Add a budget to see how much room you have left.">
      {view => <>
        <BudgetResult view={view} onMissing={goTo} />
        {v && !v.partial && <CompareChange currency={currency} nights={Number(f.nights)} onCompare={compareChange} onCompared={compared} />}
      </>}
    </ResultState>,
    after: v && <>
      <PlannerStep
        sample={!!f.sample} confirmed={v.lines.filter(l => l.confirmed).length}
        estimates={v.lines.filter(l => !l.confirmed).map(l => l.label)}
        typical={typical} onTypical={setTypical} destination={f.destination ?? ""}
        countries={countries.map(c => c.name)} onDestination={destination => edit({ destination })}
        onContinue={() => proceed("check")}
        error={!error ? undefined : !v.budget ?
          { text: "Add your budget first, so there’s something to compare with.", label: "Add a budget", onGo: () => goTo("budget") } :
          paid && /confirm the full cost/i.test(error) ? { text: "You’ve paid part of " + paid.label.toLowerCase() + ". Confirm the full price first.", label: "Go to " + paid.label.toLowerCase(), onGo: () => goTo(paid.key) } : { text: error }}
      />
      <div className="no-print">
        <p className="st-small">Prefer the signed-in planner? Only confirmed costs go along. Review before generating a plan.</p>
        <Button kind="text" onClick={() => proceed("plan")}>Continue planning</Button>
      </div>
    </>,
  };
}
