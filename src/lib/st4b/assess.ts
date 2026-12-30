import { transport } from "./transport";
import { isDeepStrictEqual as same } from "node:util";
import {
  assessTrip,
  checkProtection,
  lostAmounts,
  planFromSnapshot,
  type TripPlan,
  type TravelDecision,
} from "@/travel-intelligence";
import { enrich, type Facts } from "./facts";
import { labels, type Category } from "../decision/categories";
import { snapshot as validate, type Snapshot } from "../decision/snapshot";
import { hasNepalEvidence } from "../nepal/identity";
import { money, moneyRange } from "@/experience/format";
import { capture, reconcile, dateReview, type Ledger } from "./ledger";

type Saved = { snapshot: Snapshot; ledger: Ledger };
export type Job = {
  request?: string;
  snapshot: Snapshot;
  series: string;
  revision: string;
  now: string;
  routing?: boolean;
  preferences?: import("@/travel-personalization").Profile;
  facts?: Facts;
  saved?: Ledger;
  before?: Saved;
  change?: Category | "dates" | "budget";
};
export type Insight = {
  version: "st4b.1";
  title: string;
  detail: string;
  next: string;
  field?: Category;
  timing: string;
  connection?: string;
  party: string;
  hold: boolean;
};
function decision(s: Snapshot, l: Ledger, now: string) {
  if (
    !validate(s) ||
    s.decision.party.adults !== s.input.details?.adults ||
    s.decision.party.kids !== s.input.kids ||
    s.decision.party.infants !== (s.input.details?.infants ?? 0) ||
    s.decision.party.rooms !== (s.input.details?.rooms ?? Math.ceil(s.input.travelers / 2)) ||
    s.decision.party.adults + s.decision.party.kids + s.decision.party.infants !== s.input.travelers ||
    s.decision.allocations.some((a) => a.country !== s.input.destinationCountry) ||
    l.plan.trip.startOn !== (s.input.departureDate ?? "day-1") ||
    l.plan.trip.stops.some(
      (p, i) =>
        p.country !== s.decision.allocations[i]?.country || p.days !== s.decision.allocations[i]?.days,
    )
  )
    throw Error("Review snapshot");
  return assessTrip({
    snapshot: s,
    plan: l.plan,
    evidence: l.prices,
    previous: l.previous,
    policy: {},
    rates: s.decision.lines.flatMap((x) => (x.rate ? [x.rate] : [])),
    now,
  });
}

function review(snapshot: Snapshot, l: Ledger, d: TravelDecision, now: string) {
  const texts: string[] = [];
  JSON.stringify(snapshot.input, (_, v) => {
    if (typeof v === "string") texts.push(v);
    return v;
  });
  if (hasNepalEvidence(...texts) || !d.financial || d.restriction.state !== "none")
    return "Confirm the destination and review Nepal restrictions.";
  const { specificDestination, details } = snapshot.input;
  const names = (name: string) => name.split(",").map((x) => x.trim().toLowerCase());
  if (
    specificDestination?.trim() &&
    details?.destinations?.length &&
    !same(
      names(specificDestination),
      details.destinations.map((x) => x.trim().toLowerCase()),
    )
  )
    return "Which destination and country should we use for these stops?";
  const known: Record<string, string[]> = {
    Portugal: ["Lisbon", "Porto", "Portugal"],
    Japan: ["Tokyo", "Kyoto", "Osaka", "Japan"],
    Thailand: ["Bangkok", "Chiang Mai", "Thailand"],
  };
  if (l.plan.trip.stops.some((p) => !known[p.country ?? ""]?.includes(p.name)))
    return "Confirm the city and country before comparing.";
  return reconcile(snapshot, l, d, now);
}

function present(s: Snapshot, d: TravelDecision, warning?: string): Insight {
  const status = (k: TravelDecision["party"]["status"]) =>
    ({
      NOT_CHECKED: "not checked",
      NO_CONFLICT_FOUND: "no conflict found in supplied details",
      CONFLICT: "conflict",
      POSSIBLE_CONFLICT: "possible conflict",
      NEEDS_INFORMATION: "details needed",
    })[k];
  const base = {
    version: "st4b.1" as const,
    timing: status(d.schedule.status),
    party: status(d.party.status),
  };
  const f = d.financial;
  if (warning || !f)
    return {
      ...base,
      hold: true,
      title: "Needs review",
      detail: "We can’t compare this trip yet.",
      next: warning ?? "Confirm the route.",
    };
  const a = s.decision,
    c = a.currency,
    fmt = (n: number) => money(n, c);
  const missing = a.lines.filter((x) => x.included && !x.converted);
  const editable = (cat: Category) =>
    !s.input.details?.locked?.includes(cat) && !a.lines.some((x) => x.category === cat && x.paid > 0);
  const largest = f.largest,
    lines: string[] = [];
  const field =
    missing.find((x) => x.category === "intercity" && editable(x.category))?.category ??
    missing.find((x) => editable(x.category))?.category ??
    f.categories.filter((x) => editable(x.category)).sort((x, y) => y.amount.high - x.amount.high)[0]
      ?.category;
  if (f.total)
    lines.push(
      (a.incomplete ? "Priced so far" : a.scope === "land" ? "Land costs" : "Whole party") +
        " " +
        moneyRange(f.total, c) +
        (a.scope === "remaining" ? " · Remaining budget " : " · Budget ") +
        fmt(a.budget) +
        ".",
    );
  if (a.compared && a.comparable) {
    const lo = a.compared.low - a.budget,
      hi = a.compared.high - a.budget;
    if (lo > 0)
      lines.push(
        (a.incomplete ? "Current estimates are already " : "") +
          moneyRange({ low: lo, high: hi }, c) +
          " over budget.",
      );
    else if (hi > 0 && !a.incomplete) lines.push(fmt(-lo) + " left to " + fmt(hi) + " over.");
  }
  if (missing.length)
    lines.push(
      missing.length +
        " missing " +
        (missing.length === 1 ? "cost" : "costs") +
        " including " +
        labels[missing[0].category].toLowerCase() +
        ".",
    );
  if (f.paid !== null)
    lines.push(
      "Paid " +
        fmt(f.paid) +
        (f.outstanding ? " · Still due " + moneyRange(f.outstanding, c) : "") +
        (a.incomplete ? " on priced items" : "") +
        ".",
    );
  for (const p of f.paidOutside)
    lines.push(p.label + " paid outside this budget " + money(p.minor, p.currency) + ".");
  if (largest)
    lines.push(
      largest.label +
        (largest.certain ? " is" : " could be") +
        " the largest cost at " +
        moneyRange(largest.amount, c) +
        (largest.sharePermille != null ? ", about " + Math.round(largest.sharePermille / 10) + "%" : "") +
        ".",
    );
  if (f.basis === "example" || a.lines.some((x) => x.example)) lines.push("Fictional example prices.");
  if (a.lines.some((x) => x.status === "estimated")) lines.push("Includes estimates.");
  if (d.evidence.prices.some((p) => p.kind === "customer_booking"))
    lines.push("Includes a recorded booking.");
  if (f.paidUnmatched || f.paidRecorded) lines.push("Verify the recorded payment amounts.");
  if (a.allocations.length > 1) lines.push("Travel time and transport still need confirmation.");
  const title = a.incomplete ? "Incomplete" : f.stateLabel;
  return {
    ...base,
    title,
    hold: false,
    detail: lines.join(" "),
    field,
    next: field
      ? (missing.length ? "Add " : "Review ") + labels[field].toLowerCase()
      : "Verify dates and booking details.",
  };
}
function onlyDatesOrExact(before: TripPlan, after: TripPlan, change: Job["change"]) {
  if (change === "dates") return same(nonDates(before), nonDates(after));
  return same({ ...before, trip: { ...before.trip, revision: after.trip.revision } }, after);
}
const nonDates = (p: TripPlan) => ({
  ...p,
  trip: {
    ...p.trip,
    revision: undefined,
    startOn: undefined,
    endOn: undefined,
    stops: p.trip.stops.map((x) => ({ ...x, arriveOn: undefined, leaveOn: undefined })),
  },
});

export function evaluate(job: Job) {
  const { snapshot: s, series, revision, now, before, change } = job;
  const l = job.saved ?? capture(s, planFromSnapshot(s, { id: series, revision }), before?.ledger);
  if (job.facts && !before && !job.saved) enrich(l, job.facts);
  if (l.plan.trip.id !== series || l.plan.trip.revision !== revision) throw Error("Wrong revision");
  const d = decision(s, l, now);
  const protection = checkProtection(before?.ledger.plan ?? l.plan,l.plan,[]);
  const route = job.routing ? transport(l,d,now,protection,before?.ledger,job.preferences) : undefined;
  if (before && before.ledger.enriched && !route) throw Error("Route checks disabled.");
  const warning = review(s, l, d, now);
  if (before) {
    const old = before.ledger,
      prior = decision(before.snapshot, old, now);
    const priorWarning = review(before.snapshot, old, prior, now);
    const allowed = change && change !== "dates" && change !== "budget" ? [change] : [];
    const losses = lostAmounts(prior.evidence.prices, d.evidence.prices, allowed);
    if (
      !change ||
      (change !== "dates" && !same(s.input.details?.sources, before.snapshot.input.details?.sources)) ||
      old.plan.trip.id !== series ||
      !protection.ok ||
      protection.issues.length ||
      protection.review?.length ||
      losses.length ||
      !onlyDatesOrExact(old.plan, l.plan, change) ||
      !same(old.payments, l.payments) ||
      !same(old.prices, l.prices) ||
      !same(old.allocations, l.allocations) ||
      !same(old.routes, l.routes) ||
      (change !== "dates" && old.plan.trip.startOn !== l.plan.trip.startOn) ||
      !d.financial ||
      !prior.financial ||
      d.restriction.state !== "none" ||
      prior.restriction.state !== "none" ||
      (warning && !(change === "dates" && warning === dateReview)) ||
      (priorWarning && !(change === "dates" && priorWarning === dateReview))
    )
      throw Error("Protected change needs review");
  }
  const view = present(s, d, warning);
  const dated = !l.plan.trip.startOn.startsWith("day-");
  const times = [
    ...l.plan.legs.flatMap((x) => [x.depart, x.arrive]),
    ...[...l.plan.bookings, ...l.plan.activities].flatMap((x) => [x.start, x.end]),
  ];
  if (
    times.some((t) => t && t.local.startsWith("day-") === dated) ||
    l.plan.legs.some((x) => x.mode === "flight" && (!x.depart?.zone || !x.arrive?.zone))
  ) {
    if (d.schedule.status !== "CONFLICT" && d.schedule.status !== "POSSIBLE_CONFLICT")
      view.timing = "details needed";
  }
  if (route) {
    view.connection=route.note;
    view.timing=route.timing;
    if (route.question && !view.hold) {
      delete view.field;
      view.next=route.question;
    }
    if (route.held && !view.hold) {
      view.hold=true;
      view.title="Review needed";
      view.detail="Confirm the route before relying on the budget.";
    }
  }
  const unsafe =
    s.decision.state === "WITHIN_BUDGET" && (view.hold || d.financial?.state !== "FITS_ASSUMPTIONS");
  const codes: string[] = [...d.schedule.issues.filter(i=>!route?.answered.includes(i.id)), ...d.party.issues, ...d.evidence.issues, ...d.quality.issues].map(
    (i) => i.code,
  );
  return {
    routeBlocked:!!route?.held || (!!l.enriched && !!warning),
    ledger: l,
    view,
    summary: {
      request: job.request ?? "",
      ...(route?.personal ? {personal:route.personal} : {}),
      financialHold: !!warning || unsafe,
      codes:codes.concat(route?.codes ?? []),
      disagreement: unsafe
        ? "unsafe_legacy"
        : warning
          ? "review"
          : s.decision.state === "OVER_BUDGET" && d.financial?.state !== "OVER_BUDGET"
            ? "basis"
            : "none",
    },
  };
}
