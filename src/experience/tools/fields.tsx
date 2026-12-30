"use client";
import { useState } from "react";
import type { CurrencyCode, ToolFields } from "../contracts";
import { CurrencyField, TextField } from "../ui/field";
import { Stepper } from "../ui/choice";

/** ST-2B keeps every entry as text under its own field name. These inputs read and write that record directly. */
export interface Editor {
  f: ToolFields;
  edit: (patch: ToolFields) => void;
}
const symbol = (currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).formatToParts(0).find(p => p.type === "currency")!.value;
/** What the calculators read: no commas or spaces, unfinished decimals stay invalid until finished. */
const clean = (typed: string) => /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(typed) ? typed.replaceAll(",", "") : typed;
/** Adds commas as text, so a very long number is never rounded. */
const pretty = (v: string) =>
  /^\d+(\.\d+)?$/.test(v) ? v.replace(/^\d+/, n => n.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+$)/g, ",")) : v;
export function Amount({
  f,
  edit,
  name,
  label,
  hint,
  hideLabel,
  id,
  className,
  placeholder,
  error,
}: Editor & {
  name: string;
  label: string;
  hint?: string;
  hideLabel?: boolean;
  id?: string;
  className?: string;
  placeholder?: string;
  /** A problem that depends on another field, such as a high price below the low one. */
  error?: string;
}) {
  const value = f[name] ?? "",
    [text, setText] = useState(pretty(value)),
    [seen, setSeen] = useState(value);
  // Follows changes made elsewhere, such as an example or Start over, without fighting someone mid-number.
  if (seen !== value) {
    setSeen(value);
    if (clean(text) !== value) setText(pretty(value));
  }
  const good = !value || (f.currency === "JPY" ? /^\d{1,12}$/ : /^\d{1,12}(\.\d{1,2})?$/).test(value),
    s = symbol(f.currency);
  return (
    <TextField
      id={id ?? "price-" + name}
      name={name}
      className={className}
      label={label}
      hideLabel={hideLabel}
      hint={hint}
      placeholder={placeholder}
      prefix={s}
      inputMode="decimal"
      autoComplete="off"
      maxLength={20}
      value={text}
      error={good ? error : f.currency === "JPY" ? "Use a whole number for yen." : "Use numbers only, like 1250 or 1,250.50."}
      onChange={e => {
        setText(e.target.value);
        edit({ [name]: clean(e.target.value) });
      }}
      onBlur={() => setText(pretty(value))}
    />
  );
}
export function Count({
  f,
  edit,
  name,
  label,
  note,
  min = 0,
  max = 20,
  unset,
  error,
}: Editor & { name: string; label: string; note?: string; min?: number; max?: number; unset?: string; error?: string }) {
  const v = f[name];
  return (
    <Stepper
      label={label}
      inputName={name}
      onText={text => edit({ [name]: text })}
      note={note}
      min={min}
      max={max}
      unset={unset}
      error={error || ((!v && !unset) || (v && (+v < min || +v > max)) ? "Use a number from " + min + " to " + max : undefined)}
      value={v ? Number(v) : null}
      onValue={n => edit({ [name]: String(n) })}
      onClear={unset ? () => edit({ [name]: "" }) : undefined}
    />
  );
}
export const Money = ({ f, edit, className }: Editor & { className?: string }) => (
  <div className="min-w-0"><CurrencyField className={className} value={f.currency as CurrencyCode} onValue={currency => edit({ currency })} /><p className="st-small mt-1 text-ink-2">No currency conversion. Numbers stay the same.</p></div>
);
