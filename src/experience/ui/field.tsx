"use client";
import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { currencyCodes, type CurrencyCode } from "../contracts";

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  hideLabel?: boolean;
  className?: string;
}
function Shell({ id, label, hint, error, optional, hideLabel, className, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className={cn("mb-1.5 block font-semibold", hideLabel && "sr-only")}>
        {label}
        {optional && <span className="font-normal text-ink-3"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={id + "-e"} className="st-small mt-1.5 font-medium text-over">
          {error}
        </p>
      ) : (
        hint && (
          <p id={id + "-h"} className="st-small mt-1.5 text-ink-3">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
const described = (id: string, p: FieldProps) => ({
  "aria-invalid": p.error ? true : undefined,
  "aria-describedby": p.error ? id + "-e" : p.hint ? id + "-h" : undefined,
});
const split = <T extends FieldProps>({ label, hint, error, optional, hideLabel, className, ...rest }: T) => ({
  shell: { label, hint, error, optional, hideLabel, className },
  rest,
});

export function TextField({
  prefix,
  ...props
}: FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "prefix"> & { prefix?: string }) {
  const auto = useId(),
    id = props.id ?? auto,
    { shell, rest } = split(props);
  return (
    <Shell id={id} {...shell}>
      {prefix ? (
        <div className="relative">
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-2">
            {prefix}
          </span>
          <input
            {...rest}
            id={id}
            {...described(id, props)}
            className="st-field"
            style={{ paddingLeft: `${1.4 + prefix.length * 0.62}rem` }}
          />
        </div>
      ) : (
        <input {...rest} id={id} {...described(id, props)} className="st-field" />
      )}
    </Shell>
  );
}
export function TextArea(props: FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">) {
  const auto = useId(),
    id = props.id ?? auto,
    { shell, rest } = split(props);
  return (
    <Shell id={id} {...shell}>
      <textarea rows={3} {...rest} id={id} {...described(id, props)} className="st-field resize-none [@media(max-height:30rem)]:h-20" />
    </Shell>
  );
}
export function SelectField({ children, ...props }: FieldProps & Omit<SelectHTMLAttributes<HTMLSelectElement>, "className">) {
  const auto = useId(),
    id = props.id ?? auto,
    { shell, rest } = split(props);
  return (
    <Shell id={id} {...shell}>
      <select {...rest} id={id} {...described(id, props)} className="st-field">
        {children}
      </select>
    </Shell>
  );
}

const mark = (currency: CurrencyCode) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).formatToParts(0).find(p => p.type === "currency")!.value;
/** Accepts what people type ("5,000", "5000.50"). Reports a number, null when empty, or NaN when unusable. */
export function MoneyField({
  value,
  onValue,
  currency,
  ...given
}: FieldProps & {
  value: number | null;
  onValue: (value: number | null) => void;
  currency: CurrencyCode;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  "data-autofocus"?: string;
}) {
  const auto = useId(),
    id = given.id ?? auto;
  const show = (v: number | null) => (v == null || Number.isNaN(v) ? "" : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));
  const [text, setText] = useState(show(value)),
    [last, setLast] = useState(value);
  if (!Object.is(value, last)) {
    setLast(value);
    if (!Number.isNaN(value)) setText(show(value));
  }
  const parse = (s: string) => {
    const c = s.replace(/[,\s]/g, "");
    return !c ? null : /^\d{1,9}(\.\d{1,2})?$/.test(c) && !(currency === "JPY" && c.includes(".")) ? Number(c) : NaN;
  };
  const symbol = mark(currency);
  // "12." is someone halfway through typing. Anything else that isn't an amount is explained on the field itself.
  const props = {
      ...given,
      error:
        given.error ??
        (Number.isNaN(parse(text)) && !/\.$/.test(text)
          ? currency === "JPY"
            ? "Use a whole number for yen."
            : "Use numbers only, like 1250 or 1,250.50."
          : undefined),
    },
    { shell, rest } = split(props);
  return (
    <Shell id={id} {...shell}>
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-2">
          {symbol}
        </span>
        <input
          {...rest}
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          {...described(id, props)}
          className="st-field"
          style={{ paddingLeft: `${1.4 + symbol.length * 0.62}rem` }}
          onChange={e => {
            const v = parse(e.target.value);
            setText(e.target.value);
            setLast(v);
            onValue(v);
          }}
          onBlur={() => {
            const v = parse(text);
            if (v !== null && !Number.isNaN(v)) setText(show(v));
          }}
        />
      </div>
    </Shell>
  );
}
export function CurrencyField({
  value,
  onValue,
  ...props
}: Partial<FieldProps> & { value: CurrencyCode; onValue: (c: CurrencyCode) => void }) {
  return (
    <SelectField label="Currency" {...props} value={value} onChange={e => onValue(e.target.value as CurrencyCode)}>
      {currencyCodes.map(c => (
        <option key={c}>{c}</option>
      ))}
    </SelectField>
  );
}
