// ST-4D contracts. Plain JSON only. The trip stays in the frozen st4a.2 plan, and the journeys stay in the st4c.assessment.v1 result.
import type { DateLabel, IssueClass, Moment, ProtectionResult, Severity, TravelDecision, TripPlan } from "@/travel-intelligence";
import type { Combined, RouteAssessment } from "@/travel-routing";

/** The result of `assessPreferences`. */
export const PREFERENCES_VERSION = "st4d.preferences.v1";
/** The choices the customer made, supplied beside the plan. */
export const PROFILE_VERSION = "st4d.profile.v1";
/** Supplier rules with evidence, supplied beside the plan. */
export const SUPPLIER_VERSION = "st4d.supplier.v1";

/** Ties a result that carries no identity to one trip and one revision. */
export type Bound<T> = { tripId: string; revision: string; value: T };

/* ── What the customer chose ──────────────────────────────── */
/** Minutes after local midnight. A window whose end is not after its start runs into the next day. */
export type Window = { start: number; end: number };
export const accessKinds = ["step_free", "wheelchair", "stroller", "limited_walking", "hearing", "vision"] as const;
export type PreferenceValue =
  /** A nap, rest or break at a time of day. `onBoard` says whether it may happen while travelling. Absent means nobody asked. */
  | { kind: "rest_window"; value: Window & { as?: "nap" | "rest" | "break"; onBoard?: boolean } }
  /** `minutes` is the time wanted for the meal. Absent means any free time counts. A planned meal counts if it starts in the window, or if enough of it falls inside. */
  | { kind: "meal_window"; value: Window & { meal?: "breakfast" | "lunch" | "dinner"; minutes?: number; onBoard?: boolean } }
  | { kind: "earliest_start"; value: { minute: number } }
  /** An hour after midnight is counted on from the same day, so 1 AM is 1500. A value before 4 AM is refused, because nobody can tell which night it means. */
  | { kind: "latest_finish"; value: { minute: number } }
  | { kind: "pace"; value: { pace: "relaxed" | "moderate" | "packed" } }
  /** Breaks between the first and the last plan of a day. */
  | { kind: "breaks"; value: { count: number; minutes: number } }
  | { kind: "max_activities"; value: { count: number } }
  /** Activity without a pause. Meals and rest are pauses. */
  | { kind: "max_continuous"; value: { minutes: number } }
  | { kind: "access"; value: { need: string } }
  /** `together` lists travelers who asked to share a room. */
  | { kind: "rooms"; value: { rooms?: number; together?: string[][] } }
  /** The people in `who` asked never to be on a plan without at least one of these travelers. When it is for the whole group, the named travelers may go alone. Only ever stated, never inferred. */
  | { kind: "accompanied"; value: { by: string[] } }
  /** What matters most when two optional wishes compete. */
  | { kind: "priorities"; value: { order: PreferenceKind[] } };
export type PreferenceKind = "rest_window" | "meal_window" | "earliest_start" | "latest_finish" | "pace" | "breaks" | "max_activities" | "max_continuous" | "access" | "rooms" | "accompanied" | "priorities";
export const preferenceKinds: readonly PreferenceKind[] = ["rest_window", "meal_window", "earliest_start", "latest_finish", "pace", "breaks", "max_activities", "max_continuous", "access", "rooms", "accompanied", "priorities"];
type Common = {
  id: string;
  /** "group" is everyone. "members" needs `who`. A subgroup is a list of travelers. */
  scope: "group" | "members"; who?: string[];
  /** Local calendar labels. Absent means every day of the trip. */
  when?: { days?: DateLabel[]; from?: DateLabel; to?: DateLabel };
  /** Limits it to places on this clock. An unknown zone is refused. Absent means the local time wherever the traveler is that day. */
  zone?: string;
  source: "customer";
};
/** "declined": asked, and not wanted. "unknown": asked, and not answered. No record at all: never asked. None of these is a preference. */
export type Preference = Common & ((PreferenceValue & { answer: "stated"; strength: "essential" | "optional" | "unknown" }) | { kind: PreferenceKind; answer: "declined" | "unknown" });
export type Profile = { version: typeof PROFILE_VERSION; tripId: string; revision: string; preferences: Preference[];
  /** Question ids the customer already answered, declined or passed on. They are not asked again. */
  settled?: string[] };

/* ── What a supplier said ─────────────────────────────────── */
/** Each fact names the plan evidence that supports it. Without current, verified evidence it is treated as unknown. */
export type SupplierFact = { id: string; appliesTo: string; evidenceId: string } & (
  | { kind: "occupancy"; maxGuestsPerRoom?: number; infantsCount?: boolean }
  /** Ages are in completed years. `ticketFromAge` is the youngest age that needs a ticket. */
  | { kind: "admission"; minAge?: number; maxAge?: number; ticketFromAge?: number }
  /** What one stated price includes. */
  | { kind: "price_scope"; travelers?: number; rooms?: number; taxes?: "included" | "not_included" });
export type Supplier = { version: typeof SUPPLIER_VERSION; tripId: string; revision: string; facts: SupplierFact[] };

/* ── Input ────────────────────────────────────────────────── */
export type AssessPreferencesInput = {
  readonly plan: TripPlan; readonly preferences: Profile; readonly decision: TravelDecision; readonly route: RouteAssessment;
  /** `reconcile()` states no trip, so the caller binds it. */
  readonly combined: Bound<Combined>;
  readonly protection?: Bound<ProtectionResult>; readonly supplier?: Supplier;
  /** Offset timestamp. No clock is read here. */
  readonly now: string;
};

/* ── Output ───────────────────────────────────────────────── */
export const personalCodes = [
  "INPUT_REFUSED", "PREFERENCE_UNCLEAR", "PARTY_COUNT_UNCLEAR",
  "REST_WINDOW_BROKEN", "MEAL_WINDOW_FULL", "STARTS_TOO_EARLY", "FINISHES_TOO_LATE", "TOO_MANY_ACTIVITIES", "BREAKS_SHORT", "CONTINUOUS_TOO_LONG",
  "NOT_ACCOMPANIED", "PARTICIPANTS_UNKNOWN", "TIME_UNKNOWN", "TRAVEL_TIME_UNKNOWN", "ATTENDANCE_UNKNOWN",
  "OCCUPANCY_EXCEEDED", "OCCUPANCY_UNKNOWN", "INFANT_RULE_UNKNOWN", "ROOM_REQUEST_UNMET", "ROOM_SHARING_UNKNOWN",
  "ADMISSION_NOT_MET", "ADMISSION_AGE_UNKNOWN", "TICKETS_SHORT", "TICKET_RULE_UNKNOWN", "PRICE_COVERS_FEWER", "SUPPLIER_RULE_UNCLEAR",
  "ACCESS_NOT_MET", "ACCESS_UNCONFIRMED",
] as const;
export type PersonalCode = typeof personalCodes[number];
/** "certain": every fact it needs was supplied. "possible": it depends on something unclear. "unknown": a missing fact decides it. */
export type Certainty = "certain" | "possible" | "unknown";
export type PersonalIssue = {
  /** Stable for the same problem with the same items on the same day. */
  id: string; code: PersonalCode;
  /** The frozen engine's own classes and severities. */
  class: IssueClass; severity: Severity; certainty: Certainty;
  /** 1 is the most urgent. See `priorities`. */
  priority: number;
  preference?: string; strength?: "essential" | "optional" | "unknown";
  /** Internal ids. Never for display. */
  affected: { items: string[]; legs: string[]; stays: string[]; members: string[]; days: DateLabel[] };
  /** Fixed sentences, place names and supplied times. No title, note, age, need or reference. */
  text: string; impact: string; question?: string;
  minutes?: { min: number; max: number };
  times: { what: string; at: Moment }[];
  basis: { facts: string[]; evidence: string[] };
  /** Findings of the existing engines about the same thing. They stand as they are. */
  upstream: string[];
};
export type PersonalQuestion = { id: string; from: "personalization" | "existing_engine"; prompt: string; reason: string; affected: string[]; /** The issues it would settle. */ settles: string[] };
export type Suggestion = {
  id: string; kind: "move_activity" | "offer_rest_time"; resolves: string[];
  affected: { items: string[]; members: string[]; days: DateLabel[] };
  before: { start: Moment; end: Moment }; after: { start: Moment; end: Moment };
  text: string; facts: string[]; checked: string[]; stillToConfirm: string[];
  reversible: true; needs: "customer_approval";
};
export type WithheldSuggestion = { issue: string; because: string; items: string[] };
/** For the existing cost engine. It carries no amount, because this module never works one out. */
export type RepricingRequest = { id: string; tripId: string; revision: string; reason: "price_covers_fewer_travelers" | "tickets_missing" | "rooms_missing"; affected: string[]; travelers: number; coveredTravelers?: number; rooms?: number; dates?: { from: DateLabel; to: DateLabel }; currency?: string; missing: string[] };
export type CheckState = "met" | "met_if" | "broken" | "possible" | "unresolved" | "not_applicable" | "not_checked";
export type DayLoad = {
  day: DateLabel; member: string;
  activityMinutes: { min: number; max: number }; activities: { sure: number; possible: number };
  /** Journeys that leave on this day, with their supplied transfer and check-in time, each counted once. */
  travelMinutes: number; mealMinutes: number; restMinutes: number;
  /** Longest free stretch between two plans: what is certain, and what is possible if nothing unknown uses it. */
  longestBreak: { certain: number; possible: number };
  /** Items and legs left out because a fact about them is missing. */
  unknown: string[];
};
export type PreferenceAssessment = {
  version: typeof PREFERENCES_VERSION; tripId: string; revision: string; assessedAt: string;
  status: "invalid_input" | "held" | "conflict" | "possible_conflict" | "needs_information" | "preference_unmet" | "no_conflict_in_checked_parts" | "not_checked";
  /** What the existing engines already hold or doubt. Copied, never changed. */
  upstream: { holds: string[]; status: Combined["status"]; financial: string; disputedCosts: boolean; conflicts: string[]; route: RouteAssessment["status"]; connections: string };
  issues: PersonalIssue[];
  nextQuestion: PersonalQuestion | null; questions: PersonalQuestion[];
  suggestions: Suggestion[]; withheld: WithheldSuggestion[]; repricing: RepricingRequest[];
  days: DayLoad[]; /** The same day for the group: plans everyone shares, and the heaviest and lightest load. */ group: { day: DateLabel; shared: number; heaviest: number; lightest: number }[];
  coverage: { preferences: { id: string; kind: PreferenceKind; state: CheckState; days: { checked: number; of: number } }[]; checks: { check: string; state: "checked" | "partly" | "not_checked" | "left_to_existing_engine" }[] };
  /** Records that could not be used, and why. */
  refused: { id: string; reason: string }[];
};
/** Lower comes first. A wish never comes before a hold, a booking that cannot work, or an open budget question. */
export const priorities = {
  1: "A hold, a certain clash or a required question from the existing engines",
  2: "An essential need that is certainly not met, or a supplier rule the group certainly breaks",
  3: "An essential need that may not be met",
  4: "A missing fact that decides an essential need, a room or a ticket",
  5: "An optional wish that is not met",
  6: "A missing fact that decides only an optional wish",
} as const;
export const limits = { preferences: 120, facts: 500, suggestions: 3, trials: 40, rechecks: 6 } as const;
