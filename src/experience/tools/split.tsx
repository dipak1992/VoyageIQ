"use client";
import { useRef, useState } from "react";
import { ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import type { CurrencyCode, SplitCategory, SplitExpense, SplitToolView } from "../contracts";
import { splitLimits } from "../adapters/tools";
import { list, money, toMajor } from "../format";
import { Button, IconButton } from "../ui/button";
import { Segmented } from "../ui/choice";
import { Dialog, DialogCancel } from "../ui/dialog";
import { Amount } from "./fields";
import { minor } from "@/lib/decision/money";
import { CurrencyField, SelectField, TextField } from "../ui/field";
import { focusInvalid, focusSoon } from "../ui/focus";
import { LiveForm } from "../ui/live-form";

export function SplitResult({ view: d }: { view: SplitToolView }) {
  const m = (n: number) => money(Math.abs(n), d.currency);
  return (
    <section aria-label="Your result" className="rounded-surface border border-line bg-surface p-5 shadow-lift md:p-7">
      <h2 data-answer="" className="st-title">
        {d.repayments.length ? "Suggested repayments" : "Everyone is even"}
      </h2>
      <ul className="mt-3 divide-y divide-line border-y border-line empty:hidden">
        {d.repayments.map(s => (
          <li key={s.from + s.to} className="flex items-center gap-3 py-3.5">
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 text-lg">
              <strong className="font-semibold">{s.from}</strong>
              <span className="sr-only"> pays </span>
              <ArrowRight aria-hidden className="size-4 text-sea" />
              <strong className="font-semibold">{s.to}</strong>
            </span>
            <span className="st-figure max-w-[60%]">{m(s.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="st-small mt-3 text-ink-2">SnapTrip doesn’t move money. This is one way to settle up. Other ways can work too.</p>
      <h3 className="mt-6 font-semibold">{m(d.total)} shared in total</h3>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {d.people.map(p => (
          <li key={p.name} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
            <span className="font-semibold">{p.name}</span>
            <span className="font-semibold">
              {p.balance > 0 ? `Gets ${m(p.balance)}` : p.balance < 0 ? `Owes ${m(p.balance)}` : "Even"}
            </span>
            <span className="st-small w-full text-ink-2">
              Paid {m(p.paid)}, share {m(p.share)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
const categories: [SplitCategory, string][] = [
  ["food", "Food"],
  ["stay", "Lodging"],
  ["ride", "Transport"],
  ["activity", "Activity"],
  ["other", "Other"],
];
/** Who a cost is for, in one line. Uneven shares are written out, so nobody has to open the cost to check. */
function sharedText(e: SplitExpense, people: string[]) {
  if (e.mode === "personal") return `${e.paidBy}’s own cost, not shared`;
  const who = e.sharedBy.length === people.length ? "everyone" : list(e.sharedBy);
  return e.mode === "shares"
    ? `${e.paidBy} paid. Shares: ${e.sharedBy.map(p => `${p} ${e.shares?.[p] ?? 1}`).join(", ")}`
    : `${e.paidBy} paid for ${who}`;
}

export function SplitEditor({
  people,
  expenses,
  currency,
  onPeople,
  onExpenses,
  onCurrency,
}: {
  people: string[];
  expenses: SplitExpense[];
  currency: CurrencyCode;
  /** `expenses` comes too when a new name or a removed person changes them. Save both together. */
  onPeople: (p: string[], expenses?: SplitExpense[]) => void;
  onExpenses: (e: SplitExpense[]) => void;
  /** Returns a message when the change isn’t possible, such as cents in yen. */
  onCurrency?: (c: CurrencyCode) => string | undefined;
}) {
  const entry = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(""),
    [nameError, setNameError] = useState<string>(),
    [edit, setEdit] = useState<SplitExpense>(),
    [person, setPerson] = useState<string>(),
    [currencyNote, setCurrencyNote] = useState<string>();
  const add = () => {
    const n = name.trim();
    const problem = !n
      ? "Enter a name"
      : people.length >= splitLimits.people
        ? `You can add up to ${splitLimits.people} people`
        : people.some(p => p.toLowerCase() === n.toLowerCase())
          ? "That name is already here"
          : undefined;
    if (problem) {
      setNameError(problem);
      return focusInvalid(() => entry.current);
    }
    onPeople([...people, n]);
    setName("");
    setNameError(undefined);
  };
  return (
    <div className="space-y-8">
      <section>
        <h2 className="st-heading">Who’s on the trip</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {people.map(p => (
            <li key={p}>
              <button
                type="button"
                aria-label={`Edit ${p}`}
                onClick={() => setPerson(p)}
                className="flex min-h-11 items-center gap-2 rounded-full bg-sunk px-4 font-medium hover:bg-line"
              >
                {p}
                <Pencil aria-hidden className="size-3.5 text-ink-3" />
              </button>
            </li>
          ))}
        </ul>
        {expenses.length > 0 && <p className="st-small mt-2 text-ink-2">New people only join future costs. Edit an earlier expense and select their name to include them.</p>}
        <LiveForm ref={entry} className="mt-3 flex items-start gap-2" onSubmit={add}>
          <TextField
            className="flex-1"
            label="Add a person"
            hideLabel
            placeholder="Add a name"
            value={name}
            error={nameError}
            onChange={e => {
              setName(e.target.value);
              setNameError(undefined);
            }}
          />
          <Button type="submit" kind="secondary">
            Add
          </Button>
        </LiveForm>
      </section>
      <section>
        <div className="flex items-end justify-between gap-4">
          <h2 className="st-heading">What was paid</h2>
          {onCurrency && (
            <CurrencyField className="w-28" hideLabel value={currency} onValue={c => setCurrencyNote(onCurrency(c) || undefined)} />
          )}
        </div>
        <p className="st-small text-ink-2">Currency changes don’t convert prices.</p>
        {currencyNote && (
          <p role="alert" className="st-small mt-2 font-medium text-over">
            {currencyNote}
          </p>
        )}
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {expenses.map(e => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 py-3">
              <div className="min-w-0 flex-[1_1_7rem]">
                <p className="font-semibold">{e.label}</p>
                <p className="st-small text-ink-2">{sharedText(e, people)}</p>
              </div>
              <strong>{money(e.amount, currency)}</strong>
              <Button size="sm" kind="text" className="min-w-11" aria-label={`Edit ${e.label}`} onClick={() => setEdit(e)}>
                Edit
              </Button>
            </li>
          ))}
        </ul>
        <Button
          kind="secondary"
          className="mt-4"
          disabled={people.length < 2 || expenses.length >= splitLimits.expenses}
          onClick={() => setEdit({ id: "", label: "", amount: 0, paidBy: people[0], sharedBy: people })}
        >
          <Plus aria-hidden />
          Add an expense
        </Button>
        {people.length < 2 && <p className="st-small mt-2 text-ink-3">Add at least two people first.</p>}
        {expenses.length >= splitLimits.expenses && (
          <p className="st-small mt-2 text-ink-3">That’s the most one split can hold, {splitLimits.expenses} expenses.</p>
        )}
      </section>
      {person && (
        <PersonDialog
          name={person}
          others={people.filter(x => x !== person)}
          paid={expenses.filter(e => e.paidBy === person).map(e => e.label)}
          alone={expenses
            .filter(
              e =>
                e.mode !== "personal" &&
                e.sharedBy.includes(person) &&
                // Nobody else has a share, or everyone else’s share is zero.
                !e.sharedBy.some(p => p !== person && (e.mode !== "shares" || (e.shares?.[p] ?? 1) > 0)),
            )
            .map(e => e.label)}
          onClose={() => setPerson(undefined)}
          onRename={n => {
            const as = (x: string) => (x === person ? n : x);
            onPeople(
              people.map(as),
              expenses.map(e => ({
                ...e,
                paidBy: as(e.paidBy),
                sharedBy: e.sharedBy.map(as),
                shares: e.shares && Object.fromEntries(Object.entries(e.shares).map(([k, v]) => [as(k), v])),
              })),
            );
            setPerson(undefined);
          }}
          onRemove={() => {
            onPeople(
              people.filter(x => x !== person),
              expenses.map(e => ({ ...e, sharedBy: e.sharedBy.filter(x => x !== person) })),
            );
            setPerson(undefined);
            focusSoon(() => entry.current?.querySelector("input"));
          }}
        />
      )}
      {edit && (
        <ExpenseDialog
          value={edit}
          people={people}
          currency={currency}
          onClose={() => setEdit(undefined)}
          onRemove={
            edit.id
              ? () => {
                  onExpenses(expenses.filter(x => x.id !== edit.id));
                  setEdit(undefined);
                }
              : undefined
          }
          onSave={v => {
            onExpenses(edit.id ? expenses.map(x => (x.id === edit.id ? v : x)) : [...expenses, { ...v, id: crypto.randomUUID() }]);
            setEdit(undefined);
          }}
        />
      )}
    </div>
  );
}
/** Rename someone, or take them out. A cost always keeps the person who paid it, so that has to be changed first. */
function PersonDialog({
  name,
  others,
  paid,
  alone,
  onRename,
  onRemove,
  onClose,
}: {
  name: string;
  others: string[];
  paid: string[];
  alone: string[];
  onRename: (n: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(name),
    [tried, setTried] = useState(false),
    n = text.trim(),
    problem = !n ? "Enter a name" : others.some(o => o.toLowerCase() === n.toLowerCase()) ? "That name is already here" : undefined,
    stuck = paid.length ? `${name} paid for ${list(paid)}` : alone.length ? `${name} is the only one sharing ${list(alone)}` : undefined;
  return (
    <Dialog
      title={`Edit ${name}`}
      dirty={text !== name}
      onClose={onClose}
      footer={
        <>
          <Button type="submit" form="person">
            Save
          </Button>
          <DialogCancel />
          {!stuck && (
            <Button kind="secondary" className="text-over sm:mr-auto" onClick={onRemove}>
              Remove
            </Button>
          )}
        </>
      }
    >
      <form
        id="person"
        noValidate
        onSubmit={e => {
          e.preventDefault();
          if (!problem) return onRename(n);
          setTried(true);
          focusInvalid();
        }}
      >
        <TextField
          label="Name"
          data-autofocus=""
          value={text}
          error={tried ? problem : undefined}
          onChange={e => setText(e.target.value)}
        />
      </form>
      <p className="mt-4 text-ink-2">
        {stuck ? `To remove ${name}, change that first. ${stuck}.` : `Removing ${name} also takes them out of any shared costs.`}
      </p>
    </Dialog>
  );
}
function ExpenseDialog({
  value,
  people,
  currency,
  onSave,
  onClose,
  onRemove,
}: {
  value: SplitExpense;
  people: string[];
  currency: CurrencyCode;
  onSave: (e: SplitExpense) => void;
  onClose: () => void;
  onRemove?: () => void;
}) {
  const original = value.amount ? String(toMajor(value.amount, currency)) : "";
  const [label, setLabel] = useState(value.label),
    [typed, setTyped] = useState(original),
    [paidBy, setPaidBy] = useState(value.paidBy),
    [sharedBy, setShared] = useState(value.sharedBy.filter(p => people.includes(p))),
    [mode, setMode] = useState(value.mode ?? "equal"),
    [shares, setShares] = useState<Record<string, string>>(Object.fromEntries(people.map(p => [p, String(value.shares?.[p] ?? 1)]))),
    [category, setCategory] = useState(value.category ?? "other"),
    [tried, setTried] = useState(false);
  let amount: number | undefined;
  try { amount = minor(typed, currency); } catch { /* An unfinished price is never saved. */ }
  const dirty =
    label !== value.label ||
    typed !== original ||
    paidBy !== value.paidBy ||
    sharedBy.join() !== value.sharedBy.join() ||
    mode !== (value.mode ?? "equal") ||
    category !== (value.category ?? "other") ||
    (mode === "shares" && people.some(p => shares[p] !== String(value.shares?.[p] ?? 1)));
  // The same limits as ST-2B: whole shares from 0 to 10,000, and at least one above zero.
  const badShare = (p: string) => mode === "shares" && sharedBy.includes(p) && !(/^\d{1,5}$/.test(shares[p]) && +shares[p] <= 10000),
    noShare = mode !== "personal" && (!sharedBy.length || (mode === "shares" && !sharedBy.some(p => +shares[p] > 0)));
  const bad = !label.trim() || !amount || Number.isNaN(amount) || noShare || people.some(badShare);
  const save = () =>
    bad
      ? (setTried(true), focusInvalid())
      : onSave({
          ...value,
          label: label.trim(),
          amount: amount!,
          paidBy,
          sharedBy,
          mode,
          category,
          shares: mode === "shares" ? Object.fromEntries(sharedBy.map(p => [p, Number(shares[p])])) : undefined,
        });
  return (
    <Dialog
      title={value.id ? "Edit expense" : "Add an expense"}
      dirty={dirty}
      onClose={onClose}
      footer={
        <>
          <Button type="submit" form="expense">
            Save
          </Button>
          <DialogCancel />
          {onRemove && (
            <IconButton label="Delete expense" className="text-over max-sm:mx-auto sm:mr-auto" onClick={onRemove}>
              <Trash2 />
            </IconButton>
          )}
        </>
      }
    >
      <form
        id="expense"
        noValidate
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault();
          save();
        }}
      >
        <TextField
          label="What was it?"
          data-autofocus=""
          placeholder="Dinner, car rental"
          value={label}
          error={tried && !label.trim() ? "Enter a name" : undefined}
          onChange={e => setLabel(e.target.value)}
        />
        <Amount
          label="Amount" name="amount"
          f={{ currency, amount: typed }}
          edit={patch => setTyped(patch.amount)}
          error={tried && amount === 0 ? "Enter an amount above zero. Skip free items." : tried && !amount ? "Enter an amount" : undefined}
        />
        <SelectField label="Who paid?" value={paidBy} onChange={e => setPaidBy(e.target.value)}>
          {people.map(p => (
            <option key={p}>{p}</option>
          ))}
        </SelectField>
        <SelectField label="What kind of cost?" value={category} onChange={e => setCategory(e.target.value as SplitCategory)}>
          {categories.map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </SelectField>
        <Segmented
          label="How is it split?"
          value={mode}
          onValue={setMode}
          options={[
            { value: "equal", label: "Equally" },
            { value: "shares", label: "By shares" },
            { value: "personal", label: "Not shared" },
          ]}
        />
        {mode === "personal" ? (
          <p className="text-ink-2">Kept on the list for {paidBy}. It’s left out of the shared total.</p>
        ) : (
          <fieldset>
            <legend className="mb-1 font-semibold">Who shares it?</legend>
            {mode === "shares" && <p className="st-small mb-1 text-ink-2">Two shares pay twice as much as one.</p>}
            {people.map((p, i) => (
              <div key={p} className="flex min-h-12 items-center gap-3">
                <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-sea"
                    data-error={tried && !sharedBy.length && !i ? "" : undefined}
                    aria-describedby={tried && noShare ? "share-error" : undefined}
                    checked={sharedBy.includes(p)}
                    onChange={() =>
                      setShared(sharedBy.includes(p) ? sharedBy.filter(x => x !== p) : people.filter(x => x === p || sharedBy.includes(x)))
                    }
                  />
                  {p}
                </label>
                {mode === "shares" && sharedBy.includes(p) && (
                  <span className="w-20">
                    <TextField
                      label={`${p}’s shares`}
                      hideLabel
                      inputMode="numeric"
                      maxLength={5}
                      value={shares[p]}
                      error={badShare(p) ? "Whole number" : tried && noShare && p === sharedBy[0] ? "Add a share" : undefined}
                      onChange={e => setShares({ ...shares, [p]: e.target.value.trim() })}
                    />
                  </span>
                )}
              </div>
            ))}
            {tried && noShare && (
              <p id="share-error" className="st-small font-medium text-over">
                {sharedBy.length ? "Give at least one person a share." : "Choose at least one person."}
              </p>
            )}
          </fieldset>
        )}
      </form>
    </Dialog>
  );
}
