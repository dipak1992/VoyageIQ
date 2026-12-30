"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { CostLineView, DecisionView, Range } from "../contracts";
import { verdictSentence, verdictWord } from "../adapters/decision-view";
import { money, plural } from "../format";
import { announce } from "../ui/announce";
import { Button } from "../ui/button";
import { MoneyRange } from "../ui/money-range";
import { Point, type PointState } from "../ui/route";
import { FitLine } from "./fit-line";
import { nextStep, type DecisionAction, type NextStep } from "./next-step";
import { verdictStyle } from "./verdict";

/** The answer. Verdict, whole-party cost, budget, what is left or short, how sure it is, then the one thing to do next. */
export function DecisionPanel({
  decision: d,
  onAction,
  secondary,
  level = "h1",
  step: given,
  was,
}: {
  decision: DecisionView;
  onAction: (a: DecisionAction) => void;
  secondary?: ReactNode;
  level?: "h1" | "h2";
  /** Replaces the suggested action where the page can't do it, such as in a calculator. */
  step?: NextStep;
  /** The total before the last change, so the traveler can see what a real price did. */
  was?: Range | null;
}) {
  const { icon: Icon, solid } = verdictStyle[d.kind],
    step = given ?? nextStep(d),
    H = level,
    wide = d.wide && d.kind === "tight";
  const spoken = `${verdictWord(d)}. ${verdictSentence(d)}`,
    last = useRef(spoken);
  useEffect(() => {
    if (last.current !== spoken) announce(`Now: ${spoken}`);
    last.current = spoken;
  }, [spoken]);
  const diff = d.difference;
  const gap =
    !diff || d.kind === "incomplete"
      ? null
      : diff.high <= 0
        ? ["Money left", diff.low === diff.high ? money(-diff.high, d.currency) : `At least ${money(-diff.high, d.currency)}`]
        : null;
  const count = (x: CostLineView["status"]) => d.lines.filter(l => l.status === x).length,
    examples = d.lines.filter(l=>l.status==="confirmed" && l.example).length,
    quotes = d.lines.filter(l=>l.status==="estimated" && l.provider).length,
    known = count("confirmed")-examples,
    transferred = d.lines.filter(l=>l.status==="estimated" && l.calculatorEstimate),
    fictional = transferred.filter(l=>l.example).length,
    typical = count("estimated")-quotes-transferred.length,
    absent = count("missing");
  return (
    <section
      aria-label="Trip answer"
      className="rounded-surface border border-line bg-surface px-5 pb-5 pt-5 shadow-lift md:px-8 md:pb-7 md:pt-7"
    >
      <H data-answer="" className="flex items-start gap-3 md:gap-4">
        <span
          aria-hidden
          data-fill
          className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-white md:mt-1.5 md:size-10", solid)}
        >
          <Icon strokeWidth={2.5} className="size-5 md:size-6" />
        </span>
        <span className="st-verdict">{verdictWord(d)}</span>
      </H>
      <p className="mt-2.5 max-w-[48ch] text-ink-2 md:mt-3 md:text-lg">
        {wide && <strong className="font-semibold text-ink">Your estimate is still wide. </strong>}
        {verdictSentence(d)}
      </p>
      <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3 md:mt-6">
        <Fact
          label={
            d.missingPrices
              ? "Priced so far"
              : d.leftOut.length === 1
                ? `Estimated cost without ${d.leftOut[0]}`
                : d.party.travelers > 1
                  ? `Whole trip, all ${d.party.travelers} travelers`
                  : "Whole trip"
          }
        >
          {d.total ? <MoneyRange value={d.total} currency={d.currency} /> : "No prices yet"}
          {was && d.total && (was.low !== d.total.low || was.high !== d.total.high) && (
            <span className="st-small mt-0.5 block font-normal tracking-normal text-ink-2">
              Was <MoneyRange value={was} currency={d.currency} />
            </span>
          )}
        </Fact>
        <Fact label={d.scope === "remaining" ? "Budget for what’s left" : "Your budget"}>{money(d.budget, d.currency)}</Fact>
        {gap && <Fact label={gap[0]}>{gap[1]}</Fact>}
        {d.paid > 0 && d.remaining && (
          <Fact label="Still to pay">
            <MoneyRange value={d.remaining} currency={d.currency} />
          </Fact>
        )}
      </dl>
      <FitLine
        total={d.compared.range}
        paid={d.compared.paid}
        budget={d.budget}
        currency={d.currency}
        kind={d.kind}
        incomplete={d.missingPrices}
        className="mt-4 md:mt-6"
      />
      <ul
        aria-label="What this answer is based on"
        className="st-small mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-ink-2"
      >
        {examples>0 && <Basis state="estimate">{plural(examples,"example price")}</Basis>}
        {fictional>0 && <Basis state="estimate">{plural(fictional,"example estimate")}</Basis>}
        {transferred.length>fictional && <Basis state="estimate">{plural(transferred.length-fictional,"calculator estimate")}</Basis>}
        {quotes>0 && <Basis state="estimate">{plural(quotes,"provider quote")}</Basis>}
        {known > 0 && <Basis state="settled">{plural(known, "price")} you entered</Basis>}
        {typical > 0 && <Basis state="estimate">{plural(typical, "typical price")}</Basis>}
        {absent > 0 && <Basis state="missing">{plural(absent, "price")} missing</Basis>}
      </ul>
      <div className="no-print mt-4 gap-x-8 md:mt-5 md:flex md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="font-semibold">{step.title}</p>
          {!step.why.startsWith(step.title) && <p className="mt-0.5 max-w-[46ch] text-ink-2">{step.why}</p>}
        </div>
        <Button onClick={() => onAction(step.action)} className="mt-3 w-full shrink-0 sm:w-auto md:mt-0">
          {step.label}
        </Button>
      </div>
      {secondary && <div className="no-print mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 empty:hidden">{secondary}</div>}
    </section>
  );
}
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="st-small text-ink-2">{label}</dt>
      <dd className="st-figure mt-0.5">{children}</dd>
    </div>
  );
}
function Basis({ state, children }: { state: PointState; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-2">
      <Point state={state} />
      {children}
    </li>
  );
}

/** Kept apart from the money answer on purpose: how sure is it, and does the schedule work. */
export function Confidence({ decision: d }: { decision: DecisionView }) {
  const schedule: Record<string, string> = {
    Realistic: "The schedule looks workable",
    Busy: "The schedule looks busy",
    Unrealistic: "The schedule doesn’t fit yet",
    "Insufficient information": "Not enough detail to check the schedule",
  };
  return (
    <section aria-label="How sure is this" className="grid gap-6 sm:grid-cols-2">
      <div>
        <h2 className="font-semibold">How sure are the prices?</h2>
        <p className="mt-1 text-ink-2">
          {d.reliability}.{" "}
          {d.lines.some(l => l.status === "estimated" && !l.calculatorEstimate && !l.provider)
            ? "Typical prices aren’t live fares or quotes."
            : "Check them again before you book."}
        </p>
      </div>
      <div>
        <h2 className="font-semibold">Does the schedule work?</h2>
        <p className="mt-1 text-ink-2">
          {schedule[d.schedule.state] ?? d.schedule.state}.{d.schedule.reasons[0] && ` ${d.schedule.reasons[0]}.`}
        </p>
      </div>
    </section>
  );
}
