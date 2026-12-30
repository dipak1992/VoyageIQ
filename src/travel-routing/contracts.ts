// ST-4C route assessment contracts. Plain JSON only. The trip itself stays in the frozen st4a.2 TripPlan.
import type { Moment } from "@/travel-intelligence";

export const ROUTE_VERSION = "st4c.route.v1";
export const ASSESSMENT_VERSION = "st4c.assessment.v1";

/** Optional facts about one leg. The plan's own times, endpoints and travelers win over anything here. */
export type RouteSegment = {
  journeyId?: string;
  /** Zero-based place in the journey. */
  sequence?: number;
  /** "home", a stop id or "via:<name>" must match the leg. Any other opaque id names a terminal, such as "airport:A1". */
  fromPlaceId?: string; toPlaceId?: string;
  fromZone?: string; toZone?: string;
  /** Id of an evidence record, booking or leg in the same plan. Never a ticket number. */
  sourceRef?: string;
  memberIds?: string[];
};
export type RouteEvidence = { version: typeof ROUTE_VERSION; tripId: string; revision: string; segments: Record<string, RouteSegment> };

export const routeCodes = [
  "INPUT_INVALID", "TOO_LARGE", "LIMIT_REACHED", "ROUTE_EVIDENCE_REJECTED", "ROUTE_EVIDENCE_CONFLICT", "JOURNEY_ORDER_CONFLICT", "JOURNEY_INCOMPLETE",
  "TIME_INVALID", "TIME_SKIPPED", "TIME_REPEATED", "TIME_MISSING", "TIME_CONTRADICTION", "ZONE_UNKNOWN", "ZONE_CONFLICT", "MIXED_DATES",
  "TRAVELERS_UNKNOWN", "TRAVELERS_CONFLICT", "MEMBER_ROUTE_MISSING", "ITEM_TRAVELERS_UNKNOWN",
  "BOOKING_LINK_INVALID", "BOOKING_WITHOUT_ROUTE", "ROUND_TRIP_TIMES_MISSING", "DUPLICATE_RECORD",
  "MODE_UNKNOWN", "MODE_UNSUPPORTED", "ORDER_UNKNOWN", "OUTBOUND_MISSING", "JOURNEY_GAP", "RETURN_MISSING", "STOP_NOT_REACHED",
  "SEGMENT_OVERLAP", "CONNECTION_SHORT", "CONNECTION_UNCHECKED", "TERMINAL_CHANGE", "TRANSFER_UNKNOWN",
  "STARTS_BEFORE_ARRIVAL", "RUNS_PAST_DEPARTURE", "DURING_JOURNEY", "NOT_THERE", "WINDOW_MISSED", "LODGING_PAST_DEPARTURE",
  "PLACE_UNRESOLVED", "PLACE_CONFLICT", "RESTRICTED_PLACE",
] as const;
export type RouteCode = typeof routeCodes[number];
export type FindingKind = "confirmed_conflict" | "possible_conflict" | "missing_information" | "unsupported";
/** Why a conclusion is not certain. "complete" means every fact it needs was supplied. */
export type EvidenceState = "complete" | "incomplete" | "ambiguous" | "contradictory" | "unsupported";
export type Finding = {
  /** Stable for the same problem with the same items. */
  id: string; code: RouteCode; kind: FindingKind; evidenceState: EvidenceState;
  /** Machine-readable detail, such as "revision_mismatch". */
  reason: string;
  legs: string[]; stops: string[]; items: string[];
  /** Internal. Pseudonymous traveler ids, never for display. */
  members: string[];
  /** Built from fixed sentences, place names and supplied times. No title, label, note or reference. */
  text: string;
  question?: string;
  /** Minutes short, or minutes available, when the supplied facts give one number or a range. */
  minutes?: { min: number; max: number };
  times?: { what: string; at: Moment }[];
  evidence: string[]; assumptions: Assumption[];
};
export const assumptions = {
  LISTED_JOURNEYS: "Every journey between two places is listed when the legs join up without a gap.",
  ONE_CLOCK: "Every time at one place uses the same clock.",
  ZONE_FROM_LEG: "A place with no time zone uses the only zone given for a journey there.",
  ZONE_FROM_ROUTE: "A place with no time zone uses the zone in the route evidence.",
  TIME_FROM_BOOKING: "A leg with its own booking uses the booking's times where it has none.",
  TIME_FROM_DURATION: "A missing time is worked out from the supplied journey length.",
  START_ONLY: "An item with only one time is checked at that time.",
  TRANSFER_UNDER_12_HOURS: "A transfer or check-in time that nobody supplied is taken to be shorter than 12 hours.",
  UNDATED: "Days without calendar dates are compared only within ranges their time zones allow.",
} as const;
export type Assumption = keyof typeof assumptions;

/** "clear": no conflict in the verified segments. "conditional": fits the supplied times, but a named fact is missing. Neither is a guarantee. */
export type Verdict = "confirmed_conflict" | "possible_conflict" | "unresolved" | "conditional" | "clear" | "not_checked";
export type ItemResult = { id: string; stopId?: string; verdict: Verdict; findings: string[]; /** Internal. */ byMember: Record<string, Verdict> };
export type LegResult = { zoneAnswered?: boolean; id: string; evidenceState: EvidenceState; /** Joined to the legs before and after it for everyone on it. */ continuous: boolean };
export type AssessmentStatus = "invalid_input" | "conflict" | "possible_conflict" | "unsupported" | "needs_information" | "not_checked" | "no_conflict_in_verified_segments";
export type Withheld = { check: "add_item" | "move_item" | "change_leg" | "add_transport" | "everything"; because: string[]; legs: string[]; stops: string[]; items: string[]; members: string[] };
export type RouteAssessment = {
  version: typeof ASSESSMENT_VERSION; tripId: string; revision?: string; assessedAt: string;
  status: AssessmentStatus;
  routeEvidence: { state: "absent" | "used" | "partly_used" | "rejected"; reason?: string };
  conflicts: Finding[]; possible: Finding[]; questions: Finding[]; unsupported: Finding[];
  nextQuestion: { id: string; text: string } | null;
  journeys: { members: string[]; legs: string[]; order: "certain" | "ambiguous" | "unknown" }[];
  legs: LegResult[]; items: ItemResult[];
  coverage: { legs: { total: number; timed: number; travelersKnown: number }; items: Record<Verdict, number> & { total: number };
    checks: { check: string; state: "checked" | "partly" | "not_checked" | "left_to_baseline" }[] };
  evidenceUsed: { kind: "leg" | "booking" | "route_evidence" | "stop_zone" | "alias"; ref: string }[];
  assumptions: Assumption[];
  /** Checks a later suggestion engine must not rely on until the findings named in `because` are settled. */
  withhold: Withheld[];
};
/** Larger plans are refused as unsupported rather than partly checked. */
export const limits = { items: 1000, legs: 120, members: 30, stops: 60, uncertainLegs: 4, orders: 12, work: 4_000_000 } as const;
