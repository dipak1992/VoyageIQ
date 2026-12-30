// What may leave the server. The full assessment holds traveler ids and record ids, so it stays internal.
import { ASSESSMENT_VERSION, routeCodes } from "./contracts";
import { said } from "./clock";
import type { Finding, RouteAssessment } from "./contracts";

export type DisplayFinding = { code: Finding["code"]; kind: Finding["kind"]; text: string; question?: string; minutes?: { min: number; max: number }; times?: { what: string; local: string }[]; /** How many listed travelers this touches. Never which ones. */ travelers?: number };
export type DisplayResult = { status: RouteAssessment["status"]; headline: string; findings: DisplayFinding[]; nextQuestion: string | null; checked: { items: number; of: number } };
const headlines: Record<RouteAssessment["status"], string> = {
  invalid_input: "We couldn't read this route.", conflict: "Part of this route does not work with the times given.", possible_conflict: "Part of this route may not work.", unsupported: "We can't check all of this route.",
  needs_information: "We need more details to check this route.", not_checked: "This route has not been checked.", no_conflict_in_verified_segments: "We found no conflict in the parts we could check.",
};
/** Only the documented codes and aggregate sizes may reach the logging boundary. */
export function readable(a: RouteAssessment): boolean {
  try {
    if (!a || a.version !== ASSESSMENT_VERSION || !Object.hasOwn(headlines,a.status) ||
        !["used","absent","partly_used","rejected"].includes(a.routeEvidence.state) ||
        ![a.items,a.legs,a.withhold,a.evidenceUsed,a.coverage.checks].every(Array.isArray) ||
        ![a.coverage.items.total,a.coverage.legs.total].every(n => Number.isSafeInteger(n) && n >= 0)) return false;
    if (typeof a.status !== "string" || typeof a.tripId !== "string" ||
        (a.nextQuestion !== null && typeof a.nextQuestion?.text !== "string") ||
        Object.values(a.coverage.items).some(n=>!Number.isSafeInteger(n)||n<0)) return false;
    const groups = [a.conflicts,a.possible,a.questions,a.unsupported];
    return groups.every(g => Array.isArray(g) && g.every(f => routeCodes.includes(f.code) &&
      ["confirmed_conflict","possible_conflict","missing_information","unsupported"].includes(f.kind) &&
      (f.minutes === undefined || (f.minutes && Object.keys(f.minutes).every(k=>k==="min"||k==="max") &&
        Number.isFinite(f.minutes.min) && Number.isFinite(f.minutes.max) && f.minutes.min<=f.minutes.max)) &&
      (f.question===undefined || typeof f.question==="string") &&
      (f.times===undefined || (Array.isArray(f.times) && f.times.every(t=>typeof t.what==="string" && typeof t.at.local==="string"))) &&
      typeof f.text === "string" && typeof f.id === "string" && [f.legs,f.stops,f.items,f.members].every(Array.isArray)));
  } catch { return false; }
}
/** Place names come from the plan, so the page must still escape every text. */
export function display(a: RouteAssessment): DisplayResult {
  const invalid: DisplayResult = { status:"invalid_input", headline:headlines.invalid_input, nextQuestion:null, checked:{items:0,of:0}, findings:[] };
  if (!readable(a)) return invalid;
  try {
  // While a restricted place is open, only that is shown.
  const held = a.unsupported.filter(f => f.code === "RESTRICTED_PLACE"), all = held.length ? held : [...a.conflicts, ...a.possible, ...a.unsupported, ...a.questions];
  return { status: held.length ? "unsupported" : a.status, headline: headlines[held.length ? "unsupported" : a.status], nextQuestion: held.length ? null : a.nextQuestion?.text ?? null,
    checked: { items: a.coverage.items.confirmed_conflict + a.coverage.items.possible_conflict + a.coverage.items.conditional + a.coverage.items.clear, of: a.coverage.items.total },
    findings: all.map(f => ({ code: f.code, kind: f.kind, text: f.text, ...(f.question ? { question: f.question } : {}), ...(f.minutes ? { minutes: { min:f.minutes.min, max:f.minutes.max } } : {}), ...(f.times ? { times: f.times.map(t => ({ what: t.what, local: said(t.at) })) } : {}), ...(f.members.length ? { travelers: f.members.length } : {}) })) };
  } catch { return invalid; }
}
/** Safe to log: codes and counts only. */
export function logLine(a: RouteAssessment): string {
  if (!readable(a)) return JSON.stringify({version:ASSESSMENT_VERSION,status:"invalid_input",codes:{}});
  const count = new Map<string, number>();
  for (const f of [...a.conflicts, ...a.possible, ...a.unsupported, ...a.questions]) count.set(f.kind + "/" + f.code, (count.get(f.kind + "/" + f.code) ?? 0) + 1);
  return JSON.stringify({ version: a.version, status: a.status, routeEvidence: a.routeEvidence.state, items: a.coverage.items.total, legs: a.coverage.legs.total, codes: Object.fromEntries([...count].sort(([x], [y]) => x < y ? -1 : 1)) });
}
