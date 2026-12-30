"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { singleStop } from "@/lib/tools/budget";
import { cn } from "@/lib/utils";
import type { BudgetToolView, CalculatorResult, Range, ToolFields } from "../contracts";
import { toolNames, unitNames } from "../adapters/tools";
import { money, moneyRange, moneyWords } from "../format";
import { FitLine } from "../decision/fit-line";
import { verdictStyle } from "../decision/verdict";
import { Button } from "../ui/button";
import { Segmented } from "../ui/choice";
import { Disclosure, Notice } from "../ui/feedback";
import { SelectField, TextField } from "../ui/field";
import { MoneyRange } from "../ui/money-range";
import { Point } from "../ui/route";
import { Amount, Count, Money, type Editor } from "./fields";

/* The main six are always shown, because ST-2B calls the answer incomplete until each has a price or a zero. */
const core = ["flights", "accommodation", "food", "transport", "intercity", "activities"],
  other = ["airport_transfer", "taxes", "visa_permits", "insurance", "guide", "emergency_buffer", "other"],
  own = ["adult", "child", "infant"];
const hints: Record<string, string> = {
  emergency_buffer: "Money you plan to keep aside. It counts toward the total.",
  adult: "Such as a separate ticket. Leave it out of the prices above.",
  child: "Such as a child fare or childcare.",
  infant: "Such as a lap fare, car seat or crib.",
};

export function BudgetForm({ family, ...e }: Editor & { family: boolean }) {
  const { f, edit } = e,
    set = (keys: string[]) => keys.filter(k => f[k]).length,
    count = (n: number) => (n ? `${n} added` : "");
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-[1fr_7rem] gap-3 sm:gap-4">
        <Amount {...e} name="budget" label="Your budget" hint="For everyone. Leave it blank if you only want the total." />
        <Money {...e} />
      </div>
      <section aria-label="Who and how long">
        <div className="divide-y divide-line border-y border-line sm:grid sm:grid-cols-2 sm:gap-x-10 lg:max-xl:block">
          <Count {...e} name="adults" label={family ? "Adults" : "Travelers"} min={1} />
          {family && (
            <>
              <Count {...e} name="children" label="Children" note="Don’t count infants here" max={19} />
              <Count {...e} name="infants" label="Infants" note="Counted in prices per person" max={19} />
            </>
          )}
          <Count
            {...e}
            name="rooms"
            label="Rooms"
            min={1}
            unset="Not set"
            error={
              !f.rooms && Object.keys(f).some(k => k.endsWith("Unit") && f[k].startsWith("room") && f[k.slice(0, -4)])
                ? "Needed for your price per room"
                : undefined
            }
          />
          <Count {...e} name="days" label="Days away" min={1} max={60} />
          <Count {...e} name="nights" label="Hotel nights" max={Math.max(0, Number(f.days || 1) - 1)} />
        </div>
        <Disclosure summary={family ? "Where from, when and ages (optional)" : "Where from and when (optional)"}>
          <div className="grid gap-4 pb-3 sm:grid-cols-2">
            <TextField
              label="Leaving from"
              placeholder="City"
              autoComplete="off"
              value={f.origin ?? ""}
              onChange={x => edit({ origin: x.target.value })}
            />
            <TextField label="Leaving on" type="date" value={f.date ?? ""} onChange={x => edit({ date: x.target.value })} />
            {family && (
              <TextField
                label="Children’s ages"
                placeholder="4, 7"
                autoComplete="off"
                hint="Separate them with commas"
                value={f.ages ?? ""}
                onChange={x => edit({ ages: x.target.value })}
              />
            )}
          </div>
        </Disclosure>
      </section>
      <section id="costs" aria-labelledby="costs-title">
        <h2 id="costs-title" className="st-title">
          Prices you know
        </h2>
        <p className="mt-1 max-w-[52ch] text-ink-2">
          Enter full prices, including deposits. Leave a price blank if you don’t know it, and enter 0 if it doesn’t apply.
        </p>
        <SelectField className="mt-4" name="routeScope" label="Travel between destinations" value={f.routeScope ?? ""} onChange={x => edit({ routeScope: x.target.value })}>
          <option value="">Not sure yet</option>
          <option value="single">One stop, no intercity travel</option>
          <option value="multiple">Multiple stops or a transfer</option>
        </SelectField>
        {singleStop(f) && <p className="st-small mt-2">Travel between stops doesn’t apply. Any earlier price stays visible until you clear it.</p>}
        {f.routeScope === "single" && !singleStop(f) && <p className="st-small mt-2">Nights without lodging count as overnight travel. Include the fare, or enter 0 if free.</p>}
        <div className="mt-4 divide-y divide-line border-t border-line">
          {core.filter(k => k !== "intercity" || !singleStop(f) || f.intercity || f.intercityPaid || f.intercityHigh).map(k => (
            <CostRow key={k} {...e} name={k} main family={family} />
          ))}
        </div>
        {family && (
          <Disclosure summary={<Summary note={count(set(own))}>Adult, child and infant extras</Summary>}>
            <div className="divide-y divide-line">
              {own.map(k => (
                <CostRow key={k} {...e} name={k} />
              ))}
            </div>
          </Disclosure>
        )}
        <Disclosure summary={<Summary note={count(set(other))}>Taxes, visas, insurance and emergency buffer</Summary>}>
          <div className="divide-y divide-line">
            {other.map(k => (
              <CostRow key={k} {...e} name={k} family={family} />
            ))}
          </div>
        </Disclosure>
      </section>
      <Button type="submit" full>
        Show my total
      </Button>
    </div>
  );
}
const Summary = ({ children, note }: { children: ReactNode; note: string }) => (
  <>
    {children}
    {note && <span className="ml-2 font-normal text-ink-2">{note}</span>}
  </>
);
/** One cost. The point shows what it is: a gray ring is empty, dashed is an estimate, solid is confirmed. */
function CostRow({ name, main, family, ...e }: Editor & { name: string; main?: boolean; family?: boolean }) {
  const { f, edit } = e,
    title = toolNames[name],
    filled = !!f[name],
    confirmed = f[name + "Source"] === "confirmed",
    fixed = own.includes(name),
    extra = !!(f[name + "High"] || f[name + "Paid"]),
    [open, setOpen] = useState(false),
    more = open || extra;
  return (
    <div role="group" aria-label={`${title}, cost`} className="py-4">
      <div className="mb-1.5 flex items-center gap-2.5">
        {(filled || main) && <Point state={!filled ? "empty" : confirmed ? "settled" : "estimate"} />}
        <span aria-hidden className="font-semibold">
          {title}
        </span>
        <span className="st-small ml-auto text-ink-2">
          {!filled ? (main ? "No price yet" : "") : Number(f[name]) === 0 ? "No cost" : confirmed ? "Confirmed" : "Your estimate"}
        </span>
      </div>
      <div className="grid gap-2 min-[23rem]:grid-cols-[1fr_1.15fr] min-[23rem]:gap-3">
        <Amount {...e} id={`price-${name}`} name={name} label={title} hideLabel />
        {fixed ? (
          <p className="self-center text-ink-2">{unitNames[name]}</p>
        ) : (
          <SelectField
            label={`${title} price is`}
            hideLabel
            value={f[name + "Unit"] || "trip"}
            onChange={x => edit({ [name + "Unit"]: x.target.value })}
          >
            {Object.entries(unitNames)
              .filter(([u]) => family || !own.includes(u) || u === f[name + "Unit"])
              .map(([u, t]) => (
                <option key={u} value={u}>
                  {t}
                </option>
              ))}
          </SelectField>
        )}
      </div>
      {hints[name] && !filled && <p className="st-small mt-1.5 text-ink-2">{hints[name]}</p>}
      {(filled || extra) && (
        <div className="st-reveal mt-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Segmented
              className="w-full max-w-[15rem]"
              hideLabel
              label={`${title}, how sure`}
              value={confirmed ? "confirmed" : "estimate"}
              onValue={v => edit({ [name + "Source"]: v })}
              options={[
                { value: "estimate", label: "Estimate" },
                { value: "confirmed", label: "Confirmed" },
              ]}
            />
            {!extra && (
              <button
                type="button"
                aria-expanded={open}
                aria-label={`${title}: ${confirmed ? "paid some?" : "range or paid"}`}
                onClick={() => setOpen(!open)}
                className="inline-flex min-h-11 items-center gap-1 font-medium text-sea underline underline-offset-4"
              >
                {confirmed ? "Paid some?" : "Range or paid"}
                <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />
              </button>
            )}
          </div>
          {more && (
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {!confirmed && (
                <Amount
                  {...e}
                  name={name + "High"}
                  label="Could go up to"
                  error={f[name + "High"] && +f[name + "High"] < +f[name] ? "This is lower than the first price." : undefined}
                  hint={`Same unit, ${unitNames[f[name + "Unit"] || (fixed ? name : "trip")]}`}
                />
              )}
              <Amount
                {...e}
                name={name + "Paid"}
                label="Already paid"
                hint="In total, for this cost"
                error={
                  ["trip", "group"].includes(f[name + "Unit"] || (fixed ? name : "trip")) && +f[name + "Paid"] > +f[name]
                    ? "This is more than the full price."
                    : undefined
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const words = {
  fits: "What you entered fits",
  tight: "Could go over budget",
  over: "Over budget",
  incomplete: "Not the full cost yet",
};
/** The answer: a subtotal of what was typed, never a trip estimate. */
export function BudgetResult({ view: v, onMissing }: { view: BudgetToolView; onMissing: (key: string) => void }) {
  const d = v.difference,
    // Even the low end of what was typed is past the budget, whatever is still missing.
    passed = v.kind === "over" && v.partial,
    look = verdictStyle[passed ? "over" : v.kind],
    m = (n: number) => money(n, v.currency),
    r = (x: Range) => <MoneyRange value={x} currency={v.currency} />;
  const title = !v.budget && !v.partial ? "Your total" : passed ? "Already over budget" : words[v.kind];
  const gap = !v.budget
    ? ""
    : d.high <= 0
      ? `${moneyWords({ low: -d.high, high: -d.low }, v.currency)} left${v.partial ? ", before the missing costs" : ""}.`
      : d.low > 0
        ? `${moneyWords(d, v.currency)} over${v.partial ? ", before the missing costs" : ""}.`
        : `Between ${m(-d.low)} left and ${m(d.high)} over${v.partial ? ", before the missing costs" : ""}.`;
  return (
    <section aria-label="Your result" className="rounded-surface border border-line bg-surface p-5 shadow-lift md:p-7">
      <h2 data-answer="" className="flex items-center gap-3">
        <span aria-hidden data-fill className={cn("grid size-8 shrink-0 place-items-center rounded-full text-white", look.solid)}>
          <look.icon strokeWidth={2.5} className="size-5" />
        </span>
        <span className="st-title">{title}</span>
      </h2>
      <p className="mt-4 text-ink-2">{v.partial ? "Priced so far" : "Everything you entered"}</p>
      <p className="st-verdict text-[clamp(1.875rem,1.5rem+1.6vw,2.75rem)]!">{r(v.entered)}</p>
      {gap && <p className="mt-1 font-medium">{gap}</p>}
      {v.budget > 0 ? (
        <FitLine
          total={v.entered}
          paid={v.paid}
          budget={v.budget}
          currency={v.currency}
          kind={v.kind}
          incomplete={v.partial}
          className="mt-3"
        />
      ) : (
        <p className="mt-1 text-ink-2">Add a budget to compare.</p>
      )}
      {v.partial && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="flex items-center gap-2.5 font-semibold">
            <Point state="missing" />
            {v.missing.length === 1 ? "One main cost is missing" : `${v.missing.length} main costs are missing`}
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {v.missing.map(x => (
              <li key={x.key}>
                <Button size="sm" kind="secondary" onClick={() => onMissing(x.key)}>
                  <span className="sr-only">Add </span>
                  {x.label}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <dl className="mt-5 divide-y divide-line border-y border-line">
        {(
          [
            ["Confirmed", v.confirmed > 0 || v.lines.some(l => l.confirmed) ? m(v.confirmed) : null, "settled"],
            ["Your estimates", v.estimated && r(v.estimated), "estimate"],
            ["Already paid", v.paid > 0 ? m(v.paid) : null, null],
            ["Still to pay", v.paid > 0 ? r(v.remaining) : null, null],
            [
              "Biggest cost",
              v.largest && v.lines.length > 1 ? `${v.largest.label}, ${moneyRange(v.largest.amount, v.currency)}` : null,
              null,
            ],
            [v.partial ? "Each person, so far" : "Each person", v.travelers > 1 ? r(v.perTraveler) : null, null],
            [v.partial ? "Each day, so far" : "Each day", v.days > 1 ? r(v.perDay) : null, null],
          ] as const
        ).map(
          ([k, value, state]) =>
            value && (
              <div key={k} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="flex items-center gap-2.5">
                  {state && <Point state={state} className="translate-y-px" />}
                  {k}
                </dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ),
        )}
      </dl>
      {v.groups.length > 1 && (
        <Disclosure summary="Adults, children and shared costs">
          <dl className="space-y-2 pb-2">
            {v.groups.map(g => (
              <div key={g.label} className="flex justify-between gap-4">
                <dt>{g.label}</dt>
                <dd className="font-semibold">{r(g.amount)}</dd>
              </div>
            ))}
          </dl>
        </Disclosure>
      )}
      <Disclosure summary="How each cost was counted">
        <ul className="space-y-3 pb-2">
          {v.lines.map(l => (
            <li key={l.key} className="flex flex-wrap items-start gap-x-2.5">
              <Point state={l.confirmed ? "settled" : "estimate"} className="mt-1.5" />
              <span className="min-w-0 flex-1 basis-32">
                <span className="font-medium">{l.label}</span>
                <span className="st-small block text-ink-2">
                  {l.covers}
                  {l.paid > 0 && `, ${m(l.paid)} paid`}
                </span>
              </span>
              <span className="font-semibold">{l.amount.high === 0 ? "No cost" : r(l.amount)}</span>
            </li>
          ))}
        </ul>
      </Disclosure>
      <p className="st-small mt-4 text-ink-2">This adds up only what you typed. We don’t fill in prices for you.</p>
    </section>
  );
}

export type Change = "accommodation" | "shorter" | "rooms" | "flights" | "activities";
/** One change at a time, worked out by ST-2B’s own comparison. Offered once every main cost has a price. */
export function CompareChange({
  nights,
  currency,
  onCompare,
  onCompared,
}: {
  onCompared: () => void;
  nights: number;
  currency: BudgetToolView["currency"];
  onCompare: (change: Change, value: string) => CalculatorResult<{ total: Range; low: number; high: number }>;
}) {
  const [f, set] = useState<ToolFields>({ currency, change: "accommodation", value: "" }),
    change = f.change as Change,
    ready = change === "shorter" ? nights > 0 : !!f.value,
    r = ready ? onCompare(change, f.value) : undefined,
    d = r?.data,
    e = { f: { ...f, currency }, edit: (p: ToolFields) => set({ ...f, ...p }) };
  return (
    <Disclosure summary="See what one change does">
      <div className="space-y-4 pb-3" onBlur={() => { if (d) onCompared(); }}>
        <SelectField label="What would you change?" value={change} onChange={x => set({ ...f, change: x.target.value, value: "" })}>
          <option value="accommodation">Hotel price</option>
          <option value="shorter">One fewer hotel night</option>
          <option value="rooms">Number of rooms</option>
          <option value="flights">Flight price</option>
          <option value="activities">Activity price</option>
        </SelectField>
        {change === "rooms" ? (
          <Count {...e} name="value" label="New number of rooms" min={1} unset="Not set" />
        ) : (
          change !== "shorter" && <Amount {...e} name="value" label="New price" hint="In the same unit as the price you entered" />
        )}
        {change === "shorter" && nights < 1 && <p className="text-ink-2">There are no hotel nights to remove.</p>}
        {r?.state === "invalid" && <Notice tone="caution">{r.message}</Notice>}
        {d && (
          <p role="status" className="rounded-control bg-sunk px-4 py-3">
            <strong className="font-semibold">
              {d.low === 0 && d.high === 0
                ? "No change"
                : d.high < 0
                  ? `Costs ${moneyWords({ low: -d.high, high: -d.low }, currency)} more`
                  : d.low > 0
                    ? `Saves ${moneyWords(d, currency)}`
                    : d.low === 0
                      ? `Saves up to ${money(d.high, currency)}`
                      : `Could save ${money(d.high, currency)}, or cost ${money(-d.low, currency)} more`}
              .
            </strong>{" "}
            New total: {moneyWords(d.total, currency)}.
          </p>
        )}
        <p className="st-small text-ink-2">Everything else stays as you entered it. Costs you’ve started paying can’t be swapped here.</p>
      </div>
    </Disclosure>
  );
}
/** The one way into the planner. It says what goes along and what stays, before anything is sent. */
export function PlannerStep({
  sample,
  confirmed,
  estimates,
  error,
  onContinue,
  typical,
  onTypical,
  destination,
  countries,
  onDestination,
}: {
  sample?: boolean;
  confirmed: number;
  estimates: string[];
  /** What has to be put right first, and a way to get to it. */
  error?: { text: string; label?: string; onGo?: () => void };
  onContinue: () => void;
  typical: boolean;
  onTypical: (v: boolean) => void;
  destination: string;
  countries: string[];
  onDestination: (v: string) => void;
}) {
  return (
    <section aria-labelledby="whole" className="no-print rounded-surface bg-sunk p-5 md:p-6">
      <h2 id="whole" className="st-heading">
        Want an answer for the whole trip?
      </h2>
      <p className="mt-1 text-ink-2">
        {confirmed > 0 && "Confirmed prices carry over. "}
        {estimates.length > 0 && "Your estimates carry over as estimates, including any ranges and payments. "}
        Missing prices stay blank unless you choose typical prices below.
        {sample && " Example prices stay marked as examples."}
      </p>
      <TextField
        className="mt-4"
        name="destination" label="Going to"
        placeholder="Country"
        autoComplete="off"
        list="tool-countries"
        value={destination}
        onChange={x => onDestination(x.target.value)}
      />
      <datalist id="tool-countries">
        {countries.map(c => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 py-1.5">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0 accent-sea"
          checked={typical}
          onChange={x => onTypical(x.target.checked)}
        />
        <span>
          Use typical prices for what’s missing
          <span className="st-small block text-ink-2">Use SnapTrip’s undated USD planning profiles for lodging, food, getting around and activities. Never flights.</span>
        </span>
      </label>
      {error && (
        <Notice
          live
          tone="caution"
          className="mt-3"
          action={
            error.onGo && (
              <Button size="sm" kind="secondary" onClick={error.onGo}>
                {error.label}
              </Button>
            )
          }
        >
          {error.text}
        </Notice>
      )}
      <Button className="mt-3 max-sm:w-full" onClick={onContinue}>
        Continue in Check my trip
      </Button>
    </section>
  );
}
