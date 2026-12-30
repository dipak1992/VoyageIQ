import { cn } from "@/lib/utils";

/** The SnapTrip point. One meaning everywhere: solid is settled, dashed can still change, open is missing. A gray ring is simply not filled in yet. */
export type PointState = "settled" | "estimate" | "missing" | "empty" | "end";
export function Point({ state, className }: { state: PointState; className?: string }) {
  return (
    <span
      aria-hidden
      data-fill
      className={cn(
        "inline-block size-3 shrink-0 rounded-full",
        {
          settled: "bg-sea",
          estimate: "border-2 border-dashed border-sea bg-surface",
          missing: "border-2 border-coral-ink bg-surface",
          empty: "border-2 border-line-strong bg-surface",
          end: "bg-coral",
        }[state],
        className,
      )}
    />
  );
}
