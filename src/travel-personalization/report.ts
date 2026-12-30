// Collects findings. One problem gives one issue, however many days or people it touches.
import type { DateLabel, IssueClass, Moment, Severity } from "@/travel-intelligence";
import type { Certainty, PersonalCode, PersonalIssue, PersonalQuestion, RepricingRequest, WithheldSuggestion } from "./contracts";
import { labelOf } from "./clock";
import type { Pref } from "./read";

export type Ask = { id: string; prompt: string; reason: string };
export type Draft = {
  /** Findings with the same key are one issue. */
  key: string; code: PersonalCode; certainty: Certainty; pref?: Pref;
  items?: string[]; legs?: string[]; stays?: string[]; members?: string[]; days?: number[];
  text: string; impact: string; asks?: Ask[]; minutes?: { min: number; max: number }; times?: { what: string; at: Moment }[]; facts?: string[]; evidence?: string[];
  /** Codes of the existing engine that describe the same thing. */
  same?: string[];
};
export type Found = { issue: PersonalIssue; draft: Draft; asks: Ask[] };
const rank: Certainty[] = ["certain", "possible", "unknown"], union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])].sort();

export class Report {
  private drafts = new Map<string, Draft>();
  repricing: RepricingRequest[] = []; withheld: WithheldSuggestion[] = [];
  constructor(private dated: boolean) {}
  add(d: Draft) {
    const old = this.drafts.get(d.key);
    if (!old) { this.drafts.set(d.key, { ...d, asks: d.asks ?? [] }); return; }
    const lead = rank.indexOf(d.certainty) < rank.indexOf(old.certainty) ? d : old, other = lead === d ? old : d;
    this.drafts.set(d.key, { ...lead, items: union(old.items, d.items), legs: union(old.legs, d.legs), stays: union(old.stays, d.stays), members: union(old.members, d.members), days: [...new Set([...(old.days ?? []), ...(d.days ?? [])])],
      facts: union(old.facts, d.facts), evidence: union(old.evidence, d.evidence), asks: [...(lead.asks ?? []), ...(other.asks ?? []).filter(q => !lead.asks?.some(x => x.id === q.id))],
      ...(old.minutes && d.minutes ? { minutes: { min: Math.min(old.minutes.min, d.minutes.min), max: Math.max(old.minutes.max, d.minutes.max) } } : {}) });
  }
  issues(baseline: { id: string; code: string; affected: string[] }[]): Found[] {
    return [...this.drafts.values()].map(d => {
      const p = d.pref, strength = p?.strength, wish = !!p && strength !== "essential", contested = !!p?.contested;
      // Two records of the same wish disagree, so what the customer wants is itself in doubt.
      const certainty: Certainty = d.certainty === "certain" && contested ? "possible" : d.certainty;
      const kind: IssueClass = certainty === "unknown" ? "missing_information" : wish ? "soft_preference" : certainty === "certain" ? "confirmed_conflict" : "potential_conflict";
      const severity: Severity = wish ? "advisory" : kind === "confirmed_conflict" && d.code === "ACCESS_NOT_MET" ? "blocking" : "important";
      const items = d.items ?? [], legs = d.legs ?? [], stays = d.stays ?? [], days: DateLabel[] = [...(d.days ?? [])].sort((a, b) => a - b).map(n => labelOf(n, this.dated)), about = [...items, ...legs, ...stays];
      const upstream = baseline.filter(b => d.same?.includes(b.code) && (about.some(x => b.affected.includes(x)) || (!about.length || ["DAY_TOO_FULL", "REST_SHORT", "MEAL_WINDOW_BUSY"].includes(b.code)) && days.some(x => b.affected.includes(x)))).map(b => b.id).sort();
      const priority = wish ? kind === "missing_information" ? 6 : 5 : kind === "confirmed_conflict" ? 2 : kind === "potential_conflict" ? 3 : 4;
      const issue: PersonalIssue = { id: d.key, code: d.code, class: kind, severity, certainty, priority, ...(p ? { preference: p.id, strength } : {}),
        affected: { items, legs, stays, members: d.members ?? [], days }, text: d.text, impact: d.impact, ...(d.minutes ? { minutes: d.minutes } : {}), times: d.times ?? [], basis: { facts: d.facts ?? [], evidence: d.evidence ?? [] }, upstream };
      return { issue, draft: d, asks: d.asks ?? [] };
    }).sort((a, b) => order(a.issue, b.issue));
  }
}
/** Urgency, then the earliest day, then the id. Ids are unique, so nothing depends on the order of the input. */
export function order(a: PersonalIssue, b: PersonalIssue) {
  const day = (i: PersonalIssue) => { const d = i.affected.days[0]; return d === undefined ? "~" : d.startsWith("day-") ? d.slice(4).padStart(4, "0") : d; };
  return a.priority - b.priority || (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
export const question = (ask: Ask, affected: string[], settles: string[], from: PersonalQuestion["from"] = "personalization"): PersonalQuestion => ({ id: ask.id, from, prompt: ask.prompt, reason: ask.reason, affected, settles });
