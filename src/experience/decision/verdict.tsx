import { Check, CircleDashed, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VerdictKind } from "../contracts";
import { verdictWord } from "../adapters/decision-view";

export const verdictStyle: Record<VerdictKind, { icon: typeof Check; text: string; tint: string; solid: string }> = {
  fits: { icon: Check, text: "text-fits", tint: "bg-fits-tint", solid: "bg-fits" },
  tight: { icon: TriangleAlert, text: "text-tight", tint: "bg-tight-tint", solid: "bg-tight" },
  over: { icon: X, text: "text-over", tint: "bg-over-tint", solid: "bg-over" },
  incomplete: { icon: CircleDashed, text: "text-open", tint: "bg-open-tint", solid: "bg-open" },
};
export function VerdictTag({
  kind,
  unlikely,
  wide,
  className,
}: {
  kind: VerdictKind;
  unlikely?: boolean;
  wide?: boolean;
  className?: string;
}) {
  const { icon: Icon, solid } = verdictStyle[kind];
  return (
    <span
      className={cn(
        "inline-flex min-w-0 max-w-full items-center gap-2 text-[0.9375rem] font-semibold leading-tight [overflow-wrap:anywhere]",
        className,
      )}
    >
      <span aria-hidden data-fill className={cn("grid size-5 shrink-0 place-items-center rounded-full text-white", solid)}>
        <Icon strokeWidth={2.5} className="size-3" />
      </span>
      {verdictWord({ kind, unlikely, wide })}
    </span>
  );
}
