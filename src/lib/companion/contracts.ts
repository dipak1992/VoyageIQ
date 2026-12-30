import type { Decision } from "@/lib/decision/engine";
import type { Range } from "@/lib/decision/money";

export const disruptions = [
  "late",
  "rain",
  "tired_children",
  "less_walking",
  "closed",
  "missed_transport",
  "spend_less",
  "break",
  "skip",
  "other",
] as const;
export type Trigger = (typeof disruptions)[number];
export type FixRequest = {
  tripId: string;
  date: string;
  trigger: Trigger;
  itemId?: string;
  detail?: string;
  delayMinutes?: number;
};
export type Media = { src: string; alt: string; kind: "illustration" | "licensed_photo" };
export type Point = { latitude: number; longitude: number };
export type Place = {
  directionBasis?: "verified_point" | "search";
  point?: Point;
  directions?: string;
  media?: Media;
};
export type StopItem = Place & {
  id: string;
  title: string;
  description: string;
  location?: string;
  timeSlot: string;
  type: "activity" | "transport" | "rest" | "meal";
  duration: number;
  orderIndex: number;
  start?: number;
  end?: number;
  costMinor?: number;
  walkingMinutes?: number;
  locked: boolean;
  booked: boolean;
  paid: boolean;
  completed: boolean;
  outdoor?: boolean;
  transfer?: { minutes: number; buffer: number };
};
export type Day = {
  id: string;
  number: number;
  date?: string;
  city: string;
  zone?: string;
  theme: string;
  items: StopItem[];
};
export type Budget = Pick<
  Decision,
  | "currency"
  | "budget"
  | "state"
  | "gaps"
  | "scope"
  | "total"
  | "paid"
  | "remaining"
  | "difference"
  | "incomplete"
  | "uncertainty"
  | "comparable"
  | "nextAction"
> & {
  paymentReview?: string;
  lines: {
    category: string;
    amount: Range | null;
    paid: number | null;
    included: boolean;
    protected: boolean;
    source: string;
  }[];
};
export type MayaContext = {
  tripId: string;
  revision: string;
  sequence: number;
  version: number;
  origin: string;
  travelers: number;
  kids?: number;
  infants?: number;
  preferences: { pace: string; interests: string[]; accessibility: string[]; dietary: string[] };
  constraints: string[];
  destinations: { name: string; country: string; zone?: string; slug: string }[];
  dates: { from?: string; to?: string };
  days: Day[];
  budget?: Budget;
  currency: string;
  budgetMinor?: number;
  lodging: { name: string; neighborhood?: string; type: string; stop: string }[];
  bookingReview?: boolean;
  bookings: { type: string; status: string; protected: boolean }[];
  savedPreferences?: { pace?: string; interests: string[]; travelerType?: string };
  reservations: { day: number; start: number; end: number }[];
  arrival?: number;
  departure?: number;
  transferMinutes?: number;
  review: string[];
  restricted: boolean;
  routeStatus: string;
  preferenceIssues: string[];
  feasibility?: Decision["feasibility"];
};
export type TodaySummary = {
  state: "before" | "active" | "between" | "completed" | "missing_itinerary" | "uncertain_time";
  date?: string;
  zone?: string;
  clock?: number;
  day?: number;
  destination?: string;
  now?: StopItem;
  next?: StopItem;
  leaveBy?: string;
  conflict?: string;
  reservations: MayaContext["reservations"];
  remaining: StopItem[];
  completed: StopItem[];
  protected: StopItem[];
  actions: Trigger[];
  budget?: Budget;
  uncertainty: string[];
};
export type Workspace = {
  context: MayaContext;
  today?: TodaySummary;
  destinations: (Place & {
    slug: string;
    restaurants: { name: string; meal: string; cuisine: string }[];
    days: number[];
  })[];
  notes: { day?: number; text: string }[];
  shared: boolean;
  public: boolean;
  role: "owner";
  history: { id: string; version: number; current: boolean }[];
  canAdjust: boolean;
  undo?: Approval;
};
export type Approval = { tripId: string; token: string; expires: number };
export type Option = Approval & {
  request: FixRequest;
  variant: "indoor" | "later" | "open_time";
  before: StopItem[];
  after: StopItem[];
  stays: string[];
  moves: string[];
  removed: string[];
  minutesDelta: number;
  costDeltaMinor: number;
  consequence: string;
  uncertainty: string;
  credit: false;
  budget?: Budget;
};
export type Proposal = { recommended?: Option; fallback?: Option; conflict?: string; question?: string };
export type Confirmation =
  | { action: "apply"; approval: Approval; request: FixRequest; variant: Option["variant"]; confirm: true }
  | { action: "undo"; approval: Approval; confirm: true };
export type Receipt = { tripId: string; replayed: boolean; credit: false };
export type MayaAnswer = {
  intent: string;
  direct: string;
  facts: string[];
  uncertainty: string;
  next: string;
  calculation?: Budget;
  proposal?: Proposal;
  tripId?: string;
  revision?: string;
};
export type MayaRequest =
  | {
      mode: "saved" | "active";
      tripId: string;
      question: string;
      date?: string;
      interpretConsent?: "question-only-v1";
    }
  | { mode: "general" | "planning"; question: string };
export type Capabilities = {
  maya: boolean;
  contextual: boolean;
  recognition: boolean;
  social: boolean;
  generation: boolean;
  today: boolean;
  fix: boolean;
  routeEvidence: boolean;
  liveInformation: boolean;
  persistentMedia: false;
};
