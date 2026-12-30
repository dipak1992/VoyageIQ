import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonStyle = cva(
  "inline-flex items-center justify-center gap-2 rounded-control text-center font-semibold leading-tight transition-[background-color,color,border-color,transform] duration-150 active:translate-y-px [&[disabled]]:pointer-events-none [&[disabled]]:opacity-55 aria-disabled:opacity-55 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      kind: {
        primary: "border border-transparent bg-sea text-on-sea hover:bg-sea-deep",
        secondary: "border border-line-strong bg-surface text-ink hover:border-ink hover:bg-sunk",
        quiet: "border border-transparent bg-sea-tint text-sea-deep hover:bg-[#d3e6e6]",
        text: "text-sea underline decoration-1 underline-offset-4 hover:text-sea-deep hover:decoration-2",
        danger: "border border-transparent bg-over text-white hover:brightness-90",
      },
      size: { md: "min-h-12 px-5 py-2.5", sm: "min-h-11 px-4 py-2 text-[0.9375rem]", inline: "min-h-6 py-0" },
      full: { true: "w-full", false: "" },
    },
    compoundVariants: [{ kind: "text", size: ["md", "sm"], className: "px-0" }],
    defaultVariants: { kind: "primary", size: "md", full: false },
  },
);
type Style = VariantProps<typeof buttonStyle>;

export function Button({
  kind,
  size,
  full,
  className,
  busy,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & Style & { busy?: string }) {
  return (
    <button
      type="button"
      {...rest}
      aria-busy={!!busy || undefined}
      // Not `disabled`, which would throw keyboard focus back to the top of the page.
      aria-disabled={!!busy || undefined}
      onClick={busy ? e => e.preventDefault() : rest.onClick}
      className={cn(buttonStyle({ kind, size, full }), className)}
    >
      {busy ? (
        <>
          <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
          {busy}
        </>
      ) : (
        children
      )}
    </button>
  );
}
export function ButtonLink({ kind, size, full, className, ...rest }: ComponentProps<typeof Link> & Style) {
  return <Link {...rest} className={cn(buttonStyle({ kind, size, full }), className)} />;
}
export function IconButton({
  label,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-control text-ink-2 transition-colors hover:bg-sunk hover:text-ink [&_svg]:size-5",
        className,
      )}
    >
      {children}
    </button>
  );
}
