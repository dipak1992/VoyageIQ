// Stable issue codes. Codes and ids are part of the public contract: add, never rename.
export type IssueClass = "confirmed_conflict" | "potential_conflict" | "missing_information" | "soft_preference" | "verified";
export type Severity = "blocking" | "important" | "advisory";
export type Area = "schedule" | "journey" | "stay" | "place" | "party" | "booking" | "quality" | "price" | "candidate";

const registry = {
  TIME_INVALID: ["schedule", "Correct the date, time or time zone."],
  TIME_AMBIGUOUS: ["schedule", "Say which of the two clock times applies."],
  TIME_RANGE_INVALID: ["schedule", "Correct the start or end time."],
  TIMEZONE_UNKNOWN: ["schedule", "Add the time zone for each place."],
  DURATION_EXCEEDS_SLOT: ["schedule", "Allow more time or shorten the activity."],
  ACTIVITY_OVERLAP: ["schedule", "Move or remove one of these."],
  BOOKING_OVERLAP: ["booking", "Keep the confirmed booking and move the other item, or ask the provider about a change."],
  REST_OVERLAP: ["party", "Move the activity outside the reserved rest time."],
  TRANSFER_TOO_SHORT: ["schedule", "Allow more time between these."],
  TRANSFER_DURATION_UNKNOWN: ["schedule", "Check how long it takes to get between these."],
  TRANSFER_FITS: ["schedule", "No change needed."],
  TERMINAL_TRANSFER_UNKNOWN: ["schedule", "Check the time needed to reach or leave the station or airport."],
  CONNECTION_UNKNOWN: ["schedule", "Check the minimum connection time with the operator."],
  LEG_ARRIVES_BEFORE_DEPARTURE: ["journey", "Correct the departure or arrival time."],
  LEG_DURATION_MISMATCH: ["journey", "Check the scheduled times against the stated duration."],
  ARRIVAL_TIME_UNKNOWN: ["journey", "Add the arrival time."],
  DEPARTURE_TIME_UNKNOWN: ["journey", "Add the departure time."],
  ACTIVITY_BEFORE_ARRIVAL: ["schedule", "Move the activity after arrival."],
  ACTIVITY_AFTER_DEPARTURE: ["schedule", "Move the activity before departure."],
  OUTSIDE_TRIP_DATES: ["schedule", "Move this inside the trip dates."],
  OUTSIDE_OPENING_HOURS: ["schedule", "Choose a time when the place is open."],
  OPENING_HOURS_UNKNOWN: ["schedule", "Check opening times before relying on this."],
  ACTIVITY_TIME_UNKNOWN: ["schedule", "Add start and end times so clashes can be checked."],
  BOOKING_LOCATION_UNKNOWN: ["booking", "Say which stop this booking is in."],
  BOOKING_SPAN_UNKNOWN: ["booking", "Say whether this booking takes up your time, or only its start and end do."],
  GROUP_ASSIGNMENT_UNKNOWN: ["party", "Say who takes part in each plan."],
  GROUP_SPLIT_UNSUPPORTED: ["party", "Check each part of the group's day separately."],
  AUTHORIZATION_INSUFFICIENT: ["booking", "Ask the customer again, for this booking, this change and this version of the plan."],
  PRICE_CANCELLED: ["price", "Confirm whether this cost still applies. No refund is assumed."],
  PRICE_CANCELLATION_UNPROVEN: ["price", "Keep the booking until its cancellation is confirmed."],
  OUTBOUND_LEG_MISSING: ["journey", "Add how the group reaches the first stop."],
  INTERCITY_LEG_MISSING: ["journey", "Add how the group travels between these stops."],
  RETURN_LEG_MISSING: ["journey", "Add how the group gets home from the last stop."],
  RETURN_UNKNOWN: ["journey", "Confirm whether this trip returns home."],
  TRANSPORT_MODE_UNKNOWN: ["journey", "Confirm the type of transport."],
  LEG_DISCONTINUOUS: ["journey", "Start each leg where the previous one ended."],
  LEG_REVERSED: ["journey", "Check the direction of this leg."],
  RETURN_HOME_EARLY: ["journey", "Remove the homeward leg, or move it after the last stop."],
  LEG_DUPLICATED: ["journey", "Keep one copy of this leg."],
  TRANSFER_DATE_MISMATCH: ["journey", "Match the travel date to the stop dates."],
  TRANSPORT_COST_DUPLICATED: ["price", "Count this leg in one price only."],
  DEPARTURE_TEXT_TOO_EARLY: ["journey", "Describe the move to the next stop, not a trip home."],
  FLIGHT_ASSUMED: ["journey", "Remove the airport instruction until the transport is known."],
  NIGHTS_INCONSISTENT: ["stay", "Match nights at each stop to the trip length."],
  STAY_DATES_INVALID: ["stay", "Correct the check-in or checkout date."],
  STAY_MISSING: ["stay", "Add where the group stays."],
  NIGHT_UNCOVERED: ["stay", "Add lodging, or confirm the night is spent travelling."],
  STAY_OVERLAP: ["stay", "Check whether both stays are needed."],
  STAY_OUTSIDE_STOP: ["stay", "Match the stay to the dates at this stop."],
  STAY_OCCUPANCY: ["stay", "Add a room or choose one that sleeps the group."],
  STAY_ROOMS_MISMATCH: ["stay", "Match the room count to the group's plan."],
  CHECK_IN_WAIT: ["stay", "Ask about early check-in or bag storage."],
  ACTIVITY_WRONG_STOP: ["place", "Move the activity to the stop where the group is that day."],
  TOWN_UNRESOLVED: ["place", "Check which town this is in."],
  SAME_DAY_CITIES: ["place", "Add the travel between these cities, or move one."],
  PLACE_LABEL_CONFLICT: ["place", "Confirm which place is meant."],
  COORDINATES_INVALID: ["place", "Remove or correct the coordinates."],
  BOOKING_LOCATION_MISMATCH: ["booking", "Check the address on the booking."],
  NEPAL_REVIEW: ["party", "Use the Nepal planner and review its restrictions."],
  CHILD_AGES_MISSING: ["party", "Add the age of each child."],
  REST_SHORT: ["party", "Keep more free time on this day."],
  MEAL_WINDOW_BUSY: ["party", "Leave time for a meal in this window."],
  ACTIVITY_TOO_LONG: ["party", "Shorten or split the activity."],
  DAY_TOO_FULL: ["party", "Move an activity to a lighter day."],
  ACCESS_UNVERIFIED: ["party", "Ask each place about the need before booking."],
  ACCESS_NOT_MET: ["party", "Choose a place that meets the need."],
  CUSTOMER_NOTES: ["party", "Check the plan against these notes."],
  ACTIVITY_DUPLICATE: ["quality", "Replace the repeat or explain why it is intended."],
  TEMPLATE_ACROSS_STOPS: ["quality", "Use something specific to each stop."],
  DAY_TEMPLATE_REPEATED: ["quality", "Vary the plan between these days."],
  ARRIVAL_TEMPLATE_REPEATED: ["quality", "Use arrival and departure wording once each."],
  MEAL_PLACEHOLDER: ["quality", "Name a sourced place, or leave the meal open."],
  GENERIC_DESCRIPTION: ["quality", "Describe the activity itself, or leave the text out."],
  PLACE_UNVERIFIED: ["quality", "Show the place as unverified."],
  RATING_UNSUPPORTED: ["quality", "Remove the rating or add its source."],
  AVAILABILITY_UNSUPPORTED: ["quality", "Say it needs checking, or add a dated source."],
  RESERVATION_UNSUPPORTED: ["quality", "Do not call this reserved without a booking."],
  PRICE_CLAIM_UNSUPPORTED: ["quality", "Remove the price promise."],
  SAFETY_CLAIM_UNSUPPORTED: ["quality", "Remove the safety claim."],
  BOOKING_TIME_CHANGED: ["booking", "Restore the booked time."],
  BOOKING_REMOVED: ["booking", "Restore the booking."],
  BOOKING_LOCATION_CHANGED: ["booking", "Restore the booked location."],
  BOOKING_PROTECTION_REMOVED: ["booking", "Restore the booking's protection."],
  BOOKING_PAYMENT_LOST: ["booking", "Restore the amount already paid."],
  BOOKING_UNVERIFIED: ["booking", "Show this as a suggestion until it is booked."],
  BOOKING_DETAILS_CHANGED: ["booking", "Restore the booking's details."],
  BOOKING_DUPLICATE: ["booking", "Keep one record of each booking."],
  BOOKING_LINK_MOVED: ["booking", "Match the itinerary entry to its booking."],
  PRICE_EXPIRED: ["price", "Get a new price before relying on this one."],
  PRICE_STALE: ["price", "Check this price again."],
  PRICE_DATES_CHANGED: ["price", "Check this price for the new dates."],
  PRICE_PARTY_CHANGED: ["price", "Check this price for the current group and rooms."],
  PRICE_CONFLICT: ["price", "Confirm which price is right."],
  PRICE_CURRENCY_UNKNOWN: ["price", "Enter the amount in the trip currency."],
  PRICE_DATE_INVALID: ["price", "Correct the date this price was seen."],
  PRICE_NOT_IN_TOTAL: ["price", "Add this amount to the trip, or say it no longer applies."],
  PRICE_LOST: ["price", "Restore the amount the customer confirmed."],
  CANDIDATE_INVALID: ["candidate", "Return the required structure only."],
  CANDIDATE_TRIP_MISMATCH: ["candidate", "Use the requested trip and stops, in order."],
  CANDIDATE_UNTRUSTED_TEXT: ["candidate", "Remove links, contact details and instructions from the text."],
  CANDIDATE_CLAIM: ["candidate", "Suggest the activity only. Leave out prices, ratings, bookings, transport, access, health and safety."],
  CANDIDATE_PRICE_IGNORED: ["candidate", "Do not supply prices. They need a source."],
} as const satisfies Record<string, readonly [Area, string]>;

export type IssueCode = keyof typeof registry;
export const issueCodes = Object.keys(registry) as IssueCode[];
export type Issue = {
  /** Stable for the same problem with the same items. */
  id: string;
  code: IssueCode; class: IssueClass; severity: Severity; area: Area;
  affected: string[]; evidence: string[];
  reason: string; suggestion: string;
  needsInput: boolean;
  facts: Record<string, string | number>;
};
const severities: Record<IssueClass, Severity> = { confirmed_conflict: "blocking", potential_conflict: "important",
  missing_information: "important", soft_preference: "advisory", verified: "advisory" };
type Extra = Partial<Pick<Issue, "severity" | "evidence" | "needsInput" | "facts" | "suggestion">>;

export function issue(code: IssueCode, kind: IssueClass, affected: string[], reason: string, extra: Extra = {}): Issue {
  const ids = [...new Set(affected)].sort();
  const [area, suggestion] = registry[code];
  return { id: code + (ids.length ? ":" + ids.join("+") : ""), code, class: kind, area, affected: ids, reason,
    severity: extra.severity ?? severities[kind], evidence: [...new Set(extra.evidence ?? [])].sort(),
    suggestion: extra.suggestion ?? suggestion, needsInput: extra.needsInput ?? kind === "missing_information", facts: extra.facts ?? {} };
}

const classes: IssueClass[] = ["confirmed_conflict", "potential_conflict", "missing_information", "soft_preference", "verified"];
const ranks: Severity[] = ["blocking", "important", "advisory"];
/** One entry per id, in a fixed order that does not depend on input order. */
export function tidy(list: Issue[]): Issue[] {
  const seen = new Map<string, Issue>();
  for (const i of list) {
    const old = seen.get(i.id);
    if (!old || classes.indexOf(i.class) < classes.indexOf(old.class)) seen.set(i.id, i);
  }
  return [...seen.values()].sort((a, b) => classes.indexOf(a.class) - classes.indexOf(b.class) ||
    ranks.indexOf(a.severity) - ranks.indexOf(b.severity) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
