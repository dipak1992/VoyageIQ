import { Logo as LegacyLogo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

/** Concept A, "Journey S". One continuous route that draws an S: it leaves from an open ring and arrives at the coral point.
 *  Provisional for ST-3A. The production logo file is untouched, and `HorizonMark` below keeps the previous drawing. */
export function Mark({ className = "size-8", tone = "color" }: { className?: string; tone?: "color" | "mono" }) {
  const line = tone === "mono" ? "stroke-current" : "stroke-sea";
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={cn("shrink-0", className)}>
      <path d="M23.6 7.4H12.7a4.3 4.3 0 0 0 0 8.6h6.6a4.3 4.3 0 0 1 0 8.6h-6.7" strokeWidth="4" className={line} />
      <circle cx="8.7" cy="24.6" r="3.1" strokeWidth="2.6" className={line} />
      <circle cx="23.6" cy="7.4" r="4.2" className={tone === "mono" ? "fill-current" : "fill-coral"} />
    </svg>
  );
}
/** The accepted ST-3 mark, kept until the founder approves a logo. */
export function HorizonMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("shrink-0", className)}>
      <circle cx="16" cy="16" r="16" className="fill-sea" />
      <circle cx="22.6" cy="10.2" r="2.7" className="fill-coral" />
      <path d="M5.4 20.6 11 13.2l2.7 3.3L17 11l9.6 9.6z" fill="#fff" />
      <path d="M5.4 23.6h10.4" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <path d="M19.4 23.6h7.2" stroke="#fff" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" strokeDasharray="0.1 3.3" />
    </svg>
  );
}
export function Logo({ className, ai = true, journey = true }: { className?: string; ai?: boolean; journey?:boolean }) {
  if (!journey) return <LegacyLogo size="sm" />;
  return (
    <span className={cn("flex w-fit items-center gap-2", className)}>
      <Mark className="size-[min(1.875rem,44px)] shrink-0" />
      <span className="whitespace-nowrap text-[min(1.3125rem,34px)] font-[640] leading-none tracking-[-0.035em]">
        SnapTrip{ai && <span className="ml-1 hidden xl:inline font-normal tracking-normal text-ink-2">AI</span>}
      </span>
    </span>
  );
}
