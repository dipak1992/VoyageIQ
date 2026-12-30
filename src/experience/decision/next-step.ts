import type { Category, DecisionView } from "../contracts";
import { money } from "../format";

export type DecisionAction = { type: "cost"; category: Category } | { type: "cheaper" } | { type: "edit" } | { type: "save" };
/** `title` names the situation, `label` is the button. They never repeat each other. */
export interface NextStep {
  title: string;
  label: string;
  why: string;
  action: DecisionAction;
}
const short: Partial<Record<Category, string>> = {
  flights: "flight cost",
  accommodation: "hotel price",
  activities: "activity costs",
  intercity: "travel cost between stops",
  airport_transfer: "airport transfer cost",
  visa_permits: "visa or permit cost",
  transport: "local travel cost",
};
const noun = (c: Category, label: string) => short[c] ?? label.toLowerCase() + " cost";
const addLabel = (c: Category, label: string) => `Add your ${noun(c, label)}`;
const daily: Category[] = ["accommodation", "food", "transport", "activities"];

/** Says which cost is doing the damage. Reads amounts the engine reported, and never adds a new one. */
function overBecause(d: DecisionView) {
  const biggest = d.lines.filter(l => l.amount && l.status !== "excluded").sort((a, b) => b.amount!.low - a.amount!.low)[0];
  if (!biggest?.amount) return { title: "Next: lower the cost", why: "Change the trip, or raise your budget." };
  const name = biggest.label.toLowerCase(),
    // A shorter trip does lower a daily cost, so this only applies to costs paid once.
    alone = d.scope !== "remaining" && !daily.includes(biggest.category) && biggest.amount.low > d.budget;
  const title = `Biggest cost: ${name}, ${money(biggest.amount.low, d.currency)}${biggest.amount.high > biggest.amount.low ? " or more" : ""}`;
  const gap = d.compared.range && d.compared.range.low - d.budget;
  const exact = !d.incomplete && d.scope==="total" && d.compared.range &&
    d.compared.range.low===d.compared.range.high && d.compared.range.low>0;
  const share = exact && d.compared.range ?
    Math.round(100*biggest.amount.low/d.compared.range.low) : 0;
  const why = [
    share>0 && biggest.category==="flights" ? 'Flights account for '+share+'% of your trip.' : "",
    gap && gap>0 ? "To stay within "+money(d.budget,d.currency)+", "+(d.scope==="remaining"?"the amount due":"total costs")+
      " must fall by "+(exact?"":"at least ")+money(gap,d.currency)+"." : "Review missing prices before deciding.",
    alone ? "This cost alone exceeds the budget. A shorter trip won’t fix it." : "",
  ].filter(Boolean).join(" ");
  return {title,why};
}

/** Picks the single most useful action from what the engine reported. */
export function nextStep(d: DecisionView): NextStep {
  // Protected bookings can't be changed here, so never send someone to one.
  const open = (c: Category) => !d.lines.some(l => l.category === c && l.locked),
    gap = d.missing.find(m => !m.category || open(m.category));
  if (d.kind === "over" || d.unlikely) {
    if (d.scope !== "remaining" && d.lines.some(l=>l.category==="flights" && !l.locked && l.status!=="excluded" && l.amount && (l.amount.low>d.budget || (!d.incomplete && l.amount.low>0 && d.lines.every(x=>!x.amount || x.status==="excluded" || x.amount.low<=l.amount!.low)))))
      return {...overBecause(d),label:"Edit flights",action:{type:"cost",category:"flights"}};
    // The comparison needs a full set of prices, so it is only offered when nothing is missing.
    return !d.incomplete && d.lines.some(l => l.category === "accommodation" && l.status === "estimated" && !l.calculatorEstimate && !l.locked)
      ? {
          title: "Easiest cost to change: lodging",
          label: "Check a cheaper option",
          why: "It’s still an estimate. See what simpler rooms would save.",
          action: { type: "cheaper" },
        }
      : { ...overBecause(d), label: "Change this trip", action: { type: "edit" } };
  }
  if (gap?.kind === "rate") {
    const line = d.lines.find(l => l.entered && !l.amount && !l.locked);
    if (line)
      return {
        title: gap.text,
        label: `Enter ${line.label.toLowerCase()} in ${d.currency}`,
        why: `${gap.text}.`,
        action: { type: "cost", category: line.category },
      };
  }
  if (gap?.category)
    return {
      title: `Missing: your ${noun(gap.category, d.lines.find(l => l.category === gap.category)?.label ?? "other")}`,
      label: addLabel(gap.category, d.lines.find(l => l.category === gap.category)?.label ?? "other"),
      why:
        gap.category === "flights"
          ? "Flights can decide this. Check a fare for your dates and enter the total."
          : d.missing.length > 1
            ? `${d.missing.length} things are still missing. Start with this one.`
            : `${gap.text} to complete the answer.`,
      action: { type: "cost", category: gap.category },
    };
  if (gap) return { title: gap.text, label: "Finish trip details", why: `${gap.text}.`, action: { type: "edit" } };
  if (d.kind === "tight" && d.widest && open(d.widest.category))
    return {
      title: `Biggest unknown: ${d.widest.label.toLowerCase()}`,
      label: addLabel(d.widest.category, d.widest.label),
      why: `It could vary by ${money(d.widest.gap, d.currency)}. A real price will narrow this down.`,
      action: { type: "cost", category: d.widest.category },
    };
  // Nothing left that can be changed here.
  if (d.kind === "tight" || d.kind === "incomplete")
    return {
      title: d.kind === "tight" ? "This trip is close to your budget" : "Some bookings are protected",
      label: "Review this trip",
      why:
        d.kind === "tight"
          ? "The least certain cost is a protected booking, so it can’t be changed here."
          : "The missing price belongs to a protected booking, so it can’t be added here.",
      action: { type: "edit" },
    };
  return {
    title: "This trip fits your budget",
    label: "Save this trip",
    why: "Check current prices before you book.",
    action: { type: "save" },
  };
}
