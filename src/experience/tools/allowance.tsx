"use client";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { CalculatorResult, DailyToolView, SavingsToolView, ToolFields } from "../contracts";
import { day, money, plural } from "../format";
import { Button } from "../ui/button";
import { Segmented } from "../ui/choice";
import { Disclosure, Notice } from "../ui/feedback";
import { TextField } from "../ui/field";
import { Point } from "../ui/route";
import { Amount, Count, Money, type Editor } from "./fields";

function Panel({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <section aria-label="Your result" className="rounded-surface border border-line bg-surface p-5 shadow-lift md:p-7">
      <h2 data-answer="">
        <span className="block text-ink-2">{label}</span>
        <span className="st-verdict text-[clamp(2.25rem,1.7rem+2.4vw,3.5rem)]!">{value}</span>
      </h2>
      {children}
    </section>
  );
}

export function DailyForm(e: Editor) {
  return (
    <div className="space-y-7">
      <div className="grid grid-cols-[1fr_7rem] gap-3 sm:gap-4">
        <Amount {...e} name="budget" label="Total budget" hint="Your original amount, for everyone" />
        <Money {...e} />
      </div>
      <div className="divide-y divide-line border-y border-line">
        <Count {...e} name="days" label="Trip days" min={1} max={3650} />
        <Count {...e} name="left" label="Days left" note="Count today if you still need to spend" max={Number(e.f.days || 1)} />
        <Count {...e} name="party" label="Travelers" min={1} max={100} />
      </div>
      <section aria-labelledby="gone">
        <h2 id="gone" className="st-heading">
          What’s already spoken for
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Amount {...e} name="spent" label="Already spent" hint="Include anything you prepaid" />
          <Amount {...e} name="unpaid" label="Bookings still to pay" hint="Booked, but not paid yet" />
          <Amount {...e} name="reserve" label="Keep in reserve" hint="Emergency money you don’t want to touch" />
        </div>
      </section>
      <Button type="submit" full>
        Show my daily amount
      </Button>
    </div>
  );
}
const partStyle = {
  spent: { bar: "bg-ink", key: "bg-ink" },
  owed: { bar: "st-dash text-ink [--dash:6px]", key: "st-dash text-ink [--dash:6px]" },
  reserve: { bar: "bg-line-strong", key: "bg-line-strong" },
  left: { bar: "bg-sea", key: "bg-sea" },
};
export function DailyResult({ view: v }: { view: DailyToolView }) {
  const m = (n: number) => money(n, v.currency);
  const over = v.balance < 0,
    all = v.parts.reduce((n, p) => n + p.amount, 0) || 1;
  return (
    <Panel
      label={
        over
          ? "You’ve committed more than your budget"
          : v.perDay == null
            ? "No days left"
            : v.travelers > 1
              ? `Each day, for ${v.travelers} people`
              : "Each day"
      }
      value={over ? `${m(-v.balance)} over` : v.perDay == null ? m(v.balance) : m(v.perDay)}
    >
      {!over && v.perDay != null && v.travelers > 1 && <p className="st-lead mt-1">{m(v.perPerson ?? 0)} per person</p>}
      {!over && (
        <p className="mt-1 text-ink-2">{v.perDay == null ? "left to spend" : `${m(v.balance)} left for ${plural(v.daysLeft, "day")}`}</p>
      )}
      <div aria-hidden className="mt-5 flex h-2 items-center gap-0.5">
        {v.parts.map(
          p =>
            p.amount > 0 && (
              <span
                key={p.kind}
                data-fill
                className={cn("h-1.5 min-w-1", partStyle[p.kind].bar)}
                style={{ width: `${(p.amount / all) * 100}%` }}
              />
            ),
        )}
      </div>
      <dl className="mt-3 divide-y divide-line border-y border-line">
        {v.parts.map(p => (
          <div key={p.kind} className="flex items-center justify-between gap-4 py-2.5">
            <dt className="flex items-center gap-2.5">
              <span aria-hidden data-fill className={cn("h-1.5 w-5 shrink-0", partStyle[p.kind].key)} />
              {p.label}
            </dt>
            <dd className="font-semibold">{m(p.amount)}</dd>
          </div>
        ))}
        {!over && v.oneMoreDay != null && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt>If you stay one more day</dt>
            <dd className="font-semibold">{m(v.oneMoreDay)} a day</dd>
          </div>
        )}
      </dl>
      {over && <p className="mt-3 text-ink-2">Lower your reserve or a booking, or raise the budget, to see a daily amount.</p>}
    </Panel>
  );
}

export function SavingsForm({ today, ...e }: Editor & { today: string }) {
  const { f, edit } = e;
  return (
    <div className="space-y-7">
      <div className="grid grid-cols-[1fr_7rem] gap-3 sm:gap-4">
        <Amount {...e} name="target" label="Savings goal" hint="What the whole trip will cost" />
        <Money {...e} />
      </div>
      <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
        <TextField
          name="deadline" label="Need it by"
          type="date"
          value={f.deadline ?? ""}
          error={today && f.deadline && f.deadline <= today ? "Choose a later date" : undefined}
          onChange={x => edit({ deadline: x.target.value })}
        />
        <Segmented
          label="Save every"
          value={f.frequency === "monthly" ? "monthly" : "weekly"}
          onValue={frequency => edit({ frequency })}
          options={[
            { value: "weekly", label: "Week" },
            { value: "monthly", label: "Month" },
          ]}
        />
      </div>
      <section aria-labelledby="have">
        <h2 id="have" className="st-heading">
          What you have so far
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Amount {...e} name="saved" label="Saved so far" hint="Money you’re holding now" />
          <Amount {...e} name="paid" label="Already paid" hint="Trip costs you’ve paid. Don’t count them as savings too" />
          <Amount {...e} name="extra" label="Extra money you expect" hint="Such as a bonus or a gift, before the trip" />
        </div>
      </section>
      <Button type="submit" full>
        Show my plan
      </Button>
    </div>
  );
}
export function SavingsResult({ view: v, children }: { view: SavingsToolView; children?: ReactNode }) {
  const m = (n: number) => money(n, v.currency),
    by = day(v.deadline, { month: "long", day: "numeric", year: "numeric" }),
    main = v[v.frequency],
    other = v.frequency === "weekly" ? v.monthly : v.weekly;
  const done = v.gap === 0,
    // Covered only if the extra money really comes.
    hoped = done && v.paid + v.saved < v.target,
    late = !done && (v.daysLeft <= 0 || main.amount == null);
  const bar: [string, number, string][] = [
    ["Already paid", v.paid, "bg-ink"],
    ["Saved", v.saved, "bg-sea"],
    ["Extra money, expected", v.extra, "st-dash text-sea [--dash:6px]"],
  ];
  return (
    <Panel
      label={
        hoped
          ? `Covered if your ${m(v.extra)} arrives`
          : done
            ? "Your goal is covered"
            : late
              ? "Still to save"
              : v.frequency === "weekly"
                ? "Save each week"
                : "Save each month"
      }
      value={done ? m(v.saved + v.paid + (hoped ? v.extra : 0)) : late ? m(v.gap) : m(main.amount!)}
    >
      <p className="mt-1 text-ink-2">
        {done
          ? hoped
            ? `You have ${m(v.saved + v.paid)} so far. Without the extra money, you’d still need ${m(v.target - v.saved - v.paid)}.`
            : "You’ve paid or saved enough for this trip."
          : late
            ? v.daysLeft <= 0
              ? "That date has passed. Choose a later one to see a plan."
              : `There’s no full ${v.frequency === "weekly" ? "week" : "month"} left. Try ${v.frequency === "weekly" ? "a later date" : "saving weekly"}.`
            : `${plural(main.deposits, `${v.frequency} amount`)}, starting today, until ${by}`}
      </p>
      <div aria-hidden className="relative mt-6 h-3">
        <span className="absolute inset-x-0 top-1.5 h-px bg-ink/15" />
        <span className="absolute inset-0 flex items-center">
          {bar.map(
            ([k, n, style]) =>
              n > 0 && (
                <span
                  key={k}
                  data-fill
                  className={cn("h-1.5", style)}
                  style={{ width: `${(n / Math.max(v.target, v.paid + v.saved + v.extra, 1)) * 100}%` }}
                />
              ),
          )}
        </span>
        <span data-fill className="absolute right-0 top-0 size-3 rounded-full bg-coral ring-2 ring-white" />
      </div>
      <dl className="mt-3 divide-y divide-line border-y border-line">
        {bar.map(
          ([k, n, style]) =>
            n > 0 && (
              <div key={k} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="flex items-center gap-2.5">
                  <span aria-hidden data-fill className={cn("h-1.5 w-5 shrink-0", style)} />
                  {k}
                </dt>
                <dd className="font-semibold">{m(n)}</dd>
              </div>
            ),
        )}
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="flex items-center gap-2.5">
            <Point state="end" />
            Goal
          </dt>
          <dd className="font-semibold">
            {m(v.target)} <span className="font-normal text-ink-2">({v.progress}% there)</span>
          </dd>
        </div>
        {!done && !late && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt>Left to save</dt>
            <dd className="font-semibold">{m(v.gap)}</dd>
          </div>
        )}
        {v.paid > 0 && v.stillToPay > 0 && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt>Still to pay for the trip</dt>
            <dd className="font-semibold">{m(v.stillToPay)}</dd>
          </div>
        )}
        {!done && !late && other.amount != null && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt>Or save each {v.frequency === "weekly" ? "month" : "week"}</dt>
            <dd className="font-semibold">
              {m(other.amount)} <span className="font-normal text-ink-2">× {other.deposits}</span>
            </dd>
          </div>
        )}
      </dl>
      {children}
      {!done && !late && <p className="st-small mt-3 text-ink-2">Rounded up, so the last one may be smaller. No interest is assumed.</p>}
    </Panel>
  );
}
/** ST-2B’s "compare a target or date", kept with the draft in `altTarget` and `altDate`. */
export function CompareSavings({ result, ...e }: Editor & { result?: CalculatorResult<SavingsToolView> }) {
  const v = result?.data,
    set = (p: ToolFields) => e.edit(p);
  return (
    <Disclosure summary="Try another goal or date">
      <div className="grid gap-4 pb-3 sm:grid-cols-2">
        <Amount {...e} name="altTarget" label="New goal" />
        <TextField label="New date" type="date" value={e.f.altDate ?? ""} onChange={x => set({ altDate: x.target.value })} />
      </div>
      {result?.state === "invalid" && <Notice tone="caution">Check the new goal and date.</Notice>}
      {v && (
        <p role="status" className="mb-3 rounded-control bg-sunk px-4 py-3">
          {v.gap === 0 ? (
            "That’s already covered."
          ) : (
            <>
              <strong className="font-semibold">{money(v.gap, v.currency)} left to save.</strong>{" "}
              {v.weekly.amount != null && `${money(v.weekly.amount, v.currency)} a week`}
              {v.monthly.amount != null && `, or ${money(v.monthly.amount, v.currency)} a month`}.
            </>
          )}
        </p>
      )}
    </Disclosure>
  );
}
