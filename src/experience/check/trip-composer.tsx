"use client";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { LiveForm } from "../ui/live-form";

export const exampleTrip = "7 days in Japan for two adults and two children, flying from Dallas with a $5,000 budget.";
/** Describe a trip in your own words. Nothing is generated or charged from here. */
export function TripComposer({
  onSubmit,
  secondary,
  defaultValue = "",
  large,
  example = exampleTrip,
  examples = [exampleTrip],
}: {
  onSubmit: (text: string) => void;
  secondary?: ReactNode;
  defaultValue?: string;
  large?: boolean;
  /** The example on show. It fills the box only when asked, and never over someone’s own words. */
  example?: string;
  /** Every example that could be in the box, so one example can replace another. */
  examples?: string[];
}) {
  const [text, setText] = useState(defaultValue),
    [error, setError] = useState(false),
    field = useRef<HTMLTextAreaElement>(null);
  const send = () => {
    if (text.trim().length < 3) {
      setError(true);
      field.current?.focus();
    } else onSubmit(text.trim());
  };
  return (
    <LiveForm onSubmit={send}>
      <div
        className={cn(
          "rounded-surface border bg-surface shadow-float transition-colors has-[textarea:focus-visible]:border-sea has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-sea",
          error ? "border-over" : "border-line-strong",
        )}
      >
        <label htmlFor="trip-text" className="block px-4 pt-3.5 text-[0.9375rem] font-semibold md:px-5">
          Describe your trip
        </label>
        <textarea
          id="trip-text"
          ref={field}
          rows={3}
          maxLength={600}
          value={text}
          aria-invalid={error || undefined}
          aria-describedby={error ? "trip-text-error" : undefined}
          placeholder={"Try: " + example}
          onChange={e => {
            setText(e.target.value);
            setError(false);
          }}
          onKeyDown={e => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          className={cn(
            "block w-full resize-none max-[18rem]:min-h-44 bg-transparent px-4 pb-3 pt-1 leading-normal outline-none! placeholder:text-ink-3 md:px-5",
            large && "md:h-[6rem] md:text-lg",
          )}
        />
        <div className="px-3 pb-3 md:flex md:justify-end">
          <Button type="submit" className="w-full md:w-auto md:min-w-44">
            Check my trip
          </Button>
        </div>
      </div>
      {error && (
        <p id="trip-text-error" role="alert" className="mt-2 font-medium text-over">
          Tell us where you’re going, or use the form.
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        {secondary}
        {(!text.trim() || examples.includes(text)) && (
          <Button
            kind="text"
            size="sm"
            onClick={() => {
              setText(example);
              setError(false);
              field.current?.focus();
            }}
          >
            Try an example
          </Button>
        )}
      </div>
    </LiveForm>
  );
}
