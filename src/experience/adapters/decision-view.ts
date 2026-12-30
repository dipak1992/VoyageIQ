import type { Decision, Line } from "@/lib/decision/engine";
import type { AdjustmentOutcome, AdjustmentView, CostLineView, CurrencyCode, DecisionView, MissingView, Range } from "../contracts";
import { labels, type Category } from "@/lib/decision/categories";
import { list, money, moneyRange, plural, toMinor } from "../format";

const kinds = { WITHIN_BUDGET: "fits", TIGHT: "tight", OVER_BUDGET: "over", INCOMPLETE: "incomplete" } as const;
/** Friendlier names than the internal labels. Same categories, same order. */
export const costNames: Record<Category, string> = {
  ...labels,
  transport: "Getting around",
  intercity: "Travel between stops",
  visa_permits: "Visas and permits",
  emergency_buffer: "Safety cushion",
};

function covers(line: Line, d: Decision) {
  const people = plural(d.party.travelers, "person", "people");
  switch (line.unit) {
    case "room-night": {
      const nights = line.quantity / d.party.rooms;
      return `${plural(d.party.rooms, "room")} × ${plural(nights, "night")}`;
    }
    case "traveler-day":
      return `${people} × ${plural(line.quantity / d.party.travelers, "day")}`;
    case "traveler":
      return `For each of ${people}`;
    case "adult":
      return plural(line.quantity, "adult");
    case "child":
      return plural(line.quantity, "child", "children");
    case "infant":
      return plural(line.quantity, "infant");
    case "room":
      return plural(line.quantity, "room");
    case "night":
      return plural(line.quantity, "night");
    case "day":
      return plural(line.quantity, "day");
    case "vehicle":
      return plural(line.quantity, "vehicle");
    case "booking":
      return plural(line.quantity, "booking");
    default:
      return d.party.travelers > 1 ? `Whole group of ${d.party.travelers}` : "Whole trip";
  }
}
const each: Partial<Record<Line["unit"], string>> = {
  "room-night": "per room, per night",
  "traveler-day": "per person, per day",
  traveler: "per person",
  room: "per room",
  night: "per night",
  day: "per day",
  adult: "per adult",
  child: "per child",
  vehicle: "per vehicle",
};

function lineView(line: Line, i: number, d: Decision, locked: Category[]): CostLineView {
  const foreign = line.original && line.currency !== d.currency;
  return {
    id: `${line.category}-${line.stop ?? "all"}-${i}`,
    calculatorEstimate:line.source==="estimate", example:line.example, provider:line.source==="provider",
    category: line.category,
    label: costNames[line.category],
    place: line.stop === undefined || d.allocations.length < 2 ? undefined : d.allocations[line.stop]?.name,
    covers:
      line.status === "excluded" ? "Not counted in this budget" : line.status === "missing" && !foreign ? "No price yet" : line.parts ?
        line.parts.map(p => {
          const label = {adult:"Adult extras", child:"Child extras", infant:"Infant extras", other:"Other costs"}[p.key];
          const amount = moneyRange({low:toMinor(p.price,line.currency), high:toMinor(p.estimateHigh ?? p.price,line.currency)},line.currency);
          return label+" "+amount+(p.example?" (example)":"")+(p.estimateHigh!=null?" (estimate)":" (confirmed)");
        }).join(" · ") : covers(line, d),
    each:
      line.unitPrice && each[line.unit] && line.quantity > 1
        ? `${moneyRange(line.unitPrice, line.currency)} ${each[line.unit]}`
        : undefined,
    status: line.status !== "excluded" && foreign && !line.converted ? "missing" : line.status,
    amount: line.converted,
    paid: line.paidConverted ?? 0,
    entered: foreign && (line.source === "customer" || line.source === "estimate") ? moneyRange(line.original!, line.currency) : undefined,
    own: line.source === "customer" && line.original ? { amount: line.original.low, paid: line.paid, currency: line.currency } : undefined,
    locked: locked.includes(line.category) || (d.scope === "land" && line.category === "flights"),
    rateNote: line.rate ? `Rate dated ${line.rate.asOf}` : undefined,
  };
}

const details: Record<string, string> = {
  travelers: "who is going",
  departureCity: "where you’re leaving from",
  budget: "your budget",
  currency: "your currency",
  days: "how long you’re going",
  destination: "where you’re going",
  rooms: "how many rooms you need",
  dates: "your dates",
};
/** Leaving one of these out changes what the answer means. */
const main: Category[] = ["flights", "accommodation", "food", "transport", "activities"];
function missingView(gap: string, i: number, d: Decision): MissingView {
  const rate = /^Missing (\w+) to (\w+) exchange rate$/.exec(gap);
  if (rate) return { id: `gap-${i}`, kind: "rate", text: `We have no ${rate[1]} to ${rate[2]} rate, so that price isn’t in the total` };
  const add = /^Add (.+) or review scope$/.exec(gap);
  const category = add && (Object.keys(labels) as Category[]).find(key => labels[key].toLowerCase() === add[1]);
  if (category) {
    return {
      id: `gap-${i}`,
      kind: "cost",
      category,
      text:
        category !== "intercity" || d.allocations.length < 2
          ? `Add your ${costNames[category].toLowerCase()} cost`
          : d.allocations.length === 2
            ? `Add the cost of getting from ${d.allocations[0].name} to ${d.allocations[1].name}`
            : `Add the cost of all travel between ${list(d.allocations.map(a => a.name))}`,
    };
  }
  const friendly: Record<string, string> = {
    "Confirm party, dates, budget and expense scope": "Confirm who is going, your dates and your budget",
    "Confirm room count and occupancy": "Confirm how many rooms you need",
    "Confirm uncovered lodging nights": "Some nights have no lodging yet",
    "Check party size for this travel style": "Check how many people are going",
    "No comparable prices in scope": "Add at least one price",
  };
  const detail = /^Confirm (\w+)$/.exec(gap)?.[1];
  // Nights without lodging, or nothing priced at all, leave the total short. The rest are details.
  const unpriced = (i===0 && "comparisonOnHold" in d && d.comparisonOnHold===true) || gap === "Confirm uncovered lodging nights" || gap === "No comparable prices in scope";
  return {
    id: `gap-${i}`,
    kind: unpriced ? "cost" : "detail",
    text: friendly[gap] ?? (detail && details[detail] ? `Confirm ${details[detail]}` : gap),
  };
}

/** `locked` comes from the saved input, `details.locked`. The decision doesn’t carry it. */
export function toDecisionView(d: Decision, locked: Category[] = []): DecisionView {
  const spread = new Map<Category, number>();
  for (const line of d.lines)
    if (line.included && line.converted)
      spread.set(line.category, (spread.get(line.category) ?? 0) + line.converted.high - line.converted.low);
  const [category, gap] = [...spread].sort((a, b) => b[1] - a[1])[0] ?? [];
  const all = [...spread.values()].reduce((a, b) => a + b, 0);
  const missing = d.gaps.map((g, i) => missingView(g, i, d));
  // Put the price that usually matters most first. Order only, no recalculation.
  missing.sort(
    (a, b) => Number(b.category === "flights") - Number(a.category === "flights") || Number(b.kind === "cost") - Number(a.kind === "cost"),
  );
  const missingPrices = missing.some(m => m.kind !== "detail"),
    compared = d.scope === "remaining" ? d.remaining : d.total;
  return {
    kind: kinds[d.state],
    unlikely: d.state === "INCOMPLETE" && d.comparable && !!d.compared && d.compared.low > d.budget,
    currency: d.currency,
    budget: d.budget,
    scope: d.scope,
    total: d.total,
    incomplete: d.incomplete || missing.length > 0,
    missingPrices,
    leftOut: d.lines.filter(l => !l.included && main.includes(l.category)).map(l => costNames[l.category].toLowerCase()),
    wide: !!compared && compared.high > compared.low * 2,
    compared: { range: compared, paid: d.scope === "remaining" ? 0 : (d.paid ?? 0) },
    paid: d.paid ?? 0,
    remaining: d.remaining,
    difference: d.difference,
    lines: d.lines.map((l, i) => lineView(l, i, d, locked)),
    missing,
    widest: category && gap ? { category, label: costNames[category], gap, share: gap / all } : undefined,
    reliability:
      {
        "Limited information": missingPrices ? "Some prices are missing" : "Some details aren’t confirmed yet",
        "Primarily confirmed": d.lines.some(l=>l.example) ? "Includes fictional example prices" : "Based on prices you entered",
        Estimated: d.lines.some(l=>l.source==="estimate") ? "Includes calculator estimates" : "Based on typical prices",
      }[d.reliability] ?? d.reliability,
    schedule: { state: d.feasibility.state, reasons: d.feasibility.reasons },
    party: { adults: d.party.adults, children: d.party.kids, infants: d.party.infants, travelers: d.party.travelers, rooms: d.party.rooms },
    days: d.days,
    nights: d.nights,
    shared: d.shared,
    stops: d.allocations.map(a => ({ name: a.name, country: a.country, days: a.days, nights: a.nights, subtotal: a.subtotal })),
    assumptions: d.assumptions,
  };
}

/** The preview from `alternative()`, or from the HTTP comparison, which names the lodging ranges `originalStay` and `replacement`. */
export interface EnginePreview {
  original: Range | null;
  revised: Range | null;
  originalStay?: Range;
  replacement?: Range;
  currency: CurrencyCode;
  savings: Range | null;
  outcome: string;
  change: string;
  uncertainty: string;
  canApply: boolean;
}
/** Takes the comparison response as it is returned today: `preview`, `credit` and `canSave`. `before` is the saved decision. */
export function toAdjustmentView(
  p: EnginePreview,
  before: Decision,
  access: { credit: boolean; canSave: boolean; key?: string } = { credit: false, canSave: true },
): AdjustmentView {
  const nested = !!(p.originalStay && p.replacement);
  const kept = before.lines
    .filter(l => l.included && l.category !== "accommodation" && l.status === "confirmed")
    .map(l => costNames[l.category]);
  return {
    outcome: p.outcome as AdjustmentOutcome,
    currency: p.currency,
    savings: p.savings,
    canApply: p.canApply,
    ...access,
    uncertainty: p.uncertainty,
    change: /quote/i.test(p.change)
      ? "Use your lodging price for the whole stay"
      : /economy/i.test(p.change)
        ? "Plan on simpler lodging"
        : "Nothing changes",
    original: p.originalStay ?? p.original ?? { low: 0, high: 0 },
    revised: p.replacement ?? p.revised ?? { low: 0, high: 0 },
    originalTotal: nested ? p.original : null,
    revisedTotal: nested ? p.revised : null,
    totals: before.scope === "remaining" ? "left to pay" : "trip",
    keeps: [
      "Same dates and nights",
      "Same itinerary",
      ...(kept.length ? [`Your ${[...new Set(kept)].slice(0, 2).join(" and ").toLowerCase()} costs`] : []),
    ],
  };
}

/** One sentence that says what the verdict means in money. */
export function verdictSentence(d: DecisionView): string {
  // Whatever the verdict, never let a budget that skips flights sound like the whole trip.
  return answer(d) + (d.leftOut.length ? ` This doesn’t include ${list(d.leftOut)}.` : "");
}
function answer(d: DecisionView): string {
  const m = (n: number) => money(Math.abs(n), d.currency);
  const diff = d.difference,
    exact = diff && diff.low === diff.high;
  if (d.kind === "incomplete") {
    if (!d.missingPrices)
      return d.unlikely
        ? "These costs already pass your budget. Confirm a few details to finish the answer."
        : "The prices are in. Confirm a few details to get your answer.";
    if (d.unlikely) return "Costs priced so far already pass your budget, and some prices are still missing.";
    return d.total
      ? "Some prices are missing, so this is not the full cost yet."
      : "Add a price to see how this trip compares with your budget.";
  }
  if (!diff && d.kind==="over" && d.missingPrices) return "Known costs already exceed your budget. Confirm the remaining prices.";
  if (!diff) return "Confirm your budget to see how this trip compares.";
  if (d.kind === "over")
    return `You’d need ${exact && !d.missingPrices ? "" : "at least "}${m(diff.low)} more for this trip${d.missingPrices ? ", and some prices are still missing" : ""}.`;
  if (d.kind === "fits")
    return diff.high === 0
      ? "The estimate uses your whole budget."
      : exact
        ? `You’d have ${m(diff.high)} left.`
        : `Even at the high end, you’d have ${m(diff.high)} left.`;
  return `${diff.low === 0 ? "The low end uses your whole budget." : `At the low end you’d have ${m(diff.low)} left.`} At the high end you’d be ${m(diff.high)} over.`;
}
/** A range that crosses the budget by a lot is not a close call, so it says so in words. The engine’s state is TIGHT for both. */
export const verdictWord = (d: { kind: DecisionView["kind"]; unlikely?: boolean; wide?: boolean }) =>
  d.unlikely
    ? "Unlikely to fit"
    : d.kind === "tight" && d.wide
      ? "Could go over budget"
      : { fits: "Fits your budget", tight: "Close to budget", over: "Over budget", incomplete: "Not sure yet" }[d.kind];
