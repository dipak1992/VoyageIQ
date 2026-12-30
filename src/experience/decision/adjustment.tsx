"use client";
import { useRef, useState } from "react";
import { ArrowRight, Check as Tick } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdjustmentOutcome, AdjustmentView, CurrencyCode, Range } from "../contracts";
import { money } from "../format";
import { attempt } from "../ui/attempt";
import { Button, ButtonLink } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { focusInvalid, focusSoon } from "../ui/focus";
import { MoneyRange } from "../ui/money-range";
import { Notice, type Tone } from "../ui/feedback";
import { MoneyField } from "../ui/field";
import { afterSheets } from "../ui/sheet-history";

const says: Record<AdjustmentOutcome, { tone: Tone; title: string; note: string }> = {
  guaranteed: { tone: "success", title: "This costs less", note: "Lower at every point in the estimate." },
  possible: { tone: "caution", title: "This might cost less", note: "The two estimates overlap, so a saving isn’t certain." },
  equivalent: { tone: "info", title: "About the same cost", note: "There’s no saving to apply." },
  no_saving: { tone: "info", title: "No saving at this price", note: "Your original plan costs the same or less." },
  more_expensive: { tone: "caution", title: "This costs more", note: "Keep your original plan, or try a lower price." },
  insufficient: {
    tone: "info",
    title: "We can’t compare these yet",
    note: "Some prices are missing, or your lodging price is already set.",
  },
};
export function savingsText(v: AdjustmentView) {
  if (!v.savings) return null;
  const m = (n: number) => money(Math.abs(n), v.currency),
    { low, high } = v.savings;
  if (v.outcome === "guaranteed") return low === high ? `Save ${m(low)}` : `Save ${m(low)} to ${m(high)}`;
  if (v.outcome === "possible") return low < 0 ? `Could save up to ${m(high)}, or cost up to ${m(low)} more` : `Up to ${m(high)} less`;
  if (v.outcome === "more_expensive") return `${m(high)} to ${m(low)} more`;
  return null;
}
/** Compares without changing anything. Only `onApply` changes the plan. */
export function AdjustmentDialog({
  onCompare,
  onApply,
  onClose, recovery,
  onApplied,
  currency,
  nights,
}: {
  onCompare: (quote: number | null) => Promise<AdjustmentView | string>;
  onApply: (v: AdjustmentView) => Promise<string | null>;
  onClose: () => void; recovery?:React.ReactNode;
  /** Runs after applying, once the sheet has gone. Go to the new trip here, never inside `onApply`. */
  onApplied?: () => void;
  currency: CurrencyCode;
  nights: number;
}) {
  const [quote, setQuote] = useState<number | null>(null),
    [view, setView] = useState<AdjustmentView>(),
    [error, setError] = useState<string>(),
    [busy, setBusy] = useState<"compare" | "apply">();
  const answer = useRef<HTMLDivElement>(null);
  async function compare(simple: boolean) {
    if (!simple && !(quote && quote > 0)) {
      setError("Enter the total for your whole stay.");
      return focusInvalid();
    }
    setError(undefined);
    setBusy("compare");
    const r = await onCompare(simple ? null : quote).catch(() => "We couldn’t compare these. Check your connection and try again.");
    setBusy(undefined);
    if (typeof r === "string") setError(r);
    else {
      setView(r);
      focusSoon(() => answer.current);
    }
  }
  async function apply() {
    setBusy("apply");
    const problem = await attempt(() => onApply(view!));
    setBusy(undefined);
    if (problem) setError(problem);
    else {
      onClose();
      if (onApplied) afterSheets(onApplied);
    }
  }
  const close = () => {
    if (busy !== "apply") onClose();
  };
  const again = () => {
    setView(undefined);
    setError(undefined);
    focusSoon(() => document.querySelector<HTMLElement>("dialog[open] input"));
  };
  const say = view && says[view.outcome],
    saving = view && savingsText(view);
  return (
    <Dialog
      title="Check a cheaper option"
      onClose={close}
      footer={
        view ? (
          <>
            {view.canApply && view.canSave && (
              <Button onClick={apply} busy={busy === "apply" ? "Applying" : undefined}>
                {view.credit ? "Use this plan for 1 credit" : "Use this plan"}
              </Button>
            )}
            {view.canApply && !view.canSave && (
              <ButtonLink href="/pricing" replace>
                See trip options
              </ButtonLink>
            )}
            {!view.canApply && <Button onClick={again}>Try a different price</Button>}
            <Button kind="secondary" onClick={close} disabled={busy === "apply"}>
              Keep my original plan
            </Button>
          </>
        ) : (
          <Button kind="secondary" onClick={onClose}>
            Keep my original plan
          </Button>
        )
      }
    >
      {!view || !say ? (
        <form
          className="space-y-5"
          onSubmit={e => {
            e.preventDefault();
            void compare(false);
          }}
        >
          <p className="text-ink-2">Compare a different place to stay. Your plan won’t change unless you choose to use it.</p>
          <MoneyField
            label="Lodging price for the whole stay"
            data-autofocus=""
            hint={`All rooms, all ${nights} nights, with taxes`}
            value={quote}
            onValue={setQuote}
            currency={currency}
            error={error}
          />
          {error && recovery}
          <Button type="submit" full busy={busy ? "Comparing" : undefined}>
            Compare this price
          </Button>
          <div className="flex items-center gap-3 text-ink-3">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
          <Button kind="secondary" full onClick={() => compare(true)} disabled={!!busy}>
            Try simpler lodging
          </Button>
        </form>
      ) : (
        <div className="st-reveal space-y-6">
          <div ref={answer} tabIndex={-1} className="-mx-2 -mt-2 rounded-surface px-2 pt-2 pb-1">
            <Notice tone={say.tone} title={say.title}>
              {say.note}
            </Notice>
            {saving && <p className="st-title mt-6">{saving}</p>}
          </div>
          {error && (
            <Notice tone="error" live>
              {error} {recovery}
            </Notice>
          )}
          {view.canApply && (view.credit || !view.canSave) && (
            <p className="font-semibold">
              {view.canSave
                ? "Using this plan takes 1 trip credit. It’s saved as a new trip and your original stays."
                : "Changing this trip needs a trip credit or Pro. Comparing is free."}
            </p>
          )}
          <Compare view={view} />
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold">What changes</h3>
              <p className="mt-1 text-ink-2">{view.change}</p>
            </div>
            <div>
              <h3 className="font-semibold">What stays</h3>
              <ul className="mt-1 space-y-1 text-ink-2">
                {view.keeps.map(k => (
                  <li key={k} className="flex gap-2">
                    <Tick aria-hidden className="mt-1 size-4 shrink-0 text-fits" />
                    {k}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="st-small text-ink-2">
            <strong className="text-ink">Still uncertain:</strong> {view.uncertainty}.
          </p>
          {view.canApply && (
            <Button kind="text" size="sm" onClick={again}>
              Try a different price
            </Button>
          )}
        </div>
      )}
    </Dialog>
  );
}
function Compare({ view: v }: { view: AdjustmentView }) {
  const max = Math.max(v.original.high, v.revised.high, 1);
  // The same line as the budget: solid up to the low price, dashed for what could still be added.
  const bar = (r: Range, now: boolean) => (
    <span aria-hidden className={cn("relative mt-2 flex h-3 items-center", now ? "text-sea" : "text-ink-3")}>
      <span className="absolute inset-x-0 h-px bg-ink/15" />
      <span data-fill className="relative h-1.5 bg-current" style={{ width: `${(r.low / max) * 100}%` }} />
      {r.high > r.low && (
        <span data-fill className="st-dash relative h-1.5 [--dash:8px]" style={{ width: `${((r.high - r.low) / max) * 100}%` }} />
      )}
    </span>
  );
  return (
    <div className="space-y-4 rounded-surface border border-line p-4">
      {(
        [
          ["Lodging now", v.original, false],
          ["Lodging with this option", v.revised, true],
        ] as const
      ).map(([label, r, now]) => (
        <div key={label}>
          <div className="flex flex-wrap justify-between gap-x-4">
            <span className="text-ink-2">{label}</span>
            <strong>
              <MoneyRange value={r} currency={v.currency} />
            </strong>
          </div>
          {bar(r, now)}
        </div>
      ))}
      {v.originalTotal && v.revisedTotal && (
        <p className="flex flex-wrap items-center gap-x-2 border-t border-line pt-3">
          <span className="text-ink-2">{v.totals === "trip" ? "Whole trip" : "Left to pay"}</span>
          <span className="font-medium">
            <MoneyRange value={v.originalTotal} currency={v.currency} />
          </span>
          <ArrowRight aria-label="becomes" className="size-4 text-ink-3" />
          <strong>
            <MoneyRange value={v.revisedTotal} currency={v.currency} />
          </strong>
        </p>
      )}
    </div>
  );
}
