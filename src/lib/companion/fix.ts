import { createHmac } from "node:crypto";
import { environment } from "../environment";
import { digest } from "../st4b/store";
import { hasNepalEvidence, nepalClarification } from "../nepal/identity";
import { correctCosts } from "../decision/correction";
import { scale } from "../decision/money";
import { feasibility } from "../decision/feasibility";
import { localDate } from "../decision/calendar";
import { assessment, balance, legacyDays, type Loaded } from "./workspace";
import { deadline, hhmm, protectedStop, stableClock, summarize } from "./today";
import type { FixRequest, Option, Proposal, StopItem } from "./contracts";
import type { Snapshot } from "../decision/snapshot";

export const sign = (owner: string, data: unknown) =>
  createHmac("sha256", environment().secret)
    .update("companion/v1/" + digest([owner, data]))
    .digest("hex");
type Candidate = { option: Option; snapshot: Snapshot; target: StopItem; replacement?: StopItem };
type Result = { proposal: Proposal; candidates: Candidate[] };
function refuse(conflict: string): Result {
  return {
    proposal: { conflict, question: "Which flexible stop or time constraint would you like to reconsider?" },
    candidates: [],
  };
}

// Only change an unpaid, attributed portion of a whole-trip activities line.
// Legacy item.estimatedCost is frequently a placeholder. Never subtract it.
function reprice(saved: Snapshot, delta: number) {
  if (!delta) return structuredClone(saved);
  const d = saved.decision;
  const line = d.lines.find((l) => l.category === "activities" && l.included);
  if (
    !line ||
    line.example ||
    line.source !== "customer" ||
    line.unit !== "trip" ||
    line.paid ||
    line.currency !== d.currency ||
    !line.original ||
    line.original.low + delta < 0 ||
    saved.input.details?.locked?.includes("activities")
  )
    return;
  const revised = correctCosts(saved, {
    budget: saved.input.budget,
    confirm: false,
    edits: [
      {
        mode: "total",
        category: "activities",
        paid: 0,
        currency: d.currency,
        price: (line.original.low + delta) / scale(d.currency),
      },
    ],
  });
  const before = d.compared,
    after = revised.decision.compared;
  if (
    !before ||
    !after ||
    after.low - before.low !== delta ||
    after.high - before.high !== delta ||
    revised.decision.paid !== d.paid ||
    (delta > 0 && (d.incomplete || !d.comparable || after.high > d.budget))
  )
    return;
  return revised;
}

export function propose(
  load: Loaded,
  request: FixRequest,
  now: Date,
  expires = now.getTime() + 600000,
): Result {
  const { view, current, trip, evidence, assessed } = load,
    c = view.context;
  if (c.restricted || hasNepalEvidence(request.detail)) return refuse(nepalClarification);
  const t = summarize(c, now, request.date, true);
  if (t.conflict) return refuse(t.conflict);
  if (!view.canAdjust || !current || !trip.userId || !assessed)
    return refuse("Open a current editable itinerary with included changes. No credit has been used.");
  if (
    evidence.obligations?.some((b) => b.type !== "stay") ||
    c.constraints.length ||
    c.reservations.length ||
    current.input.details?.locked?.includes("activities") ||
    current.decision.lines.some((l) => l.category === "activities" && l.paid > 0)
  )
    return refuse("Check the booking, payment or explicit constraint before editing.");
  const day = c.days.find((d) => d.date === request.date);
  if (
    !day ||
    !stableClock(day) ||
    !day.zone ||
    !t.actions.length ||
    localDate(now.toISOString(), day.zone) > request.date
  )
    return refuse("Select a remaining day with confirmed local times and a flexible stop.");
  const active = t.clock ?? 0;
  const since = active + (request.delayMinutes ?? 0);
  if ((request.trigger === "late" || request.trigger === "missed_transport") && request.delayMinutes == null)
    return refuse("How many minutes until you can continue from the same transfer point?");
  if (request.trigger === "missed_transport" && day.items.some((i) => i.type === "transport" && !i.completed))
    return refuse("Confirm a replacement transfer and arrival before changing this day.");
  if (["other", "skip", "closed"].includes(request.trigger) && !request.itemId)
    return refuse("Which optional activity should be skipped?");
  const candidates: Candidate[] = [];
  const targets = t.remaining.filter(
    (i) =>
      i.type === "activity" &&
      !protectedStop(i) &&
      i.start! >= active &&
      (!request.itemId || i.id === request.itemId) &&
      (request.trigger !== "rain" || i.outdoor === true || (request.itemId === i.id && i.outdoor !== false)) &&
      (request.trigger !== "less_walking" || (i.walkingMinutes ?? 0) > 0) &&
      (request.trigger !== "spend_less" || (i.costMinor ?? 0) > 0),
  );
  if (request.trigger === "spend_less") targets.sort((a, b) => b.costMinor! - a.costMinor!);
  if (request.trigger === "less_walking") targets.sort((a, b) => b.walkingMinutes! - a.walkingMinutes!);
  const target = targets[0];
  if (!target)
    return refuse(
      "No matching optional activity is safe to change. Paid, locked, completed and booked stops stay in place.",
    );
  const others = day.items.filter((i) => i.id !== target.id);
  const next = others.filter((i) => i.start! >= target.end!).sort((a, b) => a.start! - b.start!)[0];
  if (next && protectedStop(next) && !next.transfer)
    return refuse("Confirm the transfer and arrival buffer for the next commitment.");
  const transit = c.transferMinutes ?? 0;
  const cutoff = Math.min(
    next ? Math.min(deadline(next) ?? next.start!, next.start! - transit) : 1440,
    day.number === current.input.days ? (c.departure ?? 1440) : 1440,
  );
  const earliest = Math.max(
    since,
    day.number === 1 ? (c.arrival ?? 0) : 0,
    ...others.filter((i) => i.end! <= target.start!).map((i) => i.end! + transit),
  );
  if (earliest > cutoff || others.some((i) => !i.completed && i.start! >= active && i.start! < since))
    return refuse("The delay conflicts with a remaining stop or its transfer. Confirm arrival first.");
  if (
    current.input.details?.mode === "air" &&
    ((day.number === 1 && c.arrival == null) || (day.number === current.input.days && c.departure == null))
  )
    return refuse("Confirm flight timing on the travel day first.");
  const e = evidence.items[target.id];
  if (request.trigger === "other" && !request.detail?.trim())
    return refuse("Describe what changed before dropping this stop.");
  if (target.transfer || (e?.expires && Date.parse(e.expires) <= now.getTime()))
    return refuse("Confirm the affected route information first.");
  function consider(replacement?: StopItem, moved = false) {
    if (replacement?.costMinor && target.costMinor === undefined) return;
    const delta = (replacement?.costMinor ?? 0) - (target.costMinor ?? 0);
    if (request.trigger === "spend_less" && delta >= 0) return;
    const revised = reprice(current!, delta);
    if (!revised) return;
    const after = day!.items.flatMap((i) => (i.id !== target.id ? [i] : replacement ? [replacement] : []));
    const days = c.days.map((d) => (d.id === day!.id ? { ...d, items: after } : d));
    const f = feasibility(revised.input, legacyDays(days), c.destinations.length, revised.decision.nights);
    if (f.state === "Unrealistic" || f.reasons.includes("Required break missing")) return;
    revised.decision.feasibility = f;
    const check = assessment(revised, { ...c, days }, now, assessed!.plan);
    if (
      !check.protection.ok ||
      check.protection.review?.length ||
      check.combined.holds.length ||
      ["conflict", "possible_conflict"].includes(check.combined.status) ||
      ["invalid_input", "held", "conflict"].includes(check.personal.status) ||
      check.personal.issues.some(
        (i) =>
          i.severity === "blocking" || (!c.preferenceIssues.includes(i.code) && i.strength === "essential"),
      )
    )
      return;
    const change: Omit<Option, "token"> = {
      request,
      tripId: c.tripId,
      variant: moved ? "later" : replacement ? "indoor" : "open_time",
      before: day!.items,
      after,
      stays: others.map((i) => i.title),
      moves: moved ? [target.title] : [],
      removed: moved ? [] : [target.title],
      costDeltaMinor: delta,
      minutesDelta: (replacement?.duration ?? 0) - target.duration,
      consequence: moved
        ? "Start later within the recorded opening window. Keep the same place and duration."
        : replacement
          ? "Replace the optional stop. Keep the same transfer point."
          : "Leave this slot open for rest or extra transfer time.",
      uncertainty: "External bookings stay unchanged. No refund is assumed. Verify conditions before leaving.",
      expires,
      credit: false,
      budget: balance(revised, evidence.obligations),
    };
    const token = sign(trip.userId!, [c.revision, change]);
    candidates.push({ option: { ...change, token }, snapshot: revised, target, replacement });
  }
  if (
    request.trigger === "late" &&
    e?.flexibleWindow?.on === request.date &&
    e.expires &&
    target.duration > 0
  ) {
    const start = Math.max(earliest, e.flexibleWindow.open),
      end = start + target.duration;
    if (start > target.start! && end < 1440 && end <= Math.min(cutoff, e.flexibleWindow.close))
      consider({ ...target, start, end, timeSlot: hhmm(start) + "-" + hhmm(end) }, true);
  }
  if (request.trigger === "rain" || request.trigger === "closed")
    for (const a of e?.alternatives ?? []) {
      if (
        a.verifiedOpenOn !== request.date ||
        Date.parse(a.expires) <= now.getTime() ||
        a.start < Math.max(earliest, target.start!, a.open) ||
        a.start + a.duration > Math.min(cutoff, a.close, 1439) ||
        a.currency !== c.currency ||
        a.partySize !== c.travelers ||
        c.preferences.accessibility.some((need) => !a.access.includes(need)) ||
        hasNepalEvidence(a.title)
      )
        continue;
      consider({
        id: target.id,
        type: "activity",
        orderIndex: target.orderIndex,
        title: a.title,
        description: "Indoor option at the same transfer point.",
        duration: a.duration,
        start: a.start,
        end: a.start + a.duration,
        timeSlot: hhmm(a.start) + "-" + hhmm(a.start + a.duration),
        locked: false,
        paid: false,
        booked: false,
        completed: false,
        costMinor: a.costMinor,
        walkingMinutes: a.walk,
        outdoor: false,
      });
      if (candidates.length) break;
    }
  consider();
  if (!candidates.length)
    return refuse("No option meets the recorded budget, preferences, booking and timing requirements.");
  return { candidates, proposal: { recommended: candidates[0].option, fallback: candidates[1]?.option } };
}
