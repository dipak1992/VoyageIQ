"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Stays in view on desktop. A panel taller than the window scrolls up until its end shows, then stays,
 *  so its buttons are never stuck below the edge. In a short window it just scrolls with the page. */
export function Stick({ top, className, children, id }: { top: number; className?: string; children: ReactNode; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const fit = () => {
      const room = window.innerHeight - el.offsetHeight;
      el.style.top = `${Math.min(top, room - 24)}px`;
      el.style.position = room >= top || window.innerHeight >= 700 ? "" : "static";
    };
    const size = new ResizeObserver(fit);
    size.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      size.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [top]);
  return (
    <div ref={ref} id={id} className={cn("min-w-0 lg:sticky", className)} style={{ top }}>
      {children}
    </div>
  );
}
