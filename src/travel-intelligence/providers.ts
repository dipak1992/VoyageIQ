// Contracts for future providers. Nothing here is connected to one, reads a key or opens a connection.
import { z } from "zod";
import { categories } from "@/lib/decision/categories";
import { currencies } from "@/lib/decision/money";
import type { PriceEvidence } from "./contracts";
import { country, sameTown } from "./geography";
import { privateFields } from "./privacy";
import { parseLabel } from "./time";

export const capabilities = ["flight_pricing", "accommodation_pricing", "ground_transport", "currency_conversion", "place_verification",
  "opening_hours", "routing", "weather", "itinerary_candidates"] as const;
export type Capability = typeof capabilities[number];

/** Broad needs only. A customer's own words can hold a name or a diagnosis, so they never leave the app. */
export const accessNeeds = ["wheelchair", "step_free", "stroller", "limited_walking", "hearing", "vision"] as const;
const day = z.string().regex(/^\d{4}-\d\d-\d\d$/).refine(s => !!parseLabel(s), "Not a real date"), stamp = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/).refine(s => Number.isFinite(Date.parse(s)));
const label = z.string().trim().min(1).max(120).refine(s => !/[\p{Cc}\p{Cf}]/u.test(s), "Control characters");
const currency = z.enum(currencies), minor = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const range = z.object({ low: minor, high: minor }).strict().refine(r => r.low <= r.high, "Reversed range");
const minutes = z.number().int().min(0).max(60 * 24 * 7);
const point = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).strict();
const party = z.object({ adults: z.number().int().min(1).max(20), childAges: z.array(z.number().int().min(0).max(17)).max(19), infants: z.number().int().min(0).max(19) }).strict();
const mode = z.enum(["flight", "train", "bus", "car", "ferry", "walk", "transit"]);
const meta = z.object({ provider: label, observedAt: stamp, expiresAt: stamp.optional(), assumptions: z.array(label).max(20).default([]) }).strict()
  .refine(m => !m.expiresAt || Date.parse(m.expiresAt) > Date.parse(m.observedAt), "Expires before it was observed");

/** Requests hold the least a provider needs: towns, dates, ages and counts. Never names, contacts, notes or references. */
export const requests = {
  flight_pricing: z.object({ from: label, to: label, departOn: day, returnOn: day.optional(), party, cabin: label, currency }).strict().refine(r => !r.returnOn || r.returnOn >= r.departOn, "Dates reversed"),
  accommodation_pricing: z.object({ place: label, checkIn: day, checkOut: day, rooms: z.number().int().min(1).max(20), party, currency }).strict().refine(r => r.checkIn < r.checkOut, "Dates reversed"),
  ground_transport: z.object({ from: label, to: label, on: day, party, currency }).strict(),
  currency_conversion: z.object({ from: currency, to: currency }).strict(),
  place_verification: z.object({ query: label, place: label, country: label }).strict(),
  opening_hours: z.object({ placeId: label, on: day }).strict(),
  routing: z.object({ from: point, to: point, mode, departAt: stamp.optional() }).strict(),
  weather: z.object({ place: label, from: day, to: day }).strict().refine(r => r.from <= r.to, "Dates reversed"),
  itinerary_candidates: z.object({ tripId: label, stops: z.array(z.object({ id: label, name: label, country: label, days: z.array(z.number().int().positive()).min(1).max(60) }).strict()).min(1).max(10),
    pace: z.enum(["relaxed", "moderate", "packed"]), childAges: z.array(z.number().int().min(0).max(17)).max(19), needs: z.array(z.enum(accessNeeds)).max(accessNeeds.length),
    /** Busy times only. No label or reference. */
    busy: z.array(z.object({ day: z.number().int().positive(), start: minutes, end: minutes }).strict()).max(100),
    feedback: z.array(z.object({ code: label, affected: z.array(label).max(50) }).strict()).max(100) }).strict(),
} satisfies Record<Capability, z.ZodType>;
/** `total` always covers the whole requested party and period, in minor units of `currency`. */
const quote = z.object({ total: range, currency, taxesIncluded: z.boolean(), available: z.boolean().optional() }).strict();
export const responses = {
  flight_pricing: quote.extend({ durationMinutes: minutes.optional() }).strict(),
  accommodation_pricing: quote.extend({ maxGuestsPerRoom: z.number().int().min(1).max(30).optional(), changeTerms: label.optional() }).strict(),
  ground_transport: quote.extend({ mode, durationMinutes: minutes.optional() }).strict(),
  currency_conversion: z.object({ value: z.string().regex(/^\d{1,9}(\.\d{1,12})?$/).refine(v => Number(v) > 0) }).strict(),
  place_verification: z.object({ placeId: label, name: label, city: label, country: label, coordinates: point.optional() }).strict(),
  opening_hours: z.object({ closed: z.boolean(), periods: z.array(z.object({ open: z.number().int().min(0).max(1439), close: z.number().int().min(0).max(1440) }).strict()).max(6) }).strict().refine(h => h.closed === !h.periods.length, "Closed and open at once"),
  /** Route length and time. A straight line is geography.ts, and is never returned here. */
  routing: z.object({ meters: z.number().int().nonnegative(), durationMinutes: minutes, mode }).strict(),
  weather: z.object({ days: z.array(z.object({ on: day, minC: z.number().min(-90).max(60), maxC: z.number().min(-90).max(60), precipitationChance: z.number().min(0).max(1).optional() }).strict().refine(d => d.minC <= d.maxC, "Reversed range")).max(60), kind: z.enum(["forecast", "climate_average"]) }).strict(),
  itinerary_candidates: z.unknown(),
} satisfies Record<Capability, z.ZodType>;
export type RequestOf<C extends Capability> = z.output<(typeof requests)[C]>;
export type ResponseOf<C extends Capability> = z.output<(typeof responses)[C]>;

export type ProviderErrorCode = "not_configured" | "invalid_request" | "private_data" | "budget_exhausted" | "timeout" | "cancelled" | "unavailable" | "rate_limited" | "no_result" | "invalid_response";
export class ProviderFailure extends Error {
  constructor(readonly code: Extract<ProviderErrorCode, "unavailable" | "rate_limited" | "no_result">) { super(code); }
}
export type ProviderMeta = z.output<typeof meta>;
export type ProviderResult<C extends Capability> = { ok: true; value: ResponseOf<C>; meta: ProviderMeta; attempts: number } | { ok: false; error: ProviderErrorCode; attempts: number };
export type Provider<C extends Capability> = {
  capability: C;
  /** Highest charge for one attempt, in millionths of a US dollar. */
  maxCostMicros: number;
  /** Must stop work when the signal aborts. Returns untrusted data as { value, meta }. */
  call: (request: RequestOf<C>, signal: AbortSignal) => Promise<unknown>;
};
/** Waits without this module owning a clock. Must reject or resolve early when the signal aborts. */
export type Timer = (ms: number, signal: AbortSignal) => Promise<void>;

/* ── Cost control ─────────────────────────────────────────── */
export type Ledger = { reserve: (c: Capability, micros: number) => boolean; report: () => { limitMicros: number; reservedMicros: number; calls: Partial<Record<Capability, number>> } };
/** Reserves the highest cost before each attempt and never refunds it, so a failure cannot hide a charge. The default limit is zero. */
export function createLedger(limitMicros = 0, maxCalls: Partial<Record<Capability, number>> = {}): Ledger {
  if (!Number.isSafeInteger(limitMicros) || limitMicros < 0) throw Error("Invalid cost limit");
  let reserved = 0;
  const calls: Partial<Record<Capability, number>> = {};
  return {
    reserve(c, micros) {
      const next = (calls[c] ?? 0) + 1;
      if (!Number.isSafeInteger(micros) || micros < 0 || reserved + micros > limitMicros || next > (maxCalls[c] ?? Infinity)) return false;
      reserved += micros; calls[c] = next;
      return true;
    },
    report: () => ({ limitMicros, reservedMicros: reserved, calls: { ...calls } }),
  };
}

/** An answer to a different question is not an answer. */
function answers(c: Capability, request: Record<string, unknown>, value: unknown) {
  const v = value as Record<string, unknown>;
  if (c === "flight_pricing" || c === "accommodation_pricing" || c === "ground_transport") return v.currency === request.currency;
  if (c === "place_verification") return country(v.country as string) === country(request.country as string) && sameTown(v.city as string, request.place as string, request.country as string);
  if (c === "routing") return v.mode === request.mode;
  if (c === "weather") { const on = (v.days as { on: string }[]).map(d => d.on); return on.length > 0 && new Set(on).size === on.length && on.every(d => d >= (request.from as string) && d <= (request.to as string)); }
  return true;
}

export type CallOptions = { ledger: Ledger; timer: Timer; timeoutMs: number; maxAttempts?: number; signal?: AbortSignal };
export const MAX_ATTEMPTS = 3;
/** Anything but a whole number means one attempt. */
export const attemptLimit = (n: number | undefined, usual: number) => n === undefined ? usual : Number.isInteger(n) ? Math.min(MAX_ATTEMPTS, Math.max(1, n)) : 1;
/** Always returns a result. A failure carries no value, so the caller keeps its incomplete state. */
export async function callProvider<C extends Capability>(capability: C, provider: Provider<C> | undefined, request: RequestOf<C>, o: CallOptions): Promise<ProviderResult<C>> {
  const fail = (error: ProviderErrorCode, attempts = 0) => ({ ok: false as const, error, attempts });
  if (!provider || provider.capability !== capability) return fail("not_configured");
  const parsed = requests[capability].safeParse(request);
  if (!parsed.success) return fail("invalid_request");
  // Stop and place names are expected, so only unexpected fields and private values count.
  if (privateFields(parsed.data).some(f => !/^stops\.\d+\.name: field$/.test(f))) return fail("private_data");
  const limit = attemptLimit(o.maxAttempts, 1);
  for (let attempt = 1; ; attempt++) {
    if (o.signal?.aborted) return fail("cancelled", attempt - 1);
    if (!o.ledger.reserve(capability, provider.maxCostMicros)) return fail("budget_exhausted", attempt - 1);
    const control = new AbortController(), late = Symbol("late"), cancelled = Symbol("cancelled");
    let end: (s: symbol) => void = () => {};
    const ended = new Promise<symbol>(done => { end = done; }), stop = () => { control.abort(); end(cancelled); };
    o.signal?.addEventListener("abort", stop, { once: true });
    let error: ProviderErrorCode;
    try {
      // The timer starts first, so a broken timer never leaves a paid call running unwatched.
      const wait = o.timer(o.timeoutMs, control.signal).then(() => late);
      // The timer may reject once it is stopped. Nobody is listening by then when the call itself throws.
      wait.catch(() => {});
      const work = provider.call(parsed.data as RequestOf<C>, control.signal);
      const raw = await Promise.race([work, wait, ended]);
      if (raw === cancelled || o.signal?.aborted) return fail("cancelled", attempt);
      if (raw === late) error = "timeout";
      else {
        // Reading hostile data can throw. That is a bad answer, not a reason to pay for another.
        const read = () => { try { const body = z.object({ value: z.unknown(), meta }).strict().safeParse(raw); return { body, value: body.success ? responses[capability].safeParse(body.data.value) : undefined }; } catch { return null; } };
        const got = read(), body = got?.body, value = got?.value;
        if (body?.success && value?.success && answers(capability, parsed.data as Record<string, unknown>, value.data)) return { ok: true, value: value.data as ResponseOf<C>, meta: body.data.meta, attempts: attempt };
        // A malformed answer will not improve by asking again at the same price.
        return fail("invalid_response", attempt);
      }
    } catch (e) {
      if (o.signal?.aborted) return fail("cancelled", attempt);
      error = e instanceof ProviderFailure ? e.code : "unavailable";
    } finally { control.abort(); o.signal?.removeEventListener("abort", stop); }
    if (error === "no_result" || attempt >= limit) return fail(error, attempt);
  }
}

/** Turns a price answer into evidence, or null when the provider says it is not available. Expiry is only what the provider stated. */
export function quoteEvidence(id: string, category: (typeof categories)[number], value: z.output<typeof quote>, m: ProviderMeta,
  forTrip: { travelDates: { from: string; to: string }; party: { travelers: number; rooms?: number }; places?: string[] }): PriceEvidence | null {
  if (value.available === false) return null;
  return { id, category, source: "provider_quote", reference: m.provider, observedOn: m.observedAt.slice(0, 10), expiresAt: m.expiresAt, currency: value.currency, amount: { ...value.total },
    travelDates: forTrip.travelDates, party: forTrip.party, ...(forTrip.places ? { places: forTrip.places } : {}), verification: "unverified",
    assumptions: [...m.assumptions, ...(value.taxesIncluded ? [] : ["Taxes are not included."]), ...(value.available ? [] : ["Availability is not confirmed."])] };
}
