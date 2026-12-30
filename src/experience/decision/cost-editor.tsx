"use client";
import { useRef, useState } from "react";
import type { Category, CurrencyCode, DecisionView, DraftCost, Unit } from "../contracts";
import { costNames } from "../adapters/decision-view";
import { priceHelp, validPrice } from "../adapters/trip-input";
import { list, plural, toMajor } from "../format";
import { attempt } from "../ui/attempt";
import { Button } from "../ui/button";
import { Check, Segmented } from "../ui/choice";
import { Dialog, DialogCancel } from "../ui/dialog";
import { focusInvalid } from "../ui/focus";
import { Notice } from "../ui/feedback";
import { CurrencyField, MoneyField, SelectField } from "../ui/field";
import { afterSheets } from "../ui/sheet-history";

export type CostEdit = {mode:"exclude";category:Category} | { mode: "price"; cost: DraftCost } | { mode: "unknown"; category: Category } | { mode: "none"; category: Category };
type Basis = Extract<Unit, "trip" | "traveler" | "room-night" | "night" | "traveler-day" | "day">;
const bases: Partial<Record<Category, Basis[]>> = {
  flights: ["trip", "traveler"],
  accommodation: ["trip", "room-night", "night"],
  food: ["trip", "traveler-day", "day"],
  activities: ["trip", "traveler", "traveler-day"],
  transport: ["trip", "traveler", "day"],
};

/** Edits one cost. `onSave` resolves to an error message, or null when saved. Values stay in place on failure. */
export function CostEditor({
  category,
  decision: d,
  current,
  onSave,
  onClose,
  onSaved,
  canExclude, recovery,
  perUnit,
}: {
  canExclude?:boolean; recovery?:React.ReactNode;
  category: Category;
  decision: DecisionView;
  current?: DraftCost;
  onSave: (edit: CostEdit) => Promise<string | null>;
  onClose: () => void;
  /** Runs after a save, once the sheet has gone. Go to another page here, never inside `onSave`. */
  onSaved?: () => void;
  /** Off until the save endpoint stores a unit. Today it stores whole-trip totals only. */
  perUnit?: boolean;
}) {
  const saving = useRef(false);
  const lines = d.lines.filter(l => l.category === category),
    line = lines[0],
    name = costNames[category],
    // The engine keeps one entered price per category. It replaces the estimate for every stop.
    stops = [...new Set(d.stops.map(s => s.name))],
    everywhere = stops.length > 1 && category !== "flights" && category !== "intercity" ? list(stops) : "";
  // Today only whole-trip totals can be saved, so a price per person or per night is shown as the total it adds up to.
  const own = line?.own,
    start =
      current && !perUnit && current.unit !== "trip" && own
        ? { ...current, unit: "trip" as const, price: toMajor(own.amount, own.currency), paid: toMajor(own.paid, own.currency) }
        : current;
  const [typedPrice,markPrice]=useState(false);
  const [mode, setMode] = useState<CostEdit["mode"]>("price");
  const [price, setPrice] = useState<number | null>(start?.price ?? null),
    [currency, setCurrency] = useState<CurrencyCode>(start?.currency ?? d.currency);
  const [unit, setUnit] = useState<Basis>((start?.unit as Basis) ?? "trip"),
    retainedPaid = start?.example && !start.paymentEntered ? 0 : start?.paid ?? 0,
    paidInFull = start?.estimateHigh == null && !!retainedPaid && start?.unit === "trip" && start.paid === start.price,
    // Unticking “paid in full” starts from nothing paid, not from the old full amount.
    [part, setPart] = useState<number | null>(paidInFull ? null : retainedPaid || null),
    [all, setAll] = useState(paidInFull);
  const [error, setError] = useState<string>(),
    [paidError, setPaidError] = useState<string>(),
    [failed, setFailed] = useState<string>(),
    [busy, setBusy] = useState(false),
    [showPart, setShowPart] = useState(!!retainedPaid && !all);
  // While “paid in full” is ticked, the amount paid follows the price.
  const full = all && unit === "trip",
    paid = full ? price : part;
  const dirty =
    mode !== "price" ||
    price !== (start?.price ?? null) ||
    (paid ?? 0) !== retainedPaid ||
    unit !== (start?.unit ?? "trip") ||
    currency !== (start?.currency ?? d.currency);
  const people = plural(d.party.travelers, "person", "people");
  const basisText: Record<Basis, string> = {
    trip: d.party.travelers > 1 ? `The whole group, whole trip` : "The whole trip",
    traveler: "Each person",
    "room-night": "One room, one night",
    night: "All rooms, one night",
    "traveler-day": "Each person, each day",
    day: "Everyone, each day",
  };
  const counted: Record<Basis, string> = {
    trip: `This covers all ${people}. Don’t multiply it.`,
    traveler: `We’ll count this for ${people}.`,
    "room-night": `We’ll count ${plural(d.party.rooms, "room")} for ${plural(d.nights, "night")}.`,
    night: `We’ll count ${plural(d.nights, "night")}.`,
    "traveler-day": `We’ll count ${people} for ${plural(d.days, "day")}.`,
    day: `We’ll count ${plural(d.days, "day")}.`,
  };

  const reject = (set: (message: string) => void, message: string) => {
    set(message);
    focusInvalid();
  };
  async function save() {
    if (saving.current) return;
    setPaidError(undefined);
    if(start?.estimateHigh!=null && mode==="price" && !typedPrice)return setError("Enter a confirmed total to replace this estimate.");
    if(start?.example && mode==="price" && !typedPrice)return setError("Enter your own price to replace this example.");
    if (mode === "price") {
      if (price == null) return reject(setError, "Enter a price, or choose “Not yet”.");
      if (!validPrice(price, currency)) return reject(setError, priceHelp(currency));
      if (paid != null && !validPrice(paid, currency)) return reject(setPaidError, priceHelp(currency));
      if (paid != null && unit === "trip" && paid > price) return reject(setPaidError, "The amount paid can’t be more than the price.");
    }
    setError(undefined);
    setFailed(undefined);
    saving.current = true;
    setBusy(true);
    const problem = await attempt(() =>
      onSave(mode === "price" ? { mode, cost: { category, price: price!, unit, paid: paid ?? 0, currency } } : { mode, category }),
    );
    saving.current = false;
    setBusy(false);
    if (problem) setFailed(problem);
    else {
      onClose();
      if (onSaved) afterSheets(onSaved);
    }
  }
  return (
    <Dialog
      title={`${start || line?.status === "estimated" ? `${name} cost` : `Add a price for ${name.toLowerCase()}`}${everywhere ? ", all stops" : ""}`}
      dirty={dirty && !busy}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <Button onClick={save} busy={busy ? "Saving" : undefined}>
            {failed ? "Try again" : "Save"}
          </Button>
          <DialogCancel disabled={busy} />
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={e => {
          e.preventDefault();
          void save();
        }}
      >
        {failed && (
          <Notice tone="error" live title="That didn’t save">
            {failed} Your changes are still here. {recovery}
          </Notice>
        )}
        {start?.estimateHigh!=null && <p>Calculator estimate. Enter a confirmed price to replace the whole estimate.</p>}
        {start?.example && <p>Fictional example. Enter your own price and any payment to replace it.</p>}
        <Segmented
          label={`Do you know your ${name.toLowerCase()} cost?`}
          value={mode}
          onValue={v => {
            setMode(v);
            setError(undefined);
          }}
          options={[
            { value: "price", label: "I have a price" },
            { value: "unknown", label: "Not yet" },
            { value: "none", label: "No cost" },
          ]}
        />
        {canExclude && !start?.paid && <Check checked={mode==="exclude"} onChecked={v=>setMode(v?"exclude":"price")}>Exclude this cost from the budget</Check>}
        {mode === "price" ? (
          <>
            <div className="grid grid-cols-[1fr_7rem] gap-3">
              <MoneyField
                label="Price"
                data-autofocus=""
                value={price}
                onValue={v => {
                  markPrice(true);setPrice(v);
                  setError(undefined);
                }}
                currency={currency}
                error={error}
              />
              <CurrencyField value={currency} onValue={v => {
                if (v === currency) return;
                if (paid) return setPaidError("Clear the payment before changing currency. Enter it again in the new currency.");
                setCurrency(v);
                setPrice(null);
                markPrice(false);
                setError(undefined);
              }} />
            </div>
            {currency !== d.currency && (
              <p className="st-small text-ink-2">
                We convert only when we have a dated rate. If we don’t, we’ll tell you and leave it out of the total.
              </p>
            )}
            {perUnit && bases[category] ? (
              <SelectField label="This price is for" value={unit} onChange={e => setUnit(e.target.value as Basis)} hint={counted[unit]}>
                {(bases[category] ?? ["trip"]).map(b => (
                  <option key={b} value={b}>
                    {basisText[b]}
                  </option>
                ))}
              </SelectField>
            ) : (
              <p className="text-ink-2">
                {unit === "trip"
                  ? `Enter the total for ${d.party.travelers > 1 ? `all ${people}` : "the whole trip"}${everywhere ? `, in ${everywhere}. It replaces the price for each stop` : ""}.`
                  : counted[unit]}
              </p>
            )}
            <div>
              {unit === "trip" && (
                <Check checked={full} onChecked={setAll}>
                  I’ve already paid this in full
                </Check>
              )}
              {!full && !showPart && (
                <Button kind="text" size="sm" onClick={() => setShowPart(true)}>
                  I’ve paid part of it
                </Button>
              )}
              {!full && showPart && (
                <MoneyField
                  label="Paid so far"
                  optional
                  value={part}
                  onValue={v => {
                    setPart(v);
                    setPaidError(undefined);
                  }}
                  currency={currency}
                  error={paidError}
                  hint="The total you’ve paid for this cost."
                />
              )}
            </div>
          </>
        ) : (
          <p className="text-ink-2">
            {mode==="exclude"?"This cost will be left out. You can include it again from Not counted.":mode === "unknown"
              ? `We’ll keep ${name.toLowerCase()} on your list and won’t guess. The answer stays open until you add it.`
              : `We’ll count ${name.toLowerCase()} as ${d.currency === "USD" ? "$0" : "zero"}. You can change this later.`}
          </p>
        )}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Dialog>
  );
}
