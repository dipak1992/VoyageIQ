"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, CircleHelp, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { announce } from "./announce";
import { Button } from "./button";
import { focusAnswer } from "./focus";

const tones = {
  info: ["bg-open-tint text-ink", Info, "text-open"],
  success: ["bg-fits-tint text-ink", CheckCircle2, "text-fits"],
  caution: ["bg-tight-tint text-ink", AlertTriangle, "text-tight"],
  error: ["bg-over-tint text-ink", XCircle, "text-over"],
  question: ["bg-sea-tint text-ink", CircleHelp, "text-sea"],
} as const;
export type Tone = keyof typeof tones;
export function Notice({
  tone = "info",
  title,
  children,
  action,
  live,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  live?: boolean;
  className?: string;
}) {
  const [style, Icon, color] = tones[tone];
  return (
    <div
      role={live ? (tone === "error" ? "alert" : "status") : undefined}
      className={cn("flex gap-3 rounded-surface p-4 max-[12rem]:flex-col max-[12rem]:gap-1", style, className)}
    >
      <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", color)} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5 text-ink-2")}>{children}</div>}
        {action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
/** Confirms something that already happened, with a way back. Leaves after 8 seconds, or later while someone is on it.
 *  Undo must also be on the page. */
export function Toast({
  children,
  action,
  onAction,
  onDone,
}: {
  children: string;
  action?: string;
  /** Return true when it already moved focus somewhere useful. */
  onAction?: () => boolean | void;
  onDone: () => void;
}) {
  const [held, setHeld] = useState(false),
    done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => announce(children + "."), [children]);
  useEffect(() => {
    if (held) return;
    const t = setTimeout(() => done.current(), 8000);
    return () => clearTimeout(t);
  }, [held, children]);
  return (
    <div
      data-toast=""
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="no-print fixed inset-x-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md md:bottom-6"
    >
      <div className="st-reveal flex items-center justify-between gap-3 rounded-surface bg-ink py-2 pl-4 pr-2 text-white shadow-float">
        <span className="py-1.5">{children}</span>
        {action && (
          <button
            type="button"
            onClick={() => {
              if (!onAction?.()) focusAnswer();
            }}
            className="min-h-11 shrink-0 rounded-control px-3 font-semibold underline underline-offset-4 hover:bg-white/10 focus-visible:outline-white!"
          >
            {action}
          </button>
        )}
      </div>
    </div>
  );
}
export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="py-10 md:py-14">
      <h2 className="st-title">{title}</h2>
      <p className="st-lead mt-3 max-w-[46ch]">{children}</p>
      {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}
export function Failed({
  title,
  children,
  onRetry,
  retry = "Try again",
  secondary,
}: {
  title: string;
  children: ReactNode;
  onRetry: () => void;
  retry?: string;
  secondary?: ReactNode;
}) {
  return (
    <Notice
      tone="error"
      live
      title={title}
      action={
        <>
          <Button size="sm" onClick={onRetry}>
            {retry}
          </Button>
          {secondary}
        </>
      }
    >
      {children}
    </Notice>
  );
}
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("st-skeleton block", className)} />;
}
export function Disclosure({ summary, children, open }: { summary: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-t border-line last:border-b">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold hover:text-sea [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="size-4 shrink-0 fill-none stroke-current stroke-2 transition-transform group-open:rotate-180"
        >
          <path d="m3 6 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="pb-5 text-ink-2">{children}</div>
    </details>
  );
}
