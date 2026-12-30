"use client";
import Link from "next/link";
import type { ComponentProps } from "react";
import { note } from "@/lib/measurement/browser";

export function PlanningLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} onClick={() => note("planning_cta_selected")} />;
}
