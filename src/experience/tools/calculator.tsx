"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check as Tick, Copy, Printer } from "lucide-react";
import type { CalculatorResult } from "../contracts";
import { announce } from "../ui/announce";
import { Button } from "../ui/button";
import { focusInvalid, glide } from "../ui/focus";
import { Notice } from "../ui/feedback";
import { Stick } from "../ui/stick";

export const tools = [
  {
    href: "/trip-budget-calculator",
    name: "Trip budget calculator",
    ask: "What will the whole trip cost?",
    gives: "Adds up the prices you have, and shows what’s missing",
  },
  {
    href: "/family-vacation-cost-calculator",
    name: "Family vacation cost calculator",
    ask: "Can our family afford it?",
    gives: "Counts adults, children, infants and rooms separately",
  },
  {
    href: "/daily-travel-budget-calculator",
    name: "Daily travel budget calculator",
    ask: "How much can we spend each day?",
    gives: "What’s left for each day after spending and bookings",
  },
  {
    href: "/trip-cost-splitter",
    name: "Trip cost splitter",
    ask: "Who owes what?",
    gives: "Each person’s share, and suggested repayments",
  },
  {
    href: "/travel-savings-calculator",
    name: "Travel savings calculator",
    ask: "How much should we save?",
    gives: "A weekly or monthly amount to reach your trip date",
  },
];
export function ToolIndex() {
  return (
    <ul className="mt-6 border-t border-ink md:mt-8">
      {tools.map(t => (
        <li key={t.href} className="border-b border-line">
          <Link href={t.href} className="group relative grid gap-x-8 gap-y-1 py-5 pr-10 md:py-6 md:grid-cols-[1.25fr_1fr] md:items-center">
            <span>
              <span className="st-title block group-hover:text-sea">{t.ask}</span>
              <span className="mt-1 block font-medium text-ink-2">{t.name}</span>
            </span>
            <span className="text-ink-2">{t.gives}</span>
            <ArrowRight
              aria-hidden
              className="absolute right-1 top-1/2 size-6 -translate-y-1/2 text-sea transition-transform group-hover:translate-x-1"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Takes someone from the form to the answer: scrolls there and moves focus, so a screen reader starts at the result. */
export function showResult() {
  requestAnimationFrame(() => {
    // A number that needs fixing comes first.
    const wrong = document.querySelector("main form [aria-invalid=true]");
    if (wrong) return focusInvalid(() => wrong.closest("form"));
    const box = document.getElementById("result"),
      answer = box?.querySelector<HTMLElement>("[data-answer]");
    if (innerWidth < 1024) box?.scrollIntoView({ behavior: glide() });
    if (!answer) return;
    answer.tabIndex = -1;
    answer.focus({ preventScroll: true });
  });
}

/** Shared frame for all five tools. The result updates while someone types, beside the form on wide screens and one tap away on phones. */
export function CalculatorShell({
  children,
  result,
  after,
  below,
  copyText,
  summary,
}: {
  children: ReactNode;
  result: ReactNode;
  /** The optional, explicit step into the planner. */
  after?: ReactNode;
  below?: ReactNode;
  /** One plain sentence with the result. Copied, and read out after someone stops typing. */
  copyText?: string;
  /** The result in a few words for the phone bar, such as "$2,480 so far". */
  summary?: string;
}) {
  const [lastCopy, setCopy] = useState<{ text?: string; ok: boolean }>(),
    copied = lastCopy && lastCopy.text === copyText ? lastCopy.ok ? "yes" : "no" : undefined,
    [away, setAway] = useState(false);
  const first = useRef(copyText);
  useEffect(() => {
    if (first.current === copyText) return;
    first.current = copyText;
    if (!copyText) return;
    const t = setTimeout(() => announce(copyText), 900);
    return () => clearTimeout(t);
  }, [copyText]);
  useEffect(() => {
    // The phone bar is only useful while the answer is off screen.
    const box = document.getElementById("result");
    if (!box) return;
    const seen = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top > 0), {
      rootMargin: "0px 0px -140px",
    });
    seen.observe(box);
    return () => seen.disconnect();
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyText!);
      setCopy({ text: copyText, ok: true });
    } catch {
      setCopy({ text: copyText, ok: false });
    }
  };
  return (
    <div id="results">
      <div className="mt-6 grid print:block items-start gap-9 md:mt-10 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:gap-16">
        <div className="no-print min-w-0">{children}</div>
        <Stick id="result" top={96} className="space-y-4">
          {result}
          {copyText && (
            <div className="no-print flex flex-wrap items-center gap-2">
              <Button kind="secondary" size="sm" onClick={copy}>
                {copied === "yes" ? <Tick aria-hidden /> : <Copy aria-hidden />}
                {copied === "yes" ? "Copied" : "Copy result"}
              </Button>
              <Button kind="secondary" size="sm" onClick={() => window.print()}>
                <Printer aria-hidden />
                Print result
              </Button>
              {copied === "no" && (
                <span role="alert" className="st-small">
                  Copying isn’t allowed here. Select the text instead.
                </span>
              )}
            </div>
          )}
          {after}
        </Stick>
      </div>
      {below && <div className="mt-14 max-w-3xl border-t border-line pt-9">{below}</div>}
      {summary && away && (
        <div
          data-result-bar=""
          className="no-print fixed inset-x-0 max-[17em]:hidden bottom-[calc(var(--st-tabbar)+env(safe-area-inset-bottom))] z-20 border-t border-line bg-surface lg:hidden [@media(max-height:30rem)]:hidden"
        >
          <button
            type="button"
            onClick={showResult}
            className="st-wrap flex min-h-12 items-center justify-between gap-4 text-left outline-offset-[-3px]!"
          >
            <span className="min-w-0 font-semibold">{summary}</span>
            <span className="shrink-0 font-semibold text-sea underline underline-offset-4">See result</span>
          </button>
        </div>
      )}
    </div>
  );
}
/** The states every tool shares. While a number is unfinished, the last answer stays in view, dimmed and marked as not current. */
export function ResultState<T>({
  result,
  empty,
  children,
}: {
  result: CalculatorResult<T>;
  empty: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const [last, setLast] = useState(result.data);
  if (result.data && JSON.stringify(result.data) !== JSON.stringify(last)) setLast(result.data);
  // Starting over forgets the old answer too.
  if (result.state === "empty" && last) setLast(undefined);
  const problem = result.state === "invalid" ? result.message : undefined;
  useEffect(() => {
    if (!problem) return;
    // Said once, after a pause in typing.
    const t = setTimeout(() => announce(`Check one number. ${problem}`), 900);
    return () => clearTimeout(t);
  }, [problem]);
  if (result.state === "empty")
    return (
      <div className="rounded-surface border border-dashed border-line-strong px-6 py-8 md:py-12">
        <h2 data-answer="" className="st-heading">
          Your result will show here
        </h2>
        <p className="mt-1 max-w-[40ch] text-ink-2">{empty}</p>
      </div>
    );
  return (
    <>
      {result.state === "invalid" && (
        <div data-answer="">
          <Notice tone="caution" title="Check one number" className="mb-3">
            {result.message}
          </Notice>
        </div>
      )}
      {result.data
        ? children(result.data)
        : last && (
            <div inert className="no-print grayscale">
              <p className="mb-2 font-semibold">Before your last change · outdated</p>
              {children(last)}
            </div>
          )}
    </>
  );
}
/** Example numbers are always labelled, and never appear unless someone asks for them. */
export function ExampleBar({ on, onExample, onClear, used }: { on: boolean; onExample: () => void; onClear: () => void; used: boolean }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-1">
      {on && <p className="rounded-full bg-sunk px-3 py-1 text-sm font-semibold">Example numbers, not real prices</p>}
      {used && !on && <Button kind="text" size="sm" onClick={onExample}>Try an example</Button>}
      {/* One button that changes its job, so keyboard focus is never lost. */}
      <Button
        kind="text"
        size="sm"
        onClick={() => {
          if (!used) return onExample();
          onClear();
          announce("Cleared.");
        }}
      >
        {used ? "Start over" : "Try an example"}
      </Button>
    </div>
  );
}
