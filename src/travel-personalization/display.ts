// What a screen or a log may contain. It is built from a list of allowed fields, so a new internal field never slips out.
import type { PreferenceAssessment } from "./contracts";

export type PersonalDisplay = {
  headline: string;
  findings: { kind: "conflict" | "possible" | "unknown" | "wish"; text: string; impact: string }[];
  question: { prompt: string; reason: string } | null;
  suggestions: { text: string; stillToConfirm: string[] }[];
  /** Always shown with the result. */
  limits: string[];
};
const headlines: Record<PreferenceAssessment["status"], string> = {
  invalid_input: "We couldn't check this trip against your requests.", held: "One thing has to be settled before we can check your requests.", conflict: "Something in your trip clashes.", possible_conflict: "Something in your trip may clash.",
  needs_information: "One detail is missing.", preference_unmet: "We found no clash in the parts we could check, but not every wish is met.", no_conflict_in_checked_parts: "We found no clash in the parts we could check.", not_checked: "There is nothing to check yet.",
};
const kinds = { confirmed_conflict: "conflict", potential_conflict: "possible", missing_information: "unknown", soft_preference: "wish", verified: "unknown" } as const;
/** Plain text. The caller must still escape it. Ids, travelers, ages, needs, evidence and booking details stay behind. */
export function display(a: PreferenceAssessment): PersonalDisplay {
  const open = a.upstream.connections !== "checked" ? ["Not every connection could be checked."] : [], money = a.upstream.disputedCosts ? ["Some costs are still in dispute."] : [];
  return { headline: headlines[a.status], findings: a.issues.map(i => ({ kind: kinds[i.class], text: i.text, impact: i.impact })), question: a.nextQuestion && { prompt: a.nextQuestion.prompt, reason: a.nextQuestion.reason }, suggestions: a.suggestions.map(s => ({ text: s.text, stillToConfirm: s.stillToConfirm })),
    limits: [...open, ...money, "This doesn't check safety, medical needs or whether places are available."] };
}
/** One line for a log: the version, the status and counts. No id, place, time, request or traveler. */
export function logLine(a: PreferenceAssessment): string {
  const n = (k: string) => a.issues.filter(i => i.class === k).length;
  return `${a.version} status=${a.status} conflicts=${n("confirmed_conflict")} possible=${n("potential_conflict")} unknown=${n("missing_information")} wishes=${n("soft_preference")} suggestions=${a.suggestions.length} withheld=${a.withheld.length} question=${a.nextQuestion?.from ?? "none"}`;
}
