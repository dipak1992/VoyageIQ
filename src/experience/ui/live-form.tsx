"use client";
import { useSyncExternalStore, type ComponentProps, type FormEvent, type Ref } from "react";
import { cn } from "@/lib/utils";

const none = () => () => {};
const useHydrated = () =>
  useSyncExternalStore(
    none,
    () => true,
    () => false,
  );
/** A form that only accepts input once the page can keep it. On a slow connection, text typed
 *  before the page is interactive would otherwise be lost, or sent as a plain page reload. */
export function LiveForm({
  onSubmit,
  className,
  children,
  ref,
  ...rest
}: Omit<ComponentProps<"form">, "onSubmit" | "ref"> & { onSubmit: () => void; ref?: Ref<HTMLFormElement> }) {
  const live = useHydrated();
  return (
    <form
      ref={ref}
      noValidate
      {...rest}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <fieldset disabled={!live} className={cn("min-w-0", className)}>
        {children}
      </fieldset>
    </form>
  );
}
