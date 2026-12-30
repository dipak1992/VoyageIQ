"use client";
import { useId, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { announce } from "./announce";

/** One choice from a few. Native radios, so arrow keys and screen readers work as expected. */
export function Segmented<T extends string>({
  label,
  value,
  onValue,
  options,
  hideLabel,
  className,
}: {
  label: string;
  value: T;
  onValue: (v: T) => void;
  options: { value: T; label: string }[];
  hideLabel?: boolean;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className={cn("mb-1.5 font-semibold", hideLabel && "sr-only")}>{label}</legend>
      <div
        className={cn(
          "gap-1 rounded-control bg-sunk p-1",
          options.length > 4 ? "grid grid-cols-3 max-[17rem]:grid-cols-2 sm:flex" : "flex max-[17rem]:flex-col",
        )}
      >
        {options.map(o => (
          <label
            key={o.value}
            data-selected={o.value === value}
            className="flex min-h-10 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-[0.375rem] px-3 text-center text-[0.9375rem] font-medium text-ink-2 transition-colors hover:text-ink border border-transparent has-checked:border-line-strong has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-checked:shadow-[0_1px_3px_rgb(16_35_58/0.18)] has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-sea"
          >
            <input type="radio" name={name} className="sr-only" checked={o.value === value} onChange={() => onValue(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Chips({
  label,
  value,
  onValue,
  options,
  hint,
}: {
  label: string;
  value: string[];
  onValue: (v: string[]) => void;
  options: string[];
  hint?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">
        {label}
        {hint && <span className="font-normal text-ink-3"> {hint}</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map(o => {
          const on = value.includes(o);
          return (
            <label
              key={o}
              data-selected={on}
              className="flex min-h-11 cursor-pointer items-center rounded-full border border-line-strong bg-surface px-4 text-[0.9375rem] font-medium transition-colors hover:border-ink has-checked:border-sea has-checked:bg-sea has-checked:text-on-sea has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sea"
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={on}
                onChange={() => onValue(on ? value.filter(v => v !== o) : [...value, o])}
              />
              {o}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** A count. Use the buttons, or type it when the number is far away. */
export function Stepper({
  inputName,
  onText,
  label,
  note,
  value,
  onValue,
  onClear,
  min = 0,
  max = 20,
  start = min,
  unset,
  error,
}: {
  label: string;
  note?: string;
  inputName?: string;
  onText?: (text: string) => void;
  value: number | null;
  onValue: (v: number) => void;
  /** Lets someone empty the number again. Without it, an empty box goes back to the last number. */
  onClear?: () => void;
  min?: number;
  max?: number;
  /** What the first press gives when nothing is chosen yet. */
  start?: number;
  unset?: string;
  error?: string;
}) {
  const id = useId(),
    shown = value == null ? "" : String(value),
    [typed, setTyped] = useState<string>();
  const step = (n: number) => {
    const next = value == null ? start : Math.min(max, Math.max(min, value + n));
    setTyped(undefined);
    onValue(next);
    announce(`${label}: ${next}`);
  };
  const type = (text: string) => {
    if (!/^\d{0,5}$/.test(text)) return;
    setTyped(text);
    if (onText) return onText(text);
    if (!text) onClear?.();
    else if (+text >= min && +text <= max) onValue(+text);
  };
  const leave = () => {
    if (!onText && typed && (+typed < min || +typed > max)) {
      const nearest = +typed > max ? max : min;
      onValue(nearest);
      announce(`${label} can be ${min} to ${max}. Changed to ${nearest}.`);
    }
    setTyped(undefined);
  };
  const button =
    "grid size-[min(2.75rem,56px)] shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:border-ink hover:bg-sunk [&[disabled]]:border-line [&[disabled]]:text-ink-3 [&[disabled]]:opacity-60 [&_svg]:size-4";
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
      <div className="min-w-0 flex-[1_1_6.5rem]">
        <p className="font-semibold">{label}</p>
        {note && <p className="st-small text-ink-3">{note}</p>}
        {error && (
          <p id={id} className="st-small font-medium text-over">
            {error}
          </p>
        )}
      </div>
      <div className="flex max-w-full items-center gap-1">
        <button
          type="button"
          className={button}
          aria-label={`Fewer ${label.toLowerCase()}`}
          disabled={value != null && value <= min}
          onClick={() => step(-1)}
        >
          <Minus />
        </button>
        <input
          type="text"
          inputMode="numeric"
          name={inputName}
          autoComplete="off"
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? id : undefined}
          placeholder={unset ?? "–"}
          value={typed ?? shown}
          onChange={e => type(e.target.value.trim())}
          onFocus={e => e.target.select()}
          onBlur={leave}
          className="h-11 w-15 min-w-0 rounded-control border border-transparent bg-transparent text-center font-semibold placeholder:text-sm placeholder:font-medium placeholder:text-ink-3 hover:border-line-strong focus:border-line-strong focus:bg-surface"
        />
        <button
          type="button"
          className={button}
          aria-label={`More ${label.toLowerCase()}`}
          disabled={value != null && value >= max}
          onClick={() => step(1)}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}

export function Check({
  children,
  checked,
  onChecked,
  hint,
}: {
  children: ReactNode;
  checked: boolean;
  onChecked: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" checked={checked} onChange={e => onChecked(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-sea" />
      <span>
        {children}
        {hint && <span className="st-small block text-ink-3">{hint}</span>}
      </span>
    </label>
  );
}
