import { cn } from "@/lib/utils";
import type { CurrencyCode, Range, VerdictKind } from "../contracts";
import { money, moneyWords } from "../format";

/** The signature element. The trip is a route that leaves from zero, and the coral marker is the budget.
 *  Solid: at least this much. Dashed: could still change. Past the marker: over budget.
 *  Every line colour is at least 3:1 on white, and solid or dashed carries the meaning without colour. */
export function FitLine({
  total,
  budget,
  paid: paidAmount = 0,
  currency,
  kind,
  incomplete = kind === "incomplete",
  compact,
  className,
}: {
  total: Range | null;
  budget: number;
  paid?: number;
  currency: CurrencyCode;
  kind: VerdictKind;
  incomplete?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const max = Math.max(total?.high ?? 0, budget, 1) * 1.04,
    // Too small to see on the line. The amount is still in the text.
    paid = paidAmount / max < 0.02 ? 0 : paidAmount;
  const at = (n: number) => (Math.min(n, max) / max) * 100;
  const low = total?.low ?? 0,
    high = total?.high ?? 0,
    past = low > budget ? { bg: "bg-over-fill", text: "text-over-fill" } : { bg: "bg-tight-fill", text: "text-tight-fill" };
  const solid: [number, number, string][] = [
    [0, Math.min(paid, low), "bg-ink"],
    [Math.min(paid, low), Math.min(low, budget), "bg-sea"],
    [Math.max(budget, paid), low, "bg-over-fill"],
  ];
  const dashed: [number, number, string][] = [
    [low, Math.min(high, budget), "text-sea"],
    [Math.max(low, budget), high, past.text],
  ];
  const words = total
    ? `${incomplete ? "Costs priced so far" : "Estimated cost"}: ${moneyWords(total, currency)}. Budget: ${money(budget, currency)}.${paidAmount ? ` Already paid: ${money(paidAmount, currency)}.` : ""}`
    : `No prices yet. Budget: ${money(budget, currency)}.`;
  const b = at(budget),
    side = b > 70 ? "right" : b < 22 ? "left" : "mid",
    thick = compact ? "h-1" : "h-1.5",
    span = (a: number, z: number) => ({ left: `${at(a)}%`, width: `${at(z) - at(a)}%` });
  return (
    <figure className={cn("m-0", className)}>
      <div role="img" aria-label={words} className={cn("relative", compact ? "py-1.5" : "pb-1 pt-10")}>
        {!compact && (
          <span
            aria-hidden
            data-budget=""
            className="absolute top-0 whitespace-nowrap text-[0.9375rem] font-semibold"
            style={{
              left: `${b}%`,
              transform: side === "mid" ? "translateX(-50%)" : side === "right" ? "translateX(calc(-100% + 8px))" : "translateX(-8px)",
            }}
          >
            Budget {money(budget, currency)}
          </span>
        )}
        <div data-track="" className={cn("relative flex items-center", compact ? "h-3" : "h-5")}>
          <span aria-hidden className={cn("absolute inset-x-0 rounded-full bg-ink/10", compact ? "h-0.5" : "h-px")} />
          {solid
            .filter(([a, z]) => z > a)
            .map(([a, z, style], i) => (
              <span key={i} data-fill className={cn("absolute transition-[left,width] duration-300", thick, style)} style={span(a, z)} />
            ))}
          {dashed
            .filter(([a, z]) => z > a)
            .map(([a, z, style], i) => (
              <span
                key={i}
                data-fill
                className={cn("st-dash absolute transition-[left,width] duration-300", thick, style, compact && "[--dash:8px]")}
                style={span(a, z)}
              />
            ))}
          {total && !compact && (
            <>
              <span aria-hidden data-fill className="absolute left-0 size-3 rounded-full border-[3px] border-sea bg-surface" />
              <span
                aria-hidden
                data-fill
                className={cn(
                  "absolute size-3 -translate-x-full rounded-full border-[3px] bg-surface",
                  high > budget ? (low > budget ? "border-over-fill" : "border-tight-fill") : "border-sea",
                  high === low && (high > budget ? "bg-over-fill" : "bg-sea"),
                )}
                style={{ left: `${at(high)}%` }}
              />
            </>
          )}
          {/* The budget. The same coral point as the destination in the logo. */}
          <span
            data-fill
            className={cn("absolute w-0.5 -translate-x-1/2 bg-ink", compact ? "inset-y-0" : "-top-2 bottom-0")}
            style={{ left: `${b}%` }}
          />
          <span
            data-fill
            className={cn("absolute -translate-x-1/2 rounded-full bg-coral ring-2 ring-white", compact ? "size-2.5" : "-top-3.5 size-3.5")}
            style={{ left: `${b}%` }}
          />
        </div>
      </div>
      {!compact && total && (
        <figcaption className="st-small mt-2 flex flex-wrap justify-between gap-x-6 gap-y-1 text-ink-2">
          {paid > 0 && (
            <Key line="bg-ink">
              Already paid <strong>{money(paidAmount, currency)}</strong>
            </Key>
          )}
          {/* Each key names its own stretch of the line. Past the budget, the first stretch is the budget, not the whole cost. */}
          {low > paid && low > budget && budget > paid && (
            <Key line="bg-sea">
              Within budget <strong>{money(budget, currency)}</strong>
            </Key>
          )}
          {low > paid && (low <= budget || budget <= paid) && (
            <Key line={budget <= paid ? "bg-over-fill" : "bg-sea"}>
              {high > low ? "At least" : "Cost"} <strong>{money(low, currency)}</strong>
            </Key>
          )}
          {low > budget && budget > paid && (
            <Key line="bg-over-fill">
              Over by {high > low || incomplete ? "at least " : ""}
              <strong>{money(low - budget, currency)}</strong>
            </Key>
          )}
          {high > low && (
            <Key line={cn("st-dash [--dash:6px]", high <= budget ? "text-sea" : past.text)}>
              {incomplete ? "Priced so far could reach" : "Could reach"} <strong>{money(high, currency)}</strong>
            </Key>
          )}
          {incomplete && <span>Missing prices aren’t on this line</span>}
        </figcaption>
      )}
    </figure>
  );
}
function Key({ line, children }: { line: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 [&_strong]:font-semibold [&_strong]:text-ink">
      <span aria-hidden data-fill className={cn("h-1 w-5 shrink-0", line)} />
      <span>{children}</span>
    </span>
  );
}
