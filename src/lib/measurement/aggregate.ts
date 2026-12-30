import { z } from "zod";

// Private export shape only. No connector, user dimension, raw rows or free text.
const period = z
  .object({ start: z.iso.date(), endExclusive: z.iso.date() })
  .strict()
  .refine((p) => p.start < p.endExclusive);
export const metricUnits = {
  meaningful_travelers: "people",
  eligible_landings: "sessions",
  qualified_search: "sessions",
  decision_completion: "ratio",
  day_7_return: "ratio",
  purchases: "transactions",
  refunds: "transactions",
  fulfilled_usd: "usd_minor",
  ai_estimate_usd: "usd",
  generation_p95: "ms",
} as const;
export const aggregate = z
  .object({
    v: z.literal(1),
    period,
    comparison: period.nullable(),
    timezone: z.literal("UTC"),
    metric: z.enum(Object.keys(metricUnits) as (keyof typeof metricUnits)[]),
    value: z.number().nonnegative().nullable(),
    unit: z.enum(["people", "sessions", "ratio", "transactions", "usd_minor", "usd", "ms"]),
    source: z.enum(["behavior", "ledger", "operations", "search", "provider_invoice"]),
    evidence: z.enum(["SYNTHETIC", "MEASURED", "UNAVAILABLE", "ESTIMATED", "UNVERIFIED"]),
    through: z.iso.date().nullable(),
    coverage: z.enum(["fixture", "consenting_only", "partial", "reconciled", "unknown"]),
    limitations: z.array(
      z.enum([
        "tab_scope",
        "missing_source",
        "immature",
        "unreconciled",
        "cost_unknown",
        "test_only",
        "suppressed",
      ]),
    ),
  })
  .strict()
  .refine(
    (r) =>
      metricUnits[r.metric] === r.unit &&
      (r.evidence === "SYNTHETIC") === (r.coverage === "fixture") &&
      (r.evidence !== "SYNTHETIC" || r.limitations.includes("test_only")) &&
      (r.value === null
        ? ["UNAVAILABLE", "UNVERIFIED"].includes(r.evidence)
        : !["UNAVAILABLE", "UNVERIFIED"].includes(r.evidence) &&
          !!r.through &&
          (r.unit !== "ratio" || r.value <= 1) &&
          (["ratio", "usd"].includes(r.unit) || Number.isSafeInteger(r.value))) &&
      (!r.comparison || r.comparison.endExclusive <= r.period.start),
  );
export type Aggregate = z.infer<typeof aggregate>;
