// Who takes part in what. The engine does not plan for separate parts of a group. It only avoids false certainty about them.
import type { Party } from "./contracts";

/** "unknown" means the plan does not say clearly enough who is going. */
export type Company = "same" | "apart" | "unknown";
export function together(party: Party, a?: string[], b?: string[]): Company {
  if (!a && !b && !party.split) return "same";
  const ids = new Set(party.members?.map(m => m.id)), everyone = [...ids];
  const people = (who?: string[]) => who ? who.length && who.every(id => ids.has(id)) ? who : null : party.split ? null : everyone;
  const x = people(a), y = people(b);
  // An empty list, or an id nobody has, is not an answer.
  if (!x || !y || !ids.size) return "unknown";
  return x.some(id => y.includes(id)) ? "same" : "apart";
}
