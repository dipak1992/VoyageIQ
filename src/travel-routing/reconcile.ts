// Puts the route assessment beside the existing engine's result. It never removes a hold, a protection or a doubt.
import type { Issue, IssueCode, ProtectionResult, TravelDecision } from "@/travel-intelligence";
import { readable } from "./display";
import type { Finding, RouteAssessment, RouteCode } from "./contracts";

type Conclusion = "confirmed_conflict" | "possible_conflict" | "missing_information" | "unsupported";
export type CombinedIssue = {
  key: string; conclusion: Conclusion;
  agreement: "both" | "only_baseline" | "only_route" | "disputed";
  baseline: string[]; route: string[]; affected: string[];
  /** The precedence row that decided this. */
  rule: keyof typeof precedence;
  /** Written by whichever side supports the conclusion shown. */
  text: string;
};
export type Combined = {
  status: "held" | "conflict" | "possible_conflict" | "needs_information" | "no_conflict_in_verified_segments" | "not_checked";
  /** Nothing may be saved or suggested while this is not empty. */
  holds: ("nepal_review" | "protection_blocked" | "protection_needs_answer" | "route_unreadable")[];
  issues: CombinedIssue[];
  /** Baseline questions that the route evidence has already answered. Kept for the record and not asked again. */
  answered: string[];
  /** Checks that a suggestion engine must not rely on yet. */
  withhold: { because: string; affected: string[] }[];
};
export const precedence = {
  HOLD: "A Nepal or protection hold always stands. Nothing from the route changes it.",
  BOTH_CERTAIN: "Both find the clash certain. It is shown once.",
  ROUTE_CERTAIN: "The route finds a clash with complete, explicit evidence. It is shown as certain even if the baseline only doubted it or said nothing.",
  BASELINE_KEPT: "The route has nothing to say about this. The baseline result stands as it is.",
  CERTAINTY_DISPUTED: "The baseline is certain, but the route evidence shows it fits, or shows that the baseline had to guess. It becomes a possible conflict until the customer settles it.",
  DOUBT_KEPT: "The baseline has a doubt and the route finds no conflict. The doubt stays.",
  BOTH_DOUBT: "Both have a doubt or a question about the same thing. It is shown once.",
  ROUTE_ONLY: "Only the route raises this. It is added at its own strength.",
} as const;

/** What each code is about, so two codes for one problem meet. Item codes are matched on the item, and leg codes on the legs. */
const itemCodes: IssueCode[] = ["ACTIVITY_BEFORE_ARRIVAL", "ACTIVITY_AFTER_DEPARTURE", "ACTIVITY_OVERLAP", "BOOKING_OVERLAP", "ACTIVITY_WRONG_STOP", "BOOKING_LOCATION_MISMATCH", "OUTSIDE_TRIP_DATES", "TRANSFER_TOO_SHORT"];
const routeItem: RouteCode[] = ["STARTS_BEFORE_ARRIVAL", "RUNS_PAST_DEPARTURE", "DURING_JOURNEY", "NOT_THERE", "WINDOW_MISSED"];
const orderCodes: IssueCode[] = ["LEG_REVERSED", "RETURN_HOME_EARLY", "LEG_DISCONTINUOUS", "TRANSFER_DATE_MISMATCH"];
const pairsOf: Partial<Record<IssueCode, RouteCode[]>> = {
  LEG_DISCONTINUOUS: ["JOURNEY_GAP"], INTERCITY_LEG_MISSING: ["JOURNEY_GAP", "STOP_NOT_REACHED"], OUTBOUND_LEG_MISSING: ["OUTBOUND_MISSING", "STOP_NOT_REACHED"], RETURN_LEG_MISSING: ["RETURN_MISSING", "JOURNEY_GAP"],
  TRANSFER_TOO_SHORT: ["CONNECTION_SHORT"], ACTIVITY_OVERLAP: ["SEGMENT_OVERLAP", "CONNECTION_SHORT"], BOOKING_OVERLAP: ["SEGMENT_OVERLAP", "CONNECTION_SHORT"], CONNECTION_UNKNOWN: ["CONNECTION_UNCHECKED", "TERMINAL_CHANGE"], TERMINAL_TRANSFER_UNKNOWN: ["TRANSFER_UNKNOWN"],
  LEG_DUPLICATED: ["DUPLICATE_RECORD"], LEG_ARRIVES_BEFORE_DEPARTURE: ["TIME_CONTRADICTION"], LEG_DURATION_MISMATCH: ["TIME_CONTRADICTION"], TIME_INVALID: ["TIME_INVALID", "TIME_SKIPPED"], TIME_AMBIGUOUS: ["TIME_REPEATED"], TIME_RANGE_INVALID: ["TIME_CONTRADICTION"],
  TIMEZONE_UNKNOWN: ["ZONE_UNKNOWN"], TRANSPORT_MODE_UNKNOWN: ["MODE_UNKNOWN"], ARRIVAL_TIME_UNKNOWN: ["TIME_MISSING"], DEPARTURE_TIME_UNKNOWN: ["TIME_MISSING"], GROUP_ASSIGNMENT_UNKNOWN: ["TRAVELERS_UNKNOWN", "ITEM_TRAVELERS_UNKNOWN"],
  TOWN_UNRESOLVED: ["PLACE_UNRESOLVED"], BOOKING_LOCATION_UNKNOWN: ["PLACE_UNRESOLVED"], ACTIVITY_WRONG_STOP: ["PLACE_CONFLICT"], BOOKING_LOCATION_MISMATCH: ["PLACE_CONFLICT"], PLACE_LABEL_CONFLICT: ["PLACE_CONFLICT", "PLACE_UNRESOLVED"],
};
/** Open questions that show a certain answer rested on a guess. */
const guesses: RouteCode[] = ["TRAVELERS_UNKNOWN", "TRAVELERS_CONFLICT", "ITEM_TRAVELERS_UNKNOWN", "ORDER_UNKNOWN", "JOURNEY_ORDER_CONFLICT", "ZONE_CONFLICT", "TIME_CONTRADICTION", "PLACE_CONFLICT", "PLACE_UNRESOLVED", "BOOKING_LINK_INVALID"];
/** These blur everything that the same people do. */
const travelers: RouteCode[] = ["TRAVELERS_UNKNOWN", "TRAVELERS_CONFLICT", "ORDER_UNKNOWN"];
const strength = (i: Issue): Conclusion => i.class === "confirmed_conflict" ? "confirmed_conflict" : i.class === "potential_conflict" ? "possible_conflict" : "missing_information";
const order: Conclusion[] = ["confirmed_conflict", "possible_conflict", "unsupported", "missing_information"];
const touched = (f: Finding) => [...f.items, ...f.legs, ...f.stops];

export function reconcile(baseline: Pick<TravelDecision, "tripId" | "revision" | "restriction" | "schedule" | "party">, route: RouteAssessment, protection?: ProtectionResult): Combined {
  try {
    const statuses = ["NOT_CHECKED","CONFLICT","POSSIBLE_CONFLICT","NEEDS_INFORMATION","NO_CONFLICT_FOUND"];
    if (!readable(route) || !["none","review","notice"].includes(baseline.restriction.state) ||
        typeof baseline.tripId !== "string" || !baseline.tripId || [baseline.schedule,baseline.party].some(x=>!statuses.includes(x.status)||!Array.isArray(x.issues)) ||
        (protection !== undefined && (typeof protection.ok !== "boolean" ||
          !Array.isArray(protection.issues) || !Array.isArray(protection.protectedIds) ||
          (protection.review !== undefined && !Array.isArray(protection.review))))) throw Error("Unreadable decision");
    return combine(baseline,route,protection);
  } catch {
    return { status:"held", holds:["route_unreadable"], issues:[], answered:[], withhold:[{because:"route_unreadable",affected:[]}] };
  }
}
function combine(baseline: Pick<TravelDecision, "tripId" | "revision" | "restriction" | "schedule" | "party">, route: RouteAssessment, protection?: ProtectionResult): Combined {
  const holds: Combined["holds"] = [], unreadable = route.status === "invalid_input" || route.tripId !== baseline.tripId || route.revision !== baseline.revision;
  const findings = unreadable ? [] : [...route.conflicts, ...route.possible, ...route.unsupported, ...route.questions];
  // A notice means the existing review has already accepted the plan. It never saw the route details, so a place named there still waits.
  if (baseline.restriction.state === "review" || findings.some(f => f.code === "RESTRICTED_PLACE" && (baseline.restriction.state === "none" || f.reason === "named_in_route_details"))) holds.push("nepal_review");
  if (protection && (!protection.ok || protection.issues.length)) holds.push("protection_blocked");
  // An open review needs an answer even when nothing is certainly broken.
  if (protection?.review?.length) holds.push("protection_needs_answer");
  if (unreadable) holds.push("route_unreadable");

  const taken = new Set<string>(), issues: CombinedIssue[] = [], answered: string[] = [], items = new Map(route.items.map(i => [i.id, i])), legs = new Map(route.legs.map(l => [l.id, l]));
  /** Items that cannot be settled until one of these is answered. */
  const waiting = (own: Finding[]) => unreadable ? [] : route.items.filter(i => own.some(f => f.kind === "missing_information" && i.findings.includes(f.id))).map(i => i.id);
  const push = (rule: keyof typeof precedence, agreement: CombinedIssue["agreement"], conclusion: Conclusion, base: Issue[], own: Finding[], text: string) => {
    for (const f of own) taken.add(f.id);
    issues.push({ key: base[0]?.id ?? own[0].id, conclusion, agreement, baseline: base.map(i => i.id), route: own.map(f => f.id), affected: [...new Set([...base.flatMap(i => i.affected), ...own.flatMap(touched), ...waiting(own)])].sort(), rule, text });
  };
  // Nepal is a hold, not one more line in the list. Soft preferences and "fits" notes are not conflicts.
  const relevant = [...baseline.schedule.issues, ...baseline.party.issues].filter(i => i.code !== "NEPAL_REVIEW" && i.class !== "verified" && i.class !== "soft_preference"), groups = new Map<string, { list: Issue[]; item?: string }>();
  for (const i of relevant) {
    // One item against one journey or one place: the route judges that item itself. Two items against each other are the baseline's own.
    const mine = i.affected.filter(id => items.has(id)), item = itemCodes.includes(i.code) && mine.length === 1 && i.affected.every(id => id === mine[0] || legs.has(id) || !items.has(id)) ? mine[0] : undefined, key = item ? "item:" + item : i.id, old = groups.get(key);
    if (old) old.list.push(i); else groups.set(key, { list: [i], ...(item ? { item } : {}) });
  }
  for (const { list, item } of groups.values()) {
    const base = [...list].sort((a, b) => order.indexOf(strength(a)) - order.indexOf(strength(b)) || (a.id < b.id ? -1 : 1)), lead = base[0], was = strength(lead);
    if (unreadable) { push("BASELINE_KEPT", "only_baseline", was, base, [], lead.reason); continue; }
    const own = findings.filter(f => !taken.has(f.id) && (item ? f.items.includes(item) && (routeItem.includes(f.code) || base.some(i => pairsOf[i.code]?.includes(f.code))) : !!pairsOf[lead.code]?.includes(f.code) && lead.affected.some(id => touched(f).includes(id)))).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    const certain = own.find(f => f.kind === "confirmed_conflict"), ids = lead.affected.filter(id => legs.has(id));
    if (was === "confirmed_conflict" && certain) { push("BOTH_CERTAIN", "both", "confirmed_conflict", base, own, certain.text); continue; }
    if (certain) { push("ROUTE_CERTAIN", "both", "confirmed_conflict", base, own, certain.text); continue; }
    if (was === "confirmed_conflict") {
      // The route may question a certainty only with a full fit, or by showing that the baseline had to guess who, where or in what order.
      const verdict = item ? items.get(item)!.verdict : undefined, legIds = new Set([...ids, ...own.flatMap(f => f.legs)]), doubts = findings.filter(f => guesses.includes(f.code) && ((!!item && (f.items.includes(item) || (travelers.includes(f.code) && (!f.members.length || f.members.some(m => m in items.get(item)!.byMember))))) || f.legs.some(id => legIds.has(id)))), unclear = ids.some(id => ["ambiguous", "contradictory"].includes(legs.get(id)!.evidenceState));
      const open = item ? items.get(item)!.findings.map(id => findings.find(f => f.id === id)?.code) : [], fits = item ? verdict === "clear" || (verdict === "conditional" && open.length > 0 && open.every(c => c === "TRANSFER_UNKNOWN")) || (["possible_conflict", "conditional", "unresolved"].includes(verdict!) && doubts.length > 0)
        : orderCodes.includes(lead.code) && ids.length > 0 && ((unclear && doubts.length > 0) || ids.every(id => legs.get(id)!.continuous && legs.get(id)!.evidenceState === "complete"));
      if (fits) push("CERTAINTY_DISPUTED", "disputed", "possible_conflict", base, own, own[0]?.text ?? "The plan and the journey details disagree about this. Check it before relying on either.");
      else push("BASELINE_KEPT", own.length ? "both" : "only_baseline", "confirmed_conflict", base, own, lead.reason);
      continue;
    }
    // Only a zone the route really used answers a question about zones.
    if (lead.code === "TIMEZONE_UNKNOWN" && ids.length && ids.length === lead.affected.length && !own.length && route.routeEvidence.state === "used" && ids.every(id => legs.get(id)!.zoneAnswered && legs.get(id)!.evidenceState === "complete" && route.evidenceUsed.some(e => e.kind === "route_evidence" && e.ref === id))) { answered.push(lead.id); continue; }
    if (own.length) push("BOTH_DOUBT", "both", order[Math.min(order.indexOf(was), order.indexOf(own[0].kind))], base, own, order.indexOf(own[0].kind) <= order.indexOf(was) ? own[0].text : lead.reason);
    else if (item && items.get(item)!.verdict === "clear") push("DOUBT_KEPT", "disputed", was, base, [], lead.reason);
    else push("BASELINE_KEPT", "only_baseline", was, base, [], lead.reason);
  }
  for (const f of findings) if (!taken.has(f.id) && f.code !== "RESTRICTED_PLACE") push(f.kind === "confirmed_conflict" ? "ROUTE_CERTAIN" : "ROUTE_ONLY", "only_route", f.kind, [], [f], f.text);
  issues.sort((a, b) => order.indexOf(a.conclusion) - order.indexOf(b.conclusion) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  const any = (c: Conclusion) => issues.some(i => i.conclusion === c), checked = route.status !== "not_checked" && !unreadable && baseline.schedule.status !== "NOT_CHECKED";
  const status: Combined["status"] = holds.length ? "held" : any("confirmed_conflict") ? "conflict" : any("possible_conflict") ? "possible_conflict" : any("missing_information") || any("unsupported") ? "needs_information" : checked ? "no_conflict_in_verified_segments" : "not_checked";
  // While Nepal review is open, only the hold is passed on, as the existing engine does.
  return { status, holds, issues: holds.includes("nepal_review") ? [] : issues, answered: answered.sort(),
    withhold: [...holds.map(h => ({ because: h as string, affected: [] as string[] })), ...issues.filter(i => i.agreement === "disputed").map(i => ({ because: i.key, affected: i.affected })), ...(unreadable ? [] : route.withhold.map(w => ({ because: w.because.join(" "), affected: [...w.items, ...w.legs, ...w.stops] })))] };
}
