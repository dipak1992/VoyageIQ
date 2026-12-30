import { usage, type Usage } from "./operations";

// Rate cards must be independently verified for the model, billing tier and observation period.
export type Rates = {
  version: string;
  model: "gpt-5.5";
  usdPerMillion: { input: number; cached: number; output: number };
};
export function priced(row: Usage, card?: Rates) {
  const { input, output, cached } = row;
  if (
    !card?.version ||
    card.model !== row.model ||
    row.provider !== "openai" ||
    input === null ||
    output === null ||
    cached === null ||
    cached > input
  )
    return null;
  const rate = card.usdPerMillion;
  if (![rate.input, rate.cached, rate.output].every((n) => Number.isFinite(n) && n >= 0)) return null;
  const amount = ((input - cached) * rate.input + cached * rate.cached + output * rate.output) / 1e6;
  return Number.isFinite(amount) ? amount : null;
}
export function economics(
  rows: unknown[],
  counts: { completed: number; saved: number; payers: number },
  card?: Rates,
) {
  const unique = [
    ...new Map(
      rows.map((value) => {
        const row = usage.parse(value);
        return [row.request, row];
      }),
    ).values(),
  ];
  const cost = (items: Usage[]) => {
    const values = items.map((row) => priced(row, card));
    return !values.length || values.some((v) => v === null)
      ? null
      : values.reduce<number>((a, n) => a + (n ?? 0), 0);
  };
  const total = cost(unique);
  const per = (denominator: number) => (total === null || !denominator ? null : total / denominator);
  const generations = new Set(unique.filter((r) => r.category === "generation").map((r) => r.operation)).size;
  return {
    requests: unique.length,
    measured: unique.filter((r) => r.input !== null && r.output !== null).length,
    rateVersion: card?.version ?? null,
    estimatedUSD: total,
    perGeneration: per(generations),
    perCompleted: per(counts.completed),
    perSaved: per(counts.saved),
    perPayer: per(counts.payers),
    failedUSD: cost(unique.filter((r) => r.status !== "completed")),
    revisionsUSD: cost(unique.filter((r) => r.category === "revision")),
    avoidedUsage: null,
  };
}
