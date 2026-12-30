"use client";
import { ChevronRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Category, CostLineView, DecisionView } from "../contracts";
import { money, moneyRange, moneyWords } from "../format";
import { Point, type PointState } from "../ui/route";
import { Spoken } from "../ui/spoken";

const groups: { calculatorEstimate?:boolean;example?:boolean;provider?:boolean;status: CostLineView["status"]; title: string; note: string }[] = [
  { status: "missing", title: "Still needed", note: "Not in the total yet" },
  { status:"confirmed", example:true, title:"Example prices", note:"Illustrative amounts. Verify older edits and payments." },
  { status:"estimated", calculatorEstimate:true, example:true, title:"Example estimates", note:"Includes fictional prices from the calculator" },
  { status:"estimated", calculatorEstimate:true, title:"Calculator estimates", note:"Replace these when you know your final costs" },
  { status:"estimated", provider:true, title:"Provider quotes", note:"Verify availability before booking" },
  { status: "confirmed", title: "Prices you entered", note: "" },
  { status: "estimated", title: "Typical prices", note: "Replace these with real prices when you have them" },
  { status: "excluded", title: "Not counted", note: "Outside this budget" },
];
const point: Record<CostLineView["status"], PointState | undefined> = {
  missing: "missing",
  confirmed: "settled",
  estimated: "estimate",
  excluded: undefined,
};
/** Every cost in one list, grouped by how much we know about it. Each row opens the price editor. */
export function CostBreakdown({
  decision: d,
  onEdit,
  readOnly,
}: {
  decision: DecisionView;
  onEdit: (category: Category) => void;
  readOnly?: boolean;
}) {
  const top = Math.max(1, ...d.lines.map(l => l.amount?.high ?? 0));
  return (
    <div className="space-y-8">
      {groups.map(g => {
        const lines = d.lines.filter(l => l.status === g.status && (g.status!=="confirmed" || !!l.example===!!g.example) && (g.status!=="estimated" || (!!l.provider===!!g.provider && !!l.calculatorEstimate===!!g.calculatorEstimate && (!l.calculatorEstimate || !!l.example===!!g.example))));
        if (!lines.length) return null;
        return (
          <section key={g.title} aria-label={g.title}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="flex items-center gap-2 font-semibold">
                {point[g.status] && <Point state={point[g.status]!} />}
                {g.title}
              </h3>
              {g.note && <p className="st-small text-ink-3">{g.note}</p>}
            </div>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {lines.map(l => (
                <Row key={l.id} line={l} d={d} top={top} onEdit={onEdit} readOnly={readOnly} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
function Row({
  line: l,
  d,
  top,
  onEdit,
  readOnly: whole,
}: {
  line: CostLineView;
  d: DecisionView;
  top: number;
  onEdit: (c: Category) => void;
  readOnly?: boolean;
}) {
  const readOnly = whole || l.locked;
  const name = l.place ? `${l.label} in ${l.place}` : l.label;
  const body = (
    <>
      <span data-grow="" className="min-w-0 flex-1">
        <span className="font-semibold">{name}</span>
        <span className="st-small mt-0.5 block text-ink-3">
          {l.entered && !l.amount ? `${l.entered} · No exchange rate available` : l.covers}
          {l.each && (
            <>
              . <Spoken>{l.each}</Spoken>
            </>
          )}
          {l.entered && l.amount && (
            <>
              . {l.entered}. {l.rateNote}
            </>
          )}
          {l.locked && l.status !== "excluded" && !whole && ". Protected booking, so it can’t be changed here"}
          {l.paid > 0 && <span className="font-medium text-ink"> · {money(l.paid, d.currency)} paid</span>}
        </span>
        {l.status === "estimated" && l.amount && l.amount.high > l.amount.low && (
          <span aria-hidden className="relative mt-2 flex h-1 max-w-60 items-center">
            <span className="h-px w-full bg-line" />
            <span
              data-fill
              className="st-dash absolute inset-y-0 text-sea [--dash:5px]"
              style={{ left: `${(l.amount.low / top) * 100}%`, width: `${((l.amount.high - l.amount.low) / top) * 100}%` }}
            />
          </span>
        )}
      </span>
      <span className={cn("shrink-0 text-right font-semibold", !l.amount && "text-sea")}>
        {l.amount ? (
          <>
            <span aria-hidden>{moneyRange(l.amount, d.currency)}</span>
            <span className="sr-only">{moneyWords(l.amount, d.currency)}</span>
          </>
        ) : l.status === "excluded" ? (
          <span className="font-normal text-ink-3">Not counted</span>
        ) : (
          <span className="inline-flex items-center gap-1">
            <Plus aria-hidden className="size-4" />
            Add price
          </span>
        )}
      </span>
      {!readOnly && <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-3" />}
    </>
  );
  return (
    <li>
      {readOnly ? (
        <div className="flex items-center gap-3 py-3.5">{body}</div>
      ) : (
        <button
          type="button"
          data-return={`cost-${l.category}`}
          onClick={() => onEdit(l.category)}
          className="flex w-full items-center gap-3 rounded-control py-3.5 text-left transition-colors hover:bg-sunk sm:-mx-3 sm:w-[calc(100%+1.5rem)] sm:px-3"
        >
          <span className="sr-only">Edit </span>
          {body}
        </button>
      )}
    </li>
  );
}
