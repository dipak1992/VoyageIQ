/** Presentation contracts for the ST-3 experience.
 *  Components receive these. They never calculate prices, totals, savings or eligibility.
 *  `adapters/` maps the existing engine types to these shapes. */
import type { Category } from "@/lib/decision/categories";
import type { Unit } from "@/lib/decision/contract";

export type CurrencyCode = "USD" | "EUR" | "GBP" | "JPY" | "NPR" | "INR" | "CAD" | "AUD";
export const currencyCodes: CurrencyCode[] = ["USD", "EUR", "GBP", "JPY", "NPR", "INR", "CAD", "AUD"];
/** Minor units. low === high means an exact amount. */
export interface Range {
  low: number;
  high: number;
}
export type { Category, Unit };

/* ── Trip draft: everything a traveler can enter ─────────────────────── */
export interface PartyValue {
  adults: number;
  children: number;
  infants: number;
  childAges: (number | null)[];
  rooms: number | null;
}
export interface DraftCost {
  paymentEntered?: true;
  estimateHigh?: number;
  parts?: {key:"adult"|"child"|"infant"|"other"; price:number; estimateHigh?:number; paid:number; example?:true}[];
  example?:true;
  category: Category;
  price: number;
  unit: Unit;
  paid: number;
  currency: CurrencyCode;
}
export type Season = "spring" | "summer" | "fall" | "winter";
export interface TripDraft {
  country: string;
  places: string[];
  origin: string;
  days: number | null;
  startDate?: string;
  flexibleDates: boolean;
  /** Nights with no hotel to pay for, counted from day 1. Sent by the budget calculators, and dropped when the trip length changes. */
  overnightAfterDays?: number[];
  party: PartyValue;
  /** The sentence named people in a way we couldn’t count, so the form has to ask. Cleared once someone sets or confirms it. */
  partyUnclear?: boolean;
  budget: number | null;
  currency: CurrencyCode;
  costs: DraftCost[];
  unknown: Category[];
  /** Set when the traveler chose the simpler lodging range. */
  comfort?: "economy";
  /** What the budget covers. Empty means the whole trip. Kept from a saved trip, and shown, never changed silently. */
  scope?: "total" | "land" | "remaining";
  /** Only asked when there is no start date. */
  season?: Season;
  pace: "relaxed" | "moderate" | "packed";
  interests: string[];
}
export type DraftField = "country" | "origin" | "days" | "season" | "people" | "party" | "rooms" | "budget" | "prices";

/* ── Decision ───────────────────────────────────────────────────────── */
export type VerdictKind = "fits" | "tight" | "over" | "incomplete";
export type CostStatus = "confirmed" | "estimated" | "missing" | "excluded";
export interface CostLineView {
  calculatorEstimate?: boolean;
  example?:true;
  provider?:boolean;
  id: string;
  category: Category;
  label: string;
  place?: string;
  /** "2 rooms × 6 nights". Always says what the amount covers. */
  covers: string;
  /** "$50 – $350 per room, per night" */
  each?: string;
  status: CostStatus;
  amount: Range | null;
  paid: number;
  /** Set when the price was entered in another currency. */
  entered?: string;
  rateNote?: string;
  /** The whole amount the traveler entered, before any conversion, in minor units. */
  own?: { amount: number; paid: number; currency: CurrencyCode };
  /** A protected booking, or a cost this budget doesn’t cover. The save endpoint refuses changes. */
  locked: boolean;
}
export interface MissingView {
  id: string;
  text: string;
  category?: Category;
  kind: "cost" | "rate" | "detail";
}
export interface DecisionView {
  kind: VerdictKind;
  /** Priced costs already pass the budget, though some prices are still missing. */
  unlikely: boolean;
  currency: CurrencyCode;
  budget: number;
  scope: "total" | "land" | "remaining";
  total: Range | null;
  /** True while any price or detail is missing. Totals are then "at least". */
  incomplete: boolean;
  /** True only while a price is missing. A detail to confirm doesn’t make the total smaller. */
  missingPrices: boolean;
  /** Main costs this budget leaves out, such as flights. The answer has to say so. */
  leftOut: string[];
  /** The high end is more than double the low end. */
  wide: boolean;
  /** What the engine compared with the budget. For a remaining budget that is what is left to pay, not the full cost. */
  compared: { range: Range | null; paid: number };
  paid: number;
  remaining: Range | null;
  /** Cost minus budget. Negative is money left. */
  difference: Range | null;
  lines: CostLineView[];
  missing: MissingView[];
  /** The estimated category with the largest gap between low and high. */
  widest?: { category: Category; label: string; gap: number; share: number };
  reliability: string;
  schedule: { state: string; reasons: string[] };
  party: { adults: number; children: number; infants: number; travelers: number; rooms: number };
  days: number;
  nights: number;
  stops: { name: string; country: string; days: number; nights: number; subtotal: Range | null }[];
  shared: Range | null;
  assumptions: string[];
}

/* ── Adjustment ─────────────────────────────────────────────────────── */
export type AdjustmentOutcome = "guaranteed" | "possible" | "no_saving" | "equivalent" | "more_expensive" | "insufficient";
export interface AdjustmentView {
  outcome: AdjustmentOutcome;
  currency: CurrencyCode;
  change: string;
  original: Range;
  revised: Range;
  originalTotal: Range | null;
  revisedTotal: Range | null;
  savings: Range | null;
  canApply: boolean;
  /** From the existing comparison response. Applying is never offered without saying what it uses. */
  credit: boolean;
  canSave: boolean;
  /** Sent back unchanged when applying, so the server applies exactly what was compared. */
  key?: string;
  /** What `originalTotal` and `revisedTotal` add up. */
  totals: "trip" | "left to pay";
  keeps: string[];
  uncertainty: string;
}

/* ── Trips ──────────────────────────────────────────────────────────── */
export interface ActivityView {
  id: string;
  part: "Morning" | "Afternoon" | "Evening" | "Time open";
  time?: string;
  title: string;
  note?: string;
  kind: "activity" | "meal" | "transport" | "rest";
  minutes?: number;
  cost?: number | null;
  /** "reserved" only when the traveler entered a reservation. */
  status: "suggested" | "reserved" | "unavailable" | "open";
  travel?: string;
  /** A real photo of this exact place, when there is one. Use at most one a day. */
  photo?: PlaceKey;
}
export interface DayView {
  note?:string;
  day: number;
  date?: string;
  place: string;
  title: string;
  kind?: "arrival" | "departure" | "transfer";
  items: ActivityView[];
}
export type PlaceKey = keyof typeof import("./assets/photos").photos;
export interface TripSummaryView {
  watchable?:boolean;
  id: string;
  title: string;
  places: string[];
  photo?: PlaceKey;
  /** Each place in order, with the days spent there. */
  stops?: { name: string; days: number; photo?: PlaceKey }[];
  startDate?: string;
  days: number;
  travelers?: number;
  ongoing?: boolean;
  canDiscard?: boolean;
  scope?: "land" | "remaining" | "total";
  incomplete?: boolean;
  state: "saved" | "draft" | "example" | "past";
  verdict?: VerdictKind;
  unlikely?: boolean;
  wide?: boolean;
  cost?: string;
  fit?: { total: Range | null; budget: number; paid: number; currency: CurrencyCode };
  next?: string;
  updated: string;
}

/* ── Free tools. ST-2B's `src/lib/tools` does every calculation. These are its inputs, and views of its results. ── */
export type ToolFields = Record<string, string>;
export type ResultState = "empty" | "invalid" | "ready";
export interface CalculatorResult<T> {
  state: ResultState;
  message?: string;
  data?: T;
}
/** Adds up only what the traveler typed. It is a subtotal until nothing is missing, and never a trip estimate. */
export interface BudgetToolView {
  kind: VerdictKind;
  currency: CurrencyCode;
  /** 0 when no budget has been entered. */
  budget: number;
  travelers: number;
  days: number;
  entered: Range;
  /** True while a main cost has no price. `entered` is then a subtotal. */
  partial: boolean;
  confirmed: number;
  estimated: Range | null;
  paid: number;
  remaining: Range;
  /** `entered` minus the budget. */
  difference: Range;
  perTraveler: Range;
  perDay: Range;
  lines: { key: string; label: string; covers: string; amount: Range; paid: number; confirmed: boolean }[];
  missing: { key: string; label: string }[];
  largest?: { key: string; label: string; amount: Range };
  /** Family tool only: what adults, children, infants and the whole group add up to. */
  groups: { label: string; amount: Range }[];
}
export interface DailyToolView {
  currency: CurrencyCode;
  /** Money left after spending, bookings still to pay and the reserve. Negative when overcommitted. */
  balance: number;
  perDay: number | null;
  perPerson: number | null;
  oneMoreDay: number | null;
  daysLeft: number;
  travelers: number;
  parts: { label: string; amount: number; kind: "spent" | "owed" | "reserve" | "left" }[];
}
export interface SavingsToolView {
  currency: CurrencyCode;
  target: number;
  saved: number;
  paid: number;
  extra: number;
  gap: number;
  /** What is left to pay for the trip, whether or not it is saved. */
  stillToPay: number;
  progress: number;
  daysLeft: number;
  deadline: string;
  frequency: "weekly" | "monthly";
  weekly: { amount: number | null; deposits: number };
  monthly: { amount: number | null; deposits: number };
}
export interface SplitExpense {
  id: string;
  label: string;
  amount: number;
  paidBy: string;
  sharedBy: string[];
  /** Equal when missing. Personal costs are left out of the shared total. */
  mode?: "equal" | "shares" | "personal";
  shares?: Record<string, number>;
  category?: SplitCategory;
}
export type SplitCategory = "food" | "stay" | "ride" | "activity" | "other";
export interface SplitToolView {
  currency: CurrencyCode;
  total: number;
  people: { name: string; paid: number; share: number; balance: number }[];
  repayments: { from: string; to: string; amount: number }[];
}

/* ── Commerce and account ───────────────────────────────────────────── */
export type ProductKey = "per_trip" | "first_trip" | "premium_trip" | "trip_pack" | "pro_monthly" | "pro_yearly";
/** One price as the server supplies it. The screen formats it and never works out or guesses an amount. */
export interface PriceView {
  /** In the currency’s smallest unit. */
  amount: number;
  currency: CurrencyCode;
  every: "once" | "month" | "year";
  /** Full plans included. Null when there is no monthly limit. */
  trips: number | null;
}
/** A product missing from a ready list has no price yet, so it can’t be bought. */
export type PriceList = { state: "loading" } | { state: "unavailable" } | { state: "ready"; items: Partial<Record<ProductKey, PriceView>> };
export type AccessView =
  /** `resets` is the day the next free plan is available, such as "January 1". */
  | { kind: "free"; used: number; limit: number; resets?: string }
  | { kind: "purchased"; trip?: string }
  | { kind: "credits"; count: number }
  /** `ends` replaces the renewal once someone has canceled. */
  | { kind: "subscription"; product?: "pro_monthly" | "pro_yearly"; renews?: string; ends?: string; price?: PriceView };
export type CheckoutState = "failed" | "canceled" | "pending" | "declined" | "confirmed" | "unavailable" | "unverified";

export interface CommercialView {
  prices: PriceList;
  access?: AccessView;
  credits?: number;
  disabled: boolean;
  paused: boolean;
  manage: boolean;
  status?: CheckoutState;
  pendingProduct?: ProductKey;
  review?: string;
}
