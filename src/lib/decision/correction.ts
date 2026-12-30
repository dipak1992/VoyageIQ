import { z } from "zod";
import { categories } from "./categories";
import { calculate } from "./engine";
import { currencies } from "./money";
import type { Snapshot } from "./snapshot";

const category = z.enum(categories);
const edit = z.discriminatedUnion("mode", [
  z.object({ category, mode: z.literal("unknown") }).strict(),
  z.object({ category, mode: z.literal("exclude") }).strict(),
  z.object({ category, mode: z.literal("total"), price: z.number().nonnegative(),
    paid: z.number().nonnegative(), currency: z.enum(currencies) }).strict(),
]);
export const correction = z.object({
  budget: z.number().positive(), rooms: z.number().int().min(1).max(20).optional(),
  confirm: z.boolean(), edits: z.array(edit).max(categories.length),
}).strict();
export type ExpenseEdit = z.infer<typeof edit>;

// Both the local preview and server use the persisted route and its original rate evidence.
export function correctCosts(saved: Snapshot, raw: unknown): Snapshot {
  const patch = correction.parse(raw);
  const { input, decision: before } = saved;
  const details = { ...input.details };
  const changed = new Set(patch.edits.map(e => e.category));
  if (changed.size !== patch.edits.length) throw Error("Duplicate cost");
  for (const e of patch.edits) {
    if (details.locked?.includes(e.category) || (e.category === "flights" && before.scope === "land"))
      throw Error("Protected expense");
    details.costs = details.costs?.filter(c => c.category !== e.category);
    details.excluded = details.excluded?.filter(c => c !== e.category);
    details.unknown = details.unknown?.filter(c => c !== e.category);
    if (e.mode === "exclude") {
      details.excluded = [...(details.excluded ?? []), e.category];
      details.included = details.included?.filter(c => c !== e.category);
    } else {
      if (details.included && !details.included.includes(e.category)) details.included = [...details.included, e.category];
      if (e.mode === "unknown") details.unknown = [...(details.unknown ?? []), e.category];
      else details.costs = [...(details.costs ?? []), { category:e.category, price:e.price, paid:e.paid,
        currency:e.currency, unit:"trip" }];
    }
  }
  if (patch.rooms !== undefined && patch.rooms !== before.party.rooms &&
      (details.locked?.includes("accommodation") ||
       before.lines.some(c => details.locked?.includes(c.category) && ["room","room-night"].includes(c.unit))))
    throw Error("Cannot change rooms for a protected booking");
  details.rooms = patch.rooms ?? details.rooms;
  if (patch.confirm) details.sources = {...details.sources, budget:"confirmed", currency:"confirmed", rooms:"confirmed"};
  if (patch.confirm) details.confirmed = true;
  const revised = {...input, budget: patch.budget, details};
  const fare = before.lines.find(l => l.source === "provider" && l.category === "flights");
  const decision = calculate(revised, before.allocations.map(a => ({...a, daysAllocated:a.days})),
    before.lines.flatMap(l => l.rate ? [l.rate] : []), () => fare?.original && fare.asOf
      ? {range:fare.original, currency:fare.currency, provider:fare.explanation, asOf:fare.asOf} : null);
  decision.feasibility = before.feasibility;
  return {input:revised,decision};
}
