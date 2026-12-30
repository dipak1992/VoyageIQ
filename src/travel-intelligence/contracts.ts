// ST-4A data contracts. Plain data only: no React, database, clock or network.
// Money is integer minor units. Categories and ranges are the existing engine's own types.
import type { Category } from "@/lib/decision/categories";
import type { Currency, Range } from "@/lib/decision/money";

export const CONTRACT_VERSION = "st4a.2";

/** A calendar label at the place itself: "2027-04-03", or "day-3" while dates are open. */
export type DateLabel = string;
/** Local wall time at the place. Without a zone it can only be compared with times at the same place. */
export type Moment = { local: string; zone?: string; offset?: string };

/* ── Evidence ─────────────────────────────────────────────── */
export const sourceTypes = ["customer_booking", "customer_actual", "customer_estimate", "planning_estimate",
  "historical_reference", "provider_quote", "provider_fact", "fictional_example", "unknown"] as const;
export type SourceType = typeof sourceTypes[number];
export type Evidence = {
  id: string;
  source: SourceType;
  /** A provider or document label. Never a private booking reference. */
  reference?: string;
  observedOn?: DateLabel;
  /** Travel dates the evidence was collected for. */
  travelDates?: { from: DateLabel; to: DateLabel };
  currency?: Currency;
  /** Place names the evidence covers. */
  places?: string[];
  party?: { travelers: number; rooms?: number };
  /** Offset timestamp supplied by the source. Never invented here. */
  expiresAt?: string;
  assumptions?: string[];
  verification: "verified" | "unverified" | "conflicting";
};
export type PriceEvidence = Evidence & {
  category: Category;
  /** Index of the engine allocation, for a price that covers one stop. */
  stop?: number;
  /** In the evidence currency. Omit it to describe whatever amount the engine holds. */
  amount?: Range;
  /** Leg ids included in this price. */
  covers?: string[];
  /** Explicit proof that this booking was cancelled. A newer quote is never proof, and no refund is implied. */
  cancellation?: { confirmedBy: "customer" | "provider"; on: DateLabel };
};

/* ── Places ───────────────────────────────────────────────── */
export type Coordinates = { lat: number; lng: number; evidenceId?: string };
export type Place = {
  id?: string;
  name: string;
  city?: string;
  region?: string;
  country?: string;
  /** "city" means only the town is known. It cannot prove two activities are close together. */
  precision: "venue" | "area" | "city";
  coordinates?: Coordinates;
};

/* ── Trip ─────────────────────────────────────────────────── */
export const HOME = "home";
export type Stop = {
  id: string; name: string; country: string; zone?: string;
  /** State or province, for towns that share a name. */
  region?: string;
  /** Other names for the same town. Each counts only with a verified source. */
  aliases?: { name: string; evidenceId: string }[];
  arriveOn: DateLabel; leaveOn: DateLabel; days: number; nights: number;
};
export type Trip = {
  id: string;
  revision?: string;
  origin: string;
  originZone?: string;
  stops: Stop[];
  startOn: DateLabel;
  endOn: DateLabel;
  days: number;
  nights: number;
  /** Nights without lodging, such as an overnight flight. Counted from day 1, as in the engine. */
  overnightAfterDays?: number[];
  returnsHome: boolean | "unknown";
  /** The customer said there is no travel to or from the destination. */
  local?: boolean;
  purpose?: string;
  /** Day titles from the saved itinerary. They can name a place no item repeats. */
  themes?: string[];
};

/* ── Party and customer constraints ───────────────────────── */
export type Strength = "must" | "prefer";
export type DailyWindow = { id: string; start: number; end: number; strength: Strength; label?: string;
  /** Traveler ids it applies to. Everyone when absent. */
  who?: string[] };
export type Constraints = {
  rest?: DailyWindow[];
  meals?: DailyWindow[];
  restMinutesPerDay?: { minutes: number; strength: Strength };
  maxActivityMinutes?: { minutes: number; strength: Strength };
  maxActivitiesPerDay?: { count: number; strength: Strength };
  pace?: "relaxed" | "moderate" | "packed";
  /** Only needs the customer stated, such as "step-free access" or "stroller". */
  access?: { need: string; strength: Strength }[];
  /** Other customer notes. Shown for checking, never interpreted. */
  notes?: string[];
};
export type Party = {
  adults: number; children: number; infants: number; childAges: number[];
  rooms?: number; constraints: Constraints;
  /** Named travelers, so a plan can say who takes part. Ids only, never names. */
  members?: { id: string; kind: "adult" | "child" | "infant"; age?: number }[];
  /** The customer said the group will split up. Plans with no `who` are then unclear, not shared by everyone. */
  split?: boolean;
};

/* ── Transport ────────────────────────────────────────────── */
export type BookingStatus = "customer_confirmed" | "provider_confirmed" | "unconfirmed" | "cancelled";
export type Mode = "flight" | "train" | "bus" | "car" | "ferry" | "local" | "unknown";
export type SuppliedMinutes = { minutes: number; evidenceId?: string; basis: "customer" | "verified" | "estimate" };
export type Leg = {
  id: string;
  /** HOME, a stop id, or "via:<name>" for a connection or excursion. */
  from: string; to: string;
  mode: Mode;
  depart?: Moment; arrive?: Moment;
  durationMinutes?: number;
  /** Getting to the departure point, and any check-in rule. Only when supplied. */
  before?: SuppliedMinutes; checkIn?: SuppliedMinutes;
  /** Getting from the arrival point to town. Only when supplied. */
  after?: SuppliedMinutes;
  /** Minimum connection before this leg, when the operator or customer supplied one. */
  connection?: SuppliedMinutes;
  status: BookingStatus;
  bookingId?: string; evidenceId?: string;
  suitability?: Suitability[];
};
export type Transfer = { from: string; to: string } & SuppliedMinutes;

/* ── Accommodation ────────────────────────────────────────── */
export type Stay = {
  id: string; stopId: string; checkIn: DateLabel; checkOut: DateLabel;
  checkInFrom?: number; checkOutBy?: number;
  rooms?: number; nights?: number;
  maxGuestsPerRoom?: number; occupancyEvidenceId?: string;
  status: BookingStatus; bookingId?: string; evidenceId?: string;
  changeTerms?: string;
  suitability?: Suitability[];
};

/* ── Activities and bookings ──────────────────────────────── */
export type OpeningHours = {
  evidenceId?: string;
  periods: { on: DateLabel; open: number; close: number }[];
  closedOn?: DateLabel[];
};
export type ClaimType = "place" | "rating" | "availability" | "safety" | "price";
/** Evidence about a stated need. Absent means unknown. */
export type Suitability = { need: string; meets: boolean; evidenceId: string };
export type Activity = {
  id: string; stopId: string;
  kind: "activity" | "meal" | "rest" | "transport";
  title: string; description?: string; tip?: string; category?: string;
  on?: DateLabel; start?: Moment; end?: Moment; durationMinutes?: number;
  place?: Place; openingHours?: OpeningHours;
  bookingId?: string; status: BookingStatus | "suggested";
  priority?: "must" | "want" | "optional";
  verification: "verified" | "unverified";
  /** Which evidence supports which claim in the text. */
  claims?: { type: ClaimType; evidenceId: string }[];
  suitability?: Suitability[];
  /** Why repeating it is intended, such as a multi-day course. */
  repeatReason?: string;
  /** Traveler ids that take part. Everyone when absent. */
  who?: string[];
};
export type Flexibility = "fixed" | "fixed_start" | "fixed_end" | "window" | "flexible" | "optional";
export type Booking = {
  id: string; type: "flight" | "stay" | "train" | "restaurant" | "activity" | "transfer" | "other";
  label?: string; stopId?: string; place?: Place;
  status: BookingStatus; locked: boolean;
  start?: Moment; end?: Moment;
  /** Absent means nobody asked. Confirmed bookings are then treated as fixed. */
  flexibility?: Flexibility;
  window?: { earliest: Moment; latest: Moment };
  paid?: { minor: number; currency: Currency };
  changeTerms?: string; evidenceId?: string;
  suitability?: Suitability[];
  /** Tickets, seats, rooms or places booked. */
  quantity?: number;
  /** Traveler ids it covers. Everyone when absent. */
  who?: string[];
  /** Whether a long booking keeps the group busy, or only its start and end do. Absent means nobody asked. */
  attendance?: "whole" | "ends";
};
export type TripPlan = {
  version: typeof CONTRACT_VERSION;
  trip: Trip; party: Party;
  legs: Leg[]; stays: Stay[]; activities: Activity[]; bookings: Booking[];
  transfers: Transfer[];
  /** A single allowance the customer gave for every move within a stop. */
  transferAllowance?: SuppliedMinutes;
  evidence: Evidence[];
};
