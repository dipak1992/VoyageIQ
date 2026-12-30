import { z } from "zod";
import paths from "./public.json";

export const browserNames = [
  "tool_opened","tool_started","tool_completed","tool_sample","tool_missing","tool_corrected",
  "tool_compared","tool_handoff","tool_authenticated","tool_saved",
  "eligible_landing_viewed",
  "destination_guide_viewed",
  "article_viewed",
  "nepal_guide_viewed",
  "planning_cta_selected",
  "planning_started",
  "input_method_selected",
  "text_input_submitted",
  "photo_upload_started",
  "photo_analysis_completed",
  "photo_analysis_failed",
  "destination_confirmed",
  "traveler_details_confirmed",
  "budget_confirmed",
  "decision_requested",
  "decision_rendered",
  "decision_failed",
  "decision_incomplete",
  "budget_verdict_presented",
  "decision_corrected",
  "expense_confirmation_started",
  "expense_confirmed",
  "alternative_requested",
  "alternative_previewed",
  "alternative_applied",
  "alternative_rejected",
  "adjustment_undone",
  "save_requested",
  "trip_saved",
  "trip_save_failed",
  "signup_started",
  "signup_completed",
  "login_return_completed",
  "trip_reopened",
  "share_created",
  "shared_trip_opened",
  "pricing_viewed",
  "product_selected",
  "checkout_started",
  "checkout_canceled",
  "fulfillment_pending",
] as const;
export const derivedNames = ["planning_abandoned", "trip_reopened_another_day"] as const;
export const serverNames = [
  "purchase_confirmed",
  "entitlement_granted",
  "refund_confirmed",
  "entitlement_reconciliation_required",
  "generation_started",
  "generation_completed",
  "generation_failed",
  "provider_timeout",
  "persistence_failed",
  "operation_recovered",
] as const;
export const stagedNames = ["example_started"] as const;
export const products = [
  "per_trip",
  "first_trip",
  "premium_trip",
  "trip_pack",
  "pro_monthly",
  "pro_yearly",
] as const;
export type Name = (typeof browserNames)[number];
const methods = ["text", "photo", "link"] as const;
export type Method = (typeof methods)[number];
const opaque = z.string().regex(/^[0-9a-f]{64}$/);
const page = z.enum(["/plan/[country]", "/snap-trip", ...paths]);
const verdict = z.enum(["OVER_BUDGET", "TIGHT", "WITHIN_BUDGET", "INCOMPLETE"]);
export const observation = z
  .object({
    v: z.literal(1),
    source: z.literal("local_synthetic"),
    name: z.enum(browserNames),
    time: z.number().int().min(0).max(8640000000000000),
    session: z.string().uuid(),
    person: opaque,
    member: z.boolean(),
    device: z.enum(["mobile", "desktop"]),
    tool: z.enum(["trip","family","daily","split","savings"]).optional(),
    example: z.boolean().optional(),
    page: page.optional(),
    channel: z.enum(["search", "external", "internal", "unknown"]).optional(),
    method: z.enum(methods).optional(),
    decision: opaque.optional(),
    action: opaque.optional(),
    verdict: verdict.optional(),
    incomplete: z.boolean().optional(),
    product: z.enum(products).optional(),
    failure: z.enum(["timeout", "rejected", "unavailable"]).optional(),
  })
  .strict()
  .superRefine((row, ctx) => {
    const required = (ok: boolean) => {
      if (!ok) ctx.addIssue({ code: "custom", message: "Invalid event dimensions" });
    };
    required(row.name.startsWith("tool_") === !!row.tool);
    required(!!row.tool === (row.example !== undefined));
    const view = [
      "eligible_landing_viewed",
      "destination_guide_viewed",
      "article_viewed",
      "nepal_guide_viewed",
    ].includes(row.name);
    required(view === !!row.page);
    required((row.name === "eligible_landing_viewed") === !!row.channel);
    required(
      ["product_selected", "checkout_started", "fulfillment_pending"].includes(row.name) === !!row.product,
    );
    required(
      ["decision_rendered", "budget_verdict_presented"].includes(row.name) ===
        (!!row.verdict && row.incomplete !== undefined),
    );
    required(!!row.verdict === (row.incomplete !== undefined));
    required(row.name.endsWith("_failed") === !!row.failure);
    required(
      [
        "decision_rendered",
        "decision_incomplete",
        "budget_verdict_presented",
        "alternative_requested",
        "alternative_previewed",
        "alternative_applied",
        "alternative_rejected",
        "adjustment_undone",
        "save_requested",
        "trip_saved",
        "trip_save_failed",
        "trip_reopened",
        "decision_corrected",
        "share_created",
      ].includes(row.name) === !!row.decision,
    );
    if (row.decision) required(row.member);
    if (["decision_rendered", "decision_requested", "decision_failed"].includes(row.name))
      required(!!row.action);
  });
export type Observation = z.infer<typeof observation>;
export type Dimensions = Pick<
  Observation,
  "method" | "channel" | "verdict" | "incomplete" | "product" | "failure" | "page" | "tool" | "example"
>;

export {landing,segment,referrer} from "./landing";

// Refreshes and remounts share an identity. Separate customer actions use distinct opaque keys.
export function identity(row: Observation) {
  if(row.tool) return [row.session,row.name,row.tool,row.example].join(":");
  if (row.name === "eligible_landing_viewed") return row.session + ":landing";
  if (
    ["decision_rendered", "decision_incomplete", "budget_verdict_presented", "trip_saved"].includes(row.name)
  )
    return [row.person, row.decision, row.name].join(":");
  return [row.session, row.name, row.decision, row.action, row.product, row.method, row.page].join(":");
}
