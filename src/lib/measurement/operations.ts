import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";

const category = z.enum(["generation", "revision", "photo", "link", "inspiration", "chat"]);
const count = z.number().int().nonnegative().safe().nullable();
const base = z.object({
  v: z.literal(1),
  source: z.literal("local_synthetic"),
  category,
  operation: z.string().uuid(),
  attempt: z.number().int().nonnegative(),
  ms: z.number().int().nonnegative(),
});
export const usage = base
  .extend({
    provider: z.enum(["openai", "google_vision"]),
    model: z.enum(["gpt-5.5", "other", "vision"]),
    input: count,
    output: count,
    cached: count,
    maximum: count,
    status: z.enum(["completed", "failed", "timeout"]),
    request: z.string().uuid(),
    cache: z.enum(["hit", "miss", "unknown"]),
  })
  .strict();
export type Usage = z.infer<typeof usage>;
const signal = base
  .extend({
    name: z.enum([
      "generation_started",
      "generation_completed",
      "generation_failed",
      "provider_timeout",
      "persistence_failed",
      "operation_recovered",
    ]),
  })
  .strict();
export type Signal = z.infer<typeof signal>;
type Scope = {
  operation: string;
  attempt: number;
  category: Usage["category"];
  start: number;
  allowed: () => boolean;
  write: (row: Usage | Signal) => unknown;
};
const storage = new AsyncLocalStorage<Scope>();

// Only an explicitly consenting test runner supplies a collector. No route can switch this on.
export function localRun<T>(scope: Omit<Scope, "start">, task: () => Promise<T>) {
  if (process.env.NODE_ENV === "production" || process.env.ST1D_FIXTURE_ONLY !== "1") return task();
  return storage.run({ ...scope, start: performance.now() }, task);
}
function emit(fields: object, started?: number) {
  try {
    const context = storage.getStore();
    if (!context?.allowed()) return;
    const row = z
      .union([signal, usage])
      .parse({
        v: 1,
        source: "local_synthetic",
        operation: context.operation,
        category: context.category,
        attempt: context.attempt,
        ms: Math.round(performance.now() - (started ?? context.start)),
        ...fields,
      });
    void Promise.resolve(context.write(row)).catch(() => {});
  } catch {
    /* A failed optional observer never controls application behavior. */
  }
}
export function reliability(name: Signal["name"]) {
  emit({ name });
}

type ResponseStats = {
  status?: string | null;
  model?: string;
  usage?: {
    input_tokens: number;
    output_tokens: number;
    input_tokens_details?: { cached_tokens?: number };
  };
};
export async function measured<T extends ResponseStats>(
  maximum: number | null,
  request: () => Promise<T>,
  provider: Usage["provider"] = "openai",
) {
  if (!storage.getStore() && process.env.SNAPTRIP_ENV !== "staging") return request();
  const start = performance.now();
  let response: T | undefined;
  let status: Usage["status"] = "failed";
  try {
    response = await request();
    if (response.status === "completed") status = "completed";
    return response;
  } catch (e) {
    if (e instanceof Error && ["TimeoutError", "APIConnectionTimeoutError"].includes(e.name)) {
      status = "timeout";
      reliability("provider_timeout");
    }
    throw e;
  } finally {
    try {
      const counts = response?.usage;
      if (process.env.SNAPTRIP_ENV === "staging") {
        const numeric = (n: unknown) => Number.isSafeInteger(n) ? n : null;
        console.info(JSON.stringify({ event: "provider_usage", provider, status,
          ms: Math.round(performance.now() - start), input: numeric(counts?.input_tokens),
          output: numeric(counts?.output_tokens), cached: numeric(counts?.input_tokens_details?.cached_tokens) }));
      }
      const cached = counts?.input_tokens_details?.cached_tokens ?? null;
      emit(
        {
          provider,
          model:
            provider === "google_vision" ? "vision" : response?.model === "gpt-5.5" ? "gpt-5.5" : "other",
          input: counts?.input_tokens ?? null,
          output: counts?.output_tokens ?? null,
          cached,
          maximum,
          status,
          request: crypto.randomUUID(),
          cache: cached === null ? "unknown" : cached > 0 ? "hit" : "miss",
        },
        start,
      );
    } catch {}
  }
}
