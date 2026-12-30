import { z } from "zod";
import { shiftDate, localDate } from "../decision/calendar";
import { money, type Range } from "../decision/money";
import { hasNepalEvidence, nepalClarification } from "../nepal/identity";
import { summarize, protectedStop, hhmm } from "./today";
import { propose } from "./fix";
import type { Loaded } from "./workspace";
import type { MayaAnswer, Trigger } from "./contracts";

export const question = z.strictObject({
  mode: z.enum(["saved", "active"]),
  tripId: z.string().min(1).max(150),
  question: z.string().trim().min(1).max(1500),
  date: z.iso.date().optional(),
  interpretConsent: z.literal("question-only-v1").optional(),
});
export function answer(w: Loaded, q: z.infer<typeof question>, now: Date): MayaAnswer {
  const c = w.view.context,
    b = c.budget,
    text = q.question.toLowerCase();
  const reply = (
    intent: string,
    direct: string,
    uncertainty: string,
    next: string,
    more: Partial<MayaAnswer> = {},
  ): MayaAnswer => ({
    tripId: c.tripId,
    revision: c.revision,
    intent,
    direct,
    uncertainty,
    next,
    facts: [c.destinations.map((d) => d.name).join(" → "), c.travelers + " travelers"],
    ...more,
  });
  if (c.restricted || hasNepalEvidence(text))
    return reply("restricted", nepalClarification, "Suitability is unconfirmed.", "Use the Nepal planner.");
  if (/weather|forecast|traffic|open now|live price|available now|availability|opening hours/.test(text))
    return reply(
      "unknown",
      "I cannot verify live conditions.",
      "No live feed is connected.",
      "Check directly with the venue or operator.",
    );
  if (
    (c.bookingReview || b?.paymentReview) &&
    /paid|spent|pay|budget|afford|cost|missing|expense|balance|book|reserv|affected|miss|leave|depart|cheaper|reduce|save money|spend less/.test(
      text,
    )
  )
    return reply(
      "protection",
      "Reconcile booking and payment details for this version first.",
      b?.paymentReview ?? "Earlier booking evidence could not be matched.",
      "Check the commitments against the current itinerary.",
    );
  const number = /\bday\s*(\d+)\b/.exec(text);
  const cityDay = number ? c.days.find((d) => d.number === Number(number[1])) : undefined;
  const base = summarize(c, now, q.date);
  const zone =
    base.zone ?? (new Set(c.destinations.map((d) => d.zone)).size === 1 ? c.destinations[0]?.zone : undefined);
  const tomorrow = /tomorrow/.test(text);
  const date =
    tomorrow && zone
      ? shiftDate(localDate(now.toISOString(), zone), 1)
      : number
        ? cityDay?.date
        : (q.date ?? base.date);
  const t = summarize(c, now, date);
  const day = cityDay ?? c.days.find((d) => d.number === t.day);
  const unclear = () =>
    reply(
      "date",
      "I cannot identify that day reliably.",
      "A dated itinerary and a destination clock are needed.",
      "Which itinerary date should I use?",
    );
  if ((number && !cityDay) || (tomorrow && !zone)) return unclear();
  const trigger: Trigger | undefined = /walk/.test(text)
    ? "less_walking"
    : /rain/.test(text)
      ? "rain"
      : /tired|easier|break/.test(text)
        ? "break"
        : /reduce|cheaper|cut cost|save money|spend less/.test(text)
          ? "spend_less"
          : undefined;
  if (trigger) {
    const proposal = date ? propose(w, { tripId: c.tripId, date, trigger }, now).proposal : undefined;
    const option = proposal?.recommended;
    const flexible = b?.lines
      .filter(
        (l) =>
          l.included &&
          !l.protected &&
          l.amount &&
          l.amount.high > 0 &&
          ["food", "activities", "accommodation"].includes(l.category),
      )
      .sort((a, b) => b.amount!.high - a.amount!.high)[0];
    const review =
      trigger === "spend_less" && flexible && b && b.comparable
        ? "Compare the unpaid " +
          flexible.category +
          " allowance of " +
          money(flexible.amount!.high, b.currency) +
          " first. No saving is guaranteed."
        : "";
    return reply(
      trigger,
      option
        ? "Consider skipping " + option.removed[0] + ". " + option.consequence
        : review || proposal?.conflict || "Select a day to review optional stops.",
      proposal?.conflict ?? "No booking has changed.",
      option ? "Review before confirming." : (proposal?.question ?? "Which day should I check?"),
      { proposal, calculation: b },
    );
  }
  if (/paid|spent|pay |budget|afford|cost|missing|expense|remaining balance|left to/.test(text)) {
    if (!b)
      return reply(
        "budget",
        "There is no current comparable estimate.",
        "Saved costs are missing, outdated or examples.",
        "Review costs in the planner.",
      );
    const fmt = (n: number) => money(n, b.currency);
    const range = (r: Range) => (r.low === r.high ? fmt(r.low) : fmt(r.low) + " to " + fmt(r.high));
    const diff = b.difference;
    const amount = b.scope === "remaining" ? b.remaining : b.total;
    const over = diff && diff.low > 0 ? " Estimated overrun " + range(diff) + "." : "";
    const comparison =
      amount && b.comparable
        ? "The " +
          b.scope +
          " estimate for " +
          c.travelers +
          " travelers is " +
          range(amount) +
          " against " +
          fmt(b.budget) +
          "." +
          over
        : "A reliable comparison is unavailable.";
    const verdict = !b.comparable
      ? ""
      : b.incomplete
        ? " Check the missing costs first."
        : b.state === "WITHIN_BUDGET"
          ? " The estimate fits."
          : b.state === "TIGHT"
            ? " The range crosses the budget."
            : "";
    const paid =
      b.paid != null
        ? "Recorded payments in scope total " +
          fmt(b.paid) +
          "." +
          (b.remaining ? " Estimated remaining " + range(b.remaining) + "." : "")
        : "No comparable payment total is available.";
    const missing = b.gaps.length ? b.gaps.join(". ") : "No required expense is marked missing in this scope.";
    const direct = /paid|spent|left to|remaining balance/.test(text)
      ? paid
      : /missing|expense/.test(text)
        ? missing
        : comparison + verdict;
    return reply("budget", direct, b.uncertainty, b.nextAction, { calculation: b });
  }
  const secured = c.days
    .flatMap((d) =>
      d.items.filter(protectedStop).map((i) => "Day " + d.number + " " + i.title + " " + i.timeSlot),
    )
    .concat(c.bookings.filter((b) => b.protected).map((b) => b.type + " " + b.status))
    .concat(c.reservations.map((r) => "Day " + r.day + " reservation " + hhmm(r.start)));
  if (/book first|reserve first/.test(text))
    return reply(
      "priority",
      c.arrival == null
        ? "Confirm arrival and transfers before timed activities."
        : "Check the first fixed commitment and its transfer before optional activities.",
      "Availability and cancellation terms are unverified.",
      secured[0] ?? "Confirm lodging and transport directly.",
    );
  if (/miss|reserv|booked|affected|locked/.test(text))
    return reply(
      "protection",
      secured.length
        ? "Keep these commitments unchanged. " + secured.join(", ")
        : "No protected itinerary times are recorded.",
      "Missing a stop could affect onward travel. Cancellation and refund rules are unknown.",
      "Confirm any change with the operator.",
    );
  if (/busy|pace|packed/.test(text))
    return reply(
      "pace",
      c.feasibility?.state ?? "The day has not been assessed.",
      [...(c.feasibility?.reasons ?? []), ...c.preferenceIssues].join(". ") ||
        "Only saved durations were checked.",
      "Review optional stops and breaks.",
    );
  if (/leave|depart/.test(text))
    return reply(
      "departure",
      t.conflict ??
        (t.leaveBy
          ? "Leave by " + t.leaveBy + " destination time."
          : "No reliable leave-by time is available."),
      "Only recorded transfer time and buffer are included.",
      "Confirm the route and arrival buffer.",
    );
  if (/cities|destinations|route|transfer|where are we going/.test(text))
    return reply(
      "route",
      c.days
        .map(
          (d) =>
            "Day " +
            d.number +
            " " +
            d.city +
            d.items
              .filter((i) => i.type === "transport")
              .map((i) => " · " + i.title + " " + i.timeSlot)
              .join(""),
        )
        .join(", ") || "No itinerary saved.",
      "Transfer availability is unverified.",
      "Check the operator schedule.",
    );
  if (tomorrow || number || /today|next|doing|itinerary/.test(text)) {
    if (!day || !day.items.length) return unclear();
    return reply(
      "day",
      "Day " +
        day.number +
        " in " +
        day.city +
        ". " +
        day.items.map((i) => i.timeSlot + " " + i.title + (i.completed ? " (completed)" : "")).join(", "),
      t.conflict ?? t.uncertainty[0] ?? "These are planned times.",
      "Check reservations before leaving.",
    );
  }
  return reply(
    "unknown",
    "I can check your saved costs, activities or transfers.",
    "No live information was requested from a provider.",
    "Which part of this plan should I check?",
  );
}
