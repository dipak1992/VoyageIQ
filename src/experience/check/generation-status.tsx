"use client";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { Failed } from "../ui/feedback";
import { announce } from "../ui/announce";
import { Button, ButtonLink } from "../ui/button";

/** Truthful progress. There is one request, so there is one status. No invented stages or percentages. */
export type GenerationState =
  | { state: "working"; slow?: boolean }
  | {
      state: "failed";
      reason: "timeout" | "unavailable" | "unreadable";
      /** false only when the server confirmed it. */ charged: false | "unknown";
    };
const reasons = {
  timeout: "It took too long, so we stopped.",
  unavailable: "Planning isn’t available right now.",
  unreadable: "We couldn’t use the plan that came back.",
};
export function GenerationStatus({
  status,
  trip,
  onRetry,
  onCancel,
  editHref,
}: {
  status: GenerationState;
  trip: string;
  onRetry: () => void;
  onCancel: () => void;
  editHref: string;
}) {
  const note =
    status.state === "failed"
      ? ""
      : status.slow
        ? "Still working. Your trip details stay in this tab if it doesn’t finish."
        : "This can take up to a minute. Keep this page open.";
  useEffect(() => {
    if (note) announce(note);
  }, [note]);
  if (status.state === "failed")
    return (
      <Failed
        title="Your plan wasn’t created"
        onRetry={onRetry}
        secondary={
          <ButtonLink href={editHref} kind="secondary" size="sm">
            Edit trip details
          </ButtonLink>
        }
      >
        {reasons[status.reason]}{" "}
        {status.charged === false ? "Nothing was charged. " : "Check My Trips before you try again, in case it finished. "}Your trip details
        are still here.
      </Failed>
    );
  return (
    <section className="py-6">
      <h1 className="st-title">Planning {trip}</h1>
      <p className="st-lead mt-2">{note}</p>
      <div aria-hidden className="mt-8 space-y-6">
        {[68, 82, 54].map((w, i) => (
          <div key={i} className="flex gap-4">
            <span className="st-skeleton size-10 shrink-0 rounded-full!" />
            <span className="flex-1 space-y-2.5">
              <span className="st-skeleton block h-5" style={{ width: `${w}%` }} />
              <span className={cn("st-skeleton block h-4", i % 2 ? "w-2/5" : "w-1/2")} />
            </span>
          </div>
        ))}
      </div>
      <Button kind="text" className="mt-8" onClick={onCancel}>
        Cancel and go back
      </Button>
    </section>
  );
}
