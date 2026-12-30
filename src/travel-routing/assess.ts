// The route assessment. It reads a plan and optional route evidence, and returns findings. It never changes either one.
import { HOME, type Activity, type Booking, type Leg, type Moment, type TripPlan } from "@/travel-intelligence";
import { between, DAY, later, lasting, MINUTE, pairs, read, said, spread, wallOf, type Read, type Reading } from "./clock";
import { ASSESSMENT_VERSION, limits, type AssessmentStatus, type Assumption, type EvidenceState, type Finding, type FindingKind, type ItemResult, type LegResult, type RouteAssessment, type RouteCode, type Verdict, type Withheld } from "./contracts";
import { live, planProblem, readSidecar } from "./input";
import { fold, isVia, locate, nameOf, namesRestrictedPlace } from "./places";
import { attendees, people } from "./people";
import { collide, contains, earlier, joins, minutes, nothing, orders, stretches, UNKNOWN, type Need, type Probe, type Seg, type Stretch } from "./timeline";

export type AssessRouteInput = { readonly plan: TripPlan; /** Optional `st4c.route.v1` object. Checked before use. */ readonly routeEvidence?: unknown; /** Offset timestamp. No clock is read here. */ readonly now: string };
/** Further from a journey than this, an unknown transfer is not asked about. The result says so as an assumption. */
const FAR = 12 * 60 * MINUTE;
/** Two journeys closer than this in one town get a question when nobody said how long the change takes. It never makes anything certain. */
const TIGHT = 3 * 60 * MINUTE;
const nouns: Record<string, string> = { flight: "flight", train: "train", bus: "coach", car: "drive", ferry: "ferry", local: "local transport", unknown: "transport" };
const transport = ["flight", "train", "transfer"];
type Item = { id: string; noun: string; stopId?: string; node?: string; sure: boolean; who: { ids: string[]; each: boolean }; probes: Probe[]; /** The probes are alternatives, such as two opening times. One that fits is enough. */ any?: boolean; /** Only one end was given. */ point?: "start" | "end"; at?: Moment; until?: Moment; day?: number; /** Its span or its hours are not proven. */ loose: boolean; untimed?: "none" | "contradiction" | "brief"; /** Minutes the place is open too little. */ short?: number };
type Near = { item: Item; window: boolean; free: [number, number]; leg: string; end: "after" | "before" };
type Cause = { code: RouteCode; leg?: string; minutes?: { min: number; max: number }; reason: string; state: EvidenceState; node?: string };
type Outcome = { verdict: Verdict; cause?: Cause; /** Other questions this also waits for. */ also?: string[]; /** Journeys nearby whose transfer time is unknown. */ near?: Near[] };
const ranks: Verdict[] = ["confirmed_conflict", "possible_conflict", "unresolved", "conditional", "clear", "not_checked"];

/** Never throws. A plan that cannot be read is refused as a whole, with every check withheld. */
export function assessRoute(input: AssessRouteInput): RouteAssessment {
  try { return assess(input); } catch { return refuse(input?.plan, input?.now, { reason: "unreadable" }); }
}
function assess({ plan, routeEvidence, now }: AssessRouteInput): RouteAssessment {
  const problem = planProblem(plan), year = /^(\d{4})-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.exec(typeof now === "string" ? now : "")?.[1];
  if (problem || !year) return refuse(plan, now, problem ?? { reason: "now_invalid" });
  const found = new Map<string, Finding>(), used = new Map<string, RouteAssessment["evidenceUsed"][number]>(), assumed = new Set<Assumption>(), compared = new Set<TripPlan["transfers"][number]>(), { trip } = plan;
  const cite = (kind: RouteAssessment["evidenceUsed"][number]["kind"], ref: string) => { used.set(kind + "|" + ref, { kind, ref }); };
  type More = Partial<Pick<Finding, "legs" | "stops" | "items" | "members" | "question" | "minutes" | "times" | "evidence" | "assumptions">>;
  /** The same problem for several travelers is one finding. */
  const add = (code: RouteCode, kind: FindingKind, evidenceState: EvidenceState, reason: string, text: string, more: More = {}) => {
    const legs = [...new Set(more.legs ?? [])].sort(), stops = [...new Set(more.stops ?? [])].sort(), items = [...new Set(more.items ?? [])].sort(), id = [code, ...items, ...legs, ...stops].join(":"), old = found.get(id);
    const members = [...new Set([...(old?.members ?? []), ...(more.members ?? [])])].filter(m => m !== "group").sort();
    // One traveler can be certain where another is not. The stronger statement stays, for everyone it touches.
    if (old && kinds.indexOf(old.kind) <= kinds.indexOf(kind)) { old.members = members; return id; }
    found.set(id, { id, code, kind, evidenceState, reason, legs, stops, items, members, text, ...(more.question ? { question: more.question } : {}), ...(more.minutes ? { minutes: more.minutes } : {}),
      ...(more.times?.length ? { times: more.times.map(t => ({ what: t.what, at: { ...t.at } })) } : {}), evidence: [...new Set(more.evidence ?? [])].sort(), assumptions: [...new Set(more.assumptions ?? [])].sort() });
    return id;
  };
  const ask = (code: RouteCode, state: EvidenceState, reason: string, text: string, question: string, more: More = {}) => add(code, "missing_information", state, reason, text, { ...more, question });
  const name = (node: string) => nameOf(plan, node), legs = live(plan.legs).sort((a, b) => a.id < b.id ? -1 : 1), legOf = new Map(legs.map(l => [l.id, l])), ride = (l?: Leg) => nouns[l?.mode ?? "unknown"] ?? "transport";
  const bookings = new Map(plan.bookings.map(b => [b.id, b])), riding = new Map<string, number>();
  for (const l of legs) if (l.bookingId) riding.set(l.bookingId, (riding.get(l.bookingId) ?? 0) + 1);

  /* ── Route evidence and zones ── */
  const placeZone = (node: string) => node === HOME ? trip.originZone : trip.stops.find(s => s.id === node)?.zone;
  const side = readSidecar(plan, routeEvidence, placeZone);
  if (side.state === "rejected") add("ROUTE_EVIDENCE_REJECTED", "missing_information", "contradictory", side.reason!, "The extra route details do not belong to this version of the trip, so none of them were used.", { question: "Can you refresh the route details for this trip?" });
  for (const { leg, reason } of side.refused) { const l = plan.legs.find(x => x.id === leg)!; ask("ROUTE_EVIDENCE_CONFLICT", "contradictory", reason, `The extra details for the ${ride(l)} from ${name(l.from)} to ${name(l.to)} do not match the plan, so they were not used.`, reason === "members_unknown" ? `Who is taking the ${ride(l)} from ${name(l.from)} to ${name(l.to)}?` : `Which details are right for the ${ride(l)} from ${name(l.from)} to ${name(l.to)}?`, { legs: [leg] }); }
  for (const { legs: ids, reason } of side.tangled) ask("JOURNEY_ORDER_CONFLICT", "contradictory", reason, "Parts of one journey are listed in an order that cannot be right.", "In what order do you take these journeys?", { legs: ids });
  for (const { legs: ids } of side.broken) ask("JOURNEY_INCOMPLETE", "incomplete", "sequence_gap", "One part of this journey is missing.", "Which part of this journey is missing?", { legs: ids });
  for (const id of side.segments.keys()) cite("route_evidence", id);
  const crowd = people(plan, side.segments);
  /** The place's own zone, then route evidence for it, then the one zone every time there states. */
  const zones = new Map<string, string | undefined>();
  const zoneAt = (node: string): string | undefined => {
    if (zones.has(node)) return zones.get(node);
    const own = placeZone(node), given = [...new Set(legs.flatMap(l => { const s = side.segments.get(l.id); return [l.from === node ? s?.fromZone : undefined, l.to === node ? s?.toZone : undefined]; }).filter(z => !!z))] as string[];
    const told = [...new Set(legs.flatMap(l => [l.from === node ? l.depart?.zone : undefined, l.to === node ? l.arrive?.zone : undefined]).filter(z => !!z))] as string[];
    const zone = own ?? (given.length === 1 ? given[0] : given.length ? undefined : told.length === 1 ? told[0] : undefined);
    if (own) cite("stop_zone", node); else if (zone) assumed.add(given.length ? "ZONE_FROM_ROUTE" : "ZONE_FROM_LEG");
    if (!own && (given.length > 1 || (!given.length && told.length > 1))) ask("ZONE_CONFLICT", "contradictory", "place_has_two_zones", `The plan gives two time zones for ${name(node)}.`, `Which time zone is ${name(node)} in?`, { stops: isVia(node) ? [] : [node], legs: legs.filter(l => l.from === node || l.to === node).map(l => l.id) });
    zones.set(node, zone);
    return zone;
  };
  /** Reads one time at one place. When the time states another zone than the place has, both readings are kept. */
  const clock = (m: Moment, node: string, owner: { leg?: string; item?: string }, segZone?: string): Read => {
    const zone = zoneAt(node) ?? segZone, first = read(m, node, zone, Number(year)), more: More = { legs: owner.leg ? [owner.leg] : [], items: owner.item ? [owner.item] : [], times: [{ what: "given", at: m }] };
    if (first.all[0]?.axis === "day") assumed.add("UNDATED");
    if (first.problem === "invalid") ask("TIME_INVALID", "contradictory", "unreadable_time", "A date, time or time zone is not valid.", "What is the correct date and local time?", more);
    else if (first.problem === "skipped") ask("TIME_SKIPPED", "contradictory", "skipped_hour", `${said(m)} does not exist there, because the clocks go forward.`, "What is the correct local time?", more);
    else if (first.problem === "repeated") ask("TIME_REPEATED", "ambiguous", "repeated_hour", `${said(m)} happens twice there, because the clocks go back.`, `Is ${said(m)} before or after the clocks go back?`, more);
    else if (first.problem === "no_zone" && owner.leg) ask("ZONE_UNKNOWN", "incomplete", "no_zone", `We don't know the time zone in ${name(node)}.`, `Which time zone is ${name(node)} in?`, { ...more, times: [], legs: legs.filter(l => l.from === node || l.to === node).map(l => l.id), stops: isVia(node) || node === HOME ? [] : [node] });
    if (zone && (m.zone || m.offset) && first.all.length) {
      const local = read({ local: m.local, ...(m.zone ? {} : { offset: m.offset }), zone }, node, zone, Number(year)), plain = local.all.length ? local : read({ local: m.local }, node, zone, Number(year));
      const agrees = plain.all.some(x => first.all.some(y => x.lo === y.lo && x.hi === y.hi));
      if (!agrees) { ask("ZONE_CONFLICT", "contradictory", "time_and_place_disagree", `${said(m)} is given in a different time zone from ${name(node)}.`, `Is ${said(m)} the local time in ${name(node)}?`, more); return { all: [...first.all, ...plain.all], problem: first.problem }; }
    }
    return first;
  };

  /* ── Legs ── */
  const legState = new Map<string, EvidenceState>(legs.map(l => [l.id, "complete"])), lower = (id: string, to: EvidenceState) => { if (legState.get(id) === "complete" || to === "contradictory") legState.set(id, to); };
  const shown = new Map<string, { dep?: Moment; arr?: Moment }>(), segs: Seg[] = [], unsure = new Set<string>(), unlisted: string[] = [];
  const need = (...all: ({ minutes: number; basis: string } | undefined)[]): Need => {
    const given = all.filter(x => !!x && Number.isFinite(x.minutes) && x.minutes >= 0) as { minutes: number; basis: string }[], sum = (l: typeof given) => l.reduce((n, x) => n + x.minutes, 0) * MINUTE;
    return { hard: sum(given.filter(x => x.basis !== "estimate")), soft: sum(given), known: given.length === all.length };
  };
  for (const l of legs) {
    const s = side.segments.get(l.id), b = l.bookingId ? bookings.get(l.bookingId) : undefined, alone = !!b && b.status !== "cancelled" && riding.get(b.id) === 1 && b.type !== "stay";
    const supported = Object.hasOwn(nouns, l.mode), route = `from ${name(l.from)} to ${name(l.to)}`, more: More = { legs: [l.id] };
    cite("leg", l.id);
    if (l.mode === "unknown") ask("MODE_UNKNOWN", "incomplete", "mode_unknown", `We don't know how you travel ${route}.`, `How are you getting ${route}?`, more);
    if (!supported) { add("MODE_UNSUPPORTED", "unsupported", "unsupported", "mode_unsupported", `We can't check this kind of transport ${route}.`, more); lower(l.id, "unsupported"); }
    if (l.from === l.to) { ask("JOURNEY_GAP", "contradictory", "same_place", `A journey starts and ends in ${name(l.from)}.`, `Where does the ${ride(l)} from ${name(l.from)} go?`, more); lower(l.id, "contradictory"); }
    let depart = l.depart, arrive = l.arrive, dep: Reading[] = [], arr: Reading[] = [];
    if (alone && b && (b.start || b.end)) {
      // A return ticket kept as one booking covers more than this leg, so its end is not this leg's landing.
      const g = b.start && b.end ? spread(read(b.start, "?a", zoneAt(l.from) ?? s?.fromZone, Number(year)).all, read(b.end, "?b", zoneAt(l.to) ?? s?.toZone, Number(year)).all) : null, whole = !g || l.mode !== "flight" || g[0] < DAY;
      if (whole && ((!depart && b.start) || (!arrive && b.end))) { depart ??= b.start; arrive ??= b.end; cite("booking", b.id); assumed.add("TIME_FROM_BOOKING"); }
      else if (!whole && (!depart || !arrive)) { depart ??= b.start; ask("ROUND_TRIP_TIMES_MISSING", "ambiguous", "one_booking_several_journeys", `The booking for the ${ride(l)} ${route} covers more than one journey.`, `What time does the ${ride(l)} from ${name(l.from)} arrive in ${name(l.to)}?`, { ...more, items: [b.id] }); }
    }
    if (b && b.status !== "cancelled" && (riding.get(b.id) ?? 0) > 1 && (!depart || !arrive)) ask("ROUND_TRIP_TIMES_MISSING", "incomplete", "one_booking_several_legs", "One booking covers several journeys, and some of their times are missing.", `What are the times of the ${ride(l)} ${route}?`, { ...more, items: [b.id] });
    if (depart) dep = clock(depart, l.from, { leg: l.id }, s?.fromZone).all;
    if (arrive) arr = clock(arrive, l.to, { leg: l.id }, s?.toZone).all;
    // The leg and its own booking may state different times. Neither is preferred.
    if (alone && b && b.status !== "cancelled") for (const [own, other, node, zone, list, what] of [[l.depart, b.start, l.from, s?.fromZone, dep, "leaves"], [l.arrive, b.end, l.to, s?.toZone, arr, "arrives"]] as const) {
      if (!own || !other || (what === "arrives" && l.mode === "flight" && b.start && (spread(dep, read(other, node, zoneAt(node) ?? zone, Number(year)).all)?.[0] ?? 0) >= DAY)) continue;
      const theirs = read(other, node, zoneAt(node) ?? zone, Number(year)).all;
      if (theirs.length && list.length && !theirs.some(x => list.some(y => { const g = between(x, y); return !!g && g[0] <= 0 && g[1] >= 0; }))) {
        ask("TIME_CONTRADICTION", "contradictory", "leg_and_booking_disagree", `The ${ride(l)} ${route} and its booking show different times.`, `What time does the ${ride(l)} ${what === "leaves" ? `leave ${name(l.from)}` : `arrive in ${name(l.to)}`}?`, { ...more, items: [b.id], times: [{ what: "journey", at: own }, { what: "booking", at: other }] });
        list.push(...theirs); lower(l.id, "contradictory");
      }
    }
    const length = Number.isFinite(l.durationMinutes) && l.durationMinutes! > 0 ? l.durationMinutes! * MINUTE : 0;
    if (length && dep.length !== arr.length && (!dep.length || !arr.length)) {
      // An unknown clock cannot be carried to another place, but the range it allows can.
      const shift = (r: Reading, ms: number): Reading => { const x = later(r, ms); if (!x.frame || !x.frame.startsWith("place:")) return x.axis === "day" ? { ...x, frame: undefined } : x; return { ...x, frame: undefined }; };
      if (!arr.length && !arrive) arr = dep.map(r => shift(r, length)); else if (!dep.length && !depart) dep = arr.map(r => shift(r, -length));
      assumed.add("TIME_FROM_DURATION");
    }
    if (dep.length && arr.length) {
      const valid = pairs(dep, arr), g = spread(dep, arr);
      if (!g) { ask("MIXED_DATES", "incomplete", "dated_and_undated", `The ${ride(l)} ${route} has a calendar date at one end and only a day number at the other.`, `What date is the ${ride(l)} ${route}?`, more); lower(l.id, "incomplete"); }
      else if (!valid.length) {
        ask("TIME_CONTRADICTION", "contradictory", g[1] === 0 ? "no_length" : "arrives_before_leaving", g[1] === 0 ? `The ${ride(l)} ${route} arrives at the moment it leaves.` : `The ${ride(l)} ${route} arrives before it leaves.`, `What are the correct times for the ${ride(l)} ${route}?`, { ...more, times: [...(depart ? [{ what: "leaves", at: depart }] : []), ...(arrive ? [{ what: "arrives", at: arrive }] : [])] });
        // An impossible pair of times proves nothing about anything else.
        dep = []; arr = []; lower(l.id, "contradictory");
      } else {
        dep = dep.filter(x => valid.some(p => p[0] === x)); arr = arr.filter(x => valid.some(p => p[1] === x));
        if (length && l.depart && l.arrive && valid.every(([x, y]) => { const n = between(x, y)!; return n[1] < length || n[0] > length; })) {
          ask("TIME_CONTRADICTION", "contradictory", "length_disagrees", `The ${ride(l)} ${route} is listed as ${lasting(length / MINUTE)}, but its times do not agree.`, `What are the correct times for the ${ride(l)} ${route}?`, more);
          if (dep[0].axis === "date") arr = [...arr, ...dep.map(r => ({ ...later(r, length), frame: undefined }))];
          lower(l.id, "contradictory");
        }
      }
    }
    if (!dep.length || !arr.length) {
      lower(l.id, "incomplete");
      if (!depart || !arrive) ask("TIME_MISSING", "incomplete", !depart && !arrive ? "both_times" : depart ? "arrival_time" : "departure_time", !depart && !arrive ? `We don't know when the ${ride(l)} ${route} leaves or arrives.` : depart ? `We don't know when the ${ride(l)} from ${name(l.from)} arrives in ${name(l.to)}.` : `We don't know when the ${ride(l)} to ${name(l.to)} leaves ${name(l.from)}.`,
        depart ? `What time do you arrive in ${name(l.to)}?` : `What time do you leave ${name(l.from)} for ${name(l.to)}?`, more);
    } else if (dep.length > 1 || arr.length > 1 || dep[0].frame?.startsWith("place:") || arr[0].frame?.startsWith("place:")) lower(l.id, "ambiguous");
    shown.set(l.id, { ...(depart ? { dep: depart } : {}), ...(arrive ? { arr: arrive } : {}) });
    segs.push({ id: l.id, from: l.from, to: l.to, mode: l.mode, dep, arr, after: need(l.after), lead: l.mode === "flight" ? need(l.before, l.checkIn) : { ...need(l.before, l.checkIn), known: !!l.before }, opaque: !supported, ...(s?.journeyId !== undefined ? { journey: s.journeyId, sequence: s.sequence } : {}) });
    const r = crowd.of.get(l.id)!;
    if (!r.sure) {
      unsure.add(l.id); lower(l.id, r.reason === "disagreement" || r.reason === "booking_cancelled" ? "contradictory" : "ambiguous");
      const who = `Who is taking the ${ride(l)} ${route}?`, more = { legs: [l.id], members: r.ids };
      if (r.reason === "booking_missing" || r.reason === "booking_cancelled") ask("BOOKING_LINK_INVALID", "contradictory", r.reason, r.reason === "booking_cancelled" ? `The booking for the ${ride(l)} ${route} is cancelled, but the journey is still in the plan.` : `The ${ride(l)} ${route} points to a booking that is not in the plan.`, r.reason === "booking_cancelled" ? `Are you still taking the ${ride(l)} ${route}?` : who, more);
      else if (r.reason === "disagreement") ask("TRAVELERS_CONFLICT", "contradictory", r.reason, `The plan and the extra details name different travelers for the ${ride(l)} ${route}.`, who, more);
      else if (r.reason === "no_member_list") unlisted.push(l.id);
      else ask("TRAVELERS_UNKNOWN", r.reason === "unknown_traveler" ? "contradictory" : "ambiguous", r.reason!, r.reason === "unknown_traveler" ? `The ${ride(l)} ${route} names a traveler who is not in the group.` : `We don't know who is on the ${ride(l)} ${route}.`, who, more);
    }
  }

  /* The plan's own times win over the order in the route details. */
  const runs = new Map<string, Seg[]>();
  for (const s of segs) if (s.journey !== undefined) runs.set(s.journey, [...(runs.get(s.journey) ?? []), s]);
  for (const run of runs.values()) {
    run.sort((a, b) => a.sequence! - b.sequence!);
    if (!run.some((a, i) => run.slice(i + 1).some(b => earlier(b, a)))) continue;
    ask("JOURNEY_ORDER_CONFLICT", "contradictory", "sequence_against_times", "The extra details list one journey in a different order from its times, so that order was not used.", "In what order do you take these journeys?", { legs: run.map(s => s.id) });
    for (const s of run) { delete s.journey; delete s.sequence; const kept = { ...side.segments.get(s.id)! }; delete kept.journeyId; delete kept.sequence; side.segments.set(s.id, kept); }
    side.state = "partly_used";
    // Its gaps mean nothing once the order is gone.
    for (const [id, f] of found) if (f.code === "JOURNEY_INCOMPLETE" && f.legs.every(l => run.some(s => s.id === l))) found.delete(id);
  }
  /* A booking for several legs starts with the first and ends with the last. When it says otherwise, both times are kept. */
  for (const [id, count] of riding) {
    const b = bookings.get(id), own = segs.filter(s => legOf.get(s.id)!.bookingId === id), meet = (x: Reading[], y: Reading[]) => x.some(p => y.some(q => { const g = between(p, q); return !!g && g[0] <= 0 && g[1] >= 0; }));
    if (!b || b.status === "cancelled" || b.type === "stay" || count < 2 || own.some(s => !s.dep.length || !s.arr.length)) continue;
    const order = [...own].sort((x, y) => x.dep[0].lo - y.dep[0].lo), head = order[0], tail = order[order.length - 1];
    for (const [at, seg, end] of [[b.start, head, "dep"], [b.end, tail, "arr"]] as const) {
      const there = (s: Seg) => { const node = end === "dep" ? s.from : s.to; return at ? read(at, node, zoneAt(node), Number(year)).all : []; }, theirs = there(seg);
      // It may show only one of its journeys. Each is compared on its own clock.
      if (!at || !theirs.length || own.some(s => meet(there(s), s[end]))) continue;
      ask("TIME_CONTRADICTION", "contradictory", "legs_and_booking_disagree", `The booking for the ${ride(legOf.get(seg.id))} from ${name(seg.from)} to ${name(seg.to)} shows a different time.`, `What time does the ${ride(legOf.get(seg.id))} ${end === "dep" ? `leave ${name(seg.from)}` : `arrive in ${name(seg.to)}`}?`, { legs: [seg.id], items: [b.id], times: [{ what: "booking", at }] });
      const kept = pairs(end === "dep" ? theirs : seg.dep, end === "arr" ? theirs : seg.arr);
      if (kept.length) seg[end] = [...seg[end], ...theirs];
      lower(seg.id, "contradictory");
    }
  }
  const size = plan.party.adults + plan.party.children + plan.party.infants;
  if (crowd.listed && size > crowd.all.length) ask("MEMBER_ROUTE_MISSING", "incomplete", "member_list_short", `This trip is for ${size} travelers, but only ${crowd.all.length} ${crowd.all.length === 1 ? "is" : "are"} listed.`, "Who else is going, and how are they getting there?");
  // One missing list is one question, however many journeys it affects.
  if (unlisted.length) ask("TRAVELERS_UNKNOWN", "ambiguous", "no_member_list", "Some bookings name travelers, but the trip has no list of who is going.", "Who is going on this trip?", { legs: unlisted, members: crowd.all });
  /* One ride entered twice for the same people counts once. For different people it is two real bookings. */
  const same = (a: Reading[], b: Reading[]) => a.length > 0 && a.length === b.length && a.every((x, i) => x.lo === b[i].lo && x.hi === b[i].hi), copies = new Set<string>(), riders = (id: string) => crowd.of.get(id)!.ids;
  segs.forEach((a, i) => segs.slice(i + 1).forEach(b => {
    if (copies.has(a.id) || a.from !== b.from || a.to !== b.to || !((same(a.dep, b.dep) && same(a.arr, b.arr)) || (same(a.dep, b.dep) && (!a.arr.length || !b.arr.length)))) return;
    const both = riders(a.id).filter(m => riders(b.id).includes(m));
    if (!both.length) return;
    ask("DUPLICATE_RECORD", "ambiguous", "same_journey_twice", `The ${ride(legOf.get(a.id))} from ${name(a.from)} to ${name(a.to)} is listed twice.`, "Is this one journey, or two separate bookings?", { legs: [a.id, b.id], members: both });
    if (riders(b.id).every(m => riders(a.id).includes(m))) copies.add(b.id); else unsure.add(b.id);
  }));

  /* Transport that exists only as a booking says when, but not from where to where. */
  const loose: { id: string; seg?: Seg; ids: string[] }[] = [];
  for (const b of [...live(plan.bookings)].sort((x, y) => x.id < y.id ? -1 : 1)) {
    if (!transport.includes(b.type) || riding.has(b.id) || (b.type === "transfer" && b.stopId)) continue;
    const noun = b.type === "transfer" ? "transfer" : b.type, ids = attendees(crowd, b.who).ids, dep = b.start ? read(b.start, "?a:" + b.id, undefined, Number(year)).all : [], arr = b.end ? read(b.end, "?b:" + b.id, undefined, Number(year)).all : [];
    const twin = segs.find(s => s.dep.length && dep.length && s.dep.some(x => dep.some(y => { const g = between(x, y); return !!g && g[0] <= 0 && g[1] >= 0; })) && (!arr.length || !s.arr.length || s.arr.some(x => arr.some(y => { const g = between(x, y); return !!g && g[0] <= 0 && g[1] >= 0; }))) && riders(s.id).some(m => ids.includes(m)));
    if (twin) { ask("DUPLICATE_RECORD", "ambiguous", "leg_and_unlinked_booking", `A ${noun} booking looks like the ${ride(legOf.get(twin.id))} from ${name(twin.from)} to ${name(twin.to)}.`, "Is this one journey, or two separate bookings?", { legs: [twin.id], items: [b.id], members: ids }); continue; }
    ask("BOOKING_WITHOUT_ROUTE", "incomplete", legs.length ? "mixed_records" : "booking_only", `A ${noun} booking does not say where it goes from and to.`, `Where does this ${noun} leave from, and where does it arrive?`, { items: [b.id], members: ids, times: b.start ? [{ what: "leaves", at: b.start }] : [] });
    loose.push({ id: b.id, ids, ...(dep.length || arr.length ? { seg: { id: b.id, from: UNKNOWN, to: UNKNOWN, mode: "unknown", dep, arr, after: nothing, lead: nothing, opaque: true } } : {}) });
  }

  /* ── Items ── */
  const items: Item[] = [], skipped: ItemResult[] = [];
  const probe = (at: Moment | undefined, until: Moment | undefined, length: number | undefined, node: string, id: string): { spans: [Reading, Reading][]; minute?: [Reading, Reading][]; bad: boolean } => {
    const a = at ? clock(at, node, { item: id }).all : [], z = until ? clock(until, node, { item: id }).all : [];
    if ((at && !a.length) || (until && !z.length)) return { spans: [], bad: true };
    if (a.length && z.length) return { spans: pairs(a, z), bad: !pairs(a, z).length };
    const n = length && Number.isFinite(length) && length > 0 ? length * MINUTE : 0;
    if (!n && (a.length || z.length)) assumed.add("START_ONLY");
    const span = (ms: number): [Reading, Reading][] => a.length ? a.map(x => [x, later(x, ms)]) : z.map(x => [later(x, -ms), x]);
    return { spans: span(n), ...(!n && (a.length || z.length) ? { minute: span(MINUTE) } : {}), bad: false };
  };
  /** The one entry that is the same event as its booking. Any other linked entry is checked by itself, whatever the order they are listed in. */
  const entryOf = (b: Booking): Activity | undefined => {
    const linked = live(plan.activities).filter(a => a.bookingId === b.id), day = (m?: Moment) => m?.local?.split?.("T")[0], fits = linked.filter(a => (!b.stopId || a.stopId === b.stopId) && !(a.place?.city && b.place?.city && fold(a.place.city) !== fold(b.place.city)));
    if (!b.start && !b.end) return linked.length === 1 ? fits[0] : undefined;
    const same = fits.filter(a => a.start && b.start ? a.start.local === b.start.local && (!a.end || !b.end || a.end.local === b.end.local) : a.end && b.end ? a.end.local === b.end.local : !a.end && (day(a.start) ?? a.on ?? day(b.start ?? b.end)) === day(b.start ?? b.end));
    return same.sort((x, y) => Number(!!y.start) - Number(!!x.start) || ((y.end?.local ?? "") < (x.end?.local ?? "") ? -1 : (y.end?.local ?? "") > (x.end?.local ?? "") ? 1 : x.id < y.id ? -1 : 1))[0];
  };
  /** A booking and its entry are one event. When they name different people, nobody is certain to be there. */
  const guests = (a: Activity | undefined, b: Booking | undefined) => {
    const x = a?.who, y = b?.who;
    return x && y && [...new Set(x)].sort().join("\n") !== [...new Set(y)].sort().join("\n") ? { ...attendees(crowd, [...x, ...y]), each: false } : attendees(crowd, x ?? y);
  };
  const consider = (id: string, noun: string, stopId: string | undefined, a: Activity | undefined, b: Booking | undefined, linked?: Booking) => {
    const place = b?.place ?? a?.place, spot = locate(plan, stopId, place), who = guests(a, b ?? linked), node = spot.node ?? "?item:" + id, at = b?.start ?? a?.start, until = b?.end ?? a?.end, day = at ?? until ?? (a?.on ? { local: a.on + "T00:00" } : undefined), on = day && wallOf(day.local);
    if (spot.alias) cite("alias", spot.alias);
    const item: Item = { id, noun, stopId, node: spot.node, sure: spot.sure, who, probes: [], loose: false, ...(at ? { at } : {}), ...(until ? { until } : {}), ...(on ? { day: Math.floor(on.wall / DAY) * DAY } : {}) };
    if (!spot.sure && spot.why !== "stop_unknown") {
      const town = spot.why === "other_stop" ? name(spot.node!) : stopId ? name(stopId) : "a stop on this trip";
      ask(spot.conflict ? "PLACE_CONFLICT" : "PLACE_UNRESOLVED", spot.conflict ? "contradictory" : "ambiguous", spot.why!, spot.why === "other_stop" ? `Your ${noun} is planned for ${name(stopId!)}, but its address is in ${town}.` : `We can't tell whether your ${noun} is in ${town}.`, spot.why === "other_stop" ? `Is your ${noun} in ${name(stopId!)} or ${town}?` : `Which town is your ${noun} in?`, { items: [id], stops: stopId ? [stopId] : [] });
    } else if (!spot.sure) ask("PLACE_UNRESOLVED", "incomplete", "stop_unknown", `We don't know which stop your ${noun} is in.`, `Which town is your ${noun} in?`, { items: [id] });
    const hours = a?.openingHours, today = a?.on && hours ? hours.periods.filter(p => p.on === a.on && p.close !== p.open) : [], open = today.filter(p => [p.open, p.close].every(Number.isInteger) && p.open >= 0 && p.open < 1440 && p.close > p.open && p.close <= 2880).sort((x, y) => x.open - y.open || x.close - y.close), unread = today.length > open.length;
    // Periods that touch or overlap are one unbroken opening.
    const spells = open.reduce<{ open: number; close: number }[]>((all, p) => { const last = all[all.length - 1]; return last && p.open <= last.close ? [...all.slice(0, -1), { open: last.open, close: Math.max(last.close, p.close) }] : [...all, { open: p.open, close: p.close }]; }, []);
    if (at || until) {
      const { spans, minute, bad } = probe(at, until, a?.durationMinutes, node, id);
      if (minute) item.point = at ? "start" : "end";
      if (bad) { if (at && until && read(at, node, zoneAt(node), Number(year)).all.length && read(until, node, zoneAt(node), Number(year)).all.length) ask("TIME_CONTRADICTION", "contradictory", "ends_before_start", `Your ${noun} ends before it starts.`, `What are the correct times for your ${noun}?`, { items: [id], times: [{ what: "starts", at: at }, { what: "ends", at: until }] }); item.untimed = "contradiction"; }
      const attendance = b ?? linked;
      const long = spans.length > 0 && spans.every(([x, y]) => (between(x, y)?.[0] ?? 0) >= DAY), ends = attendance?.attendance === "ends" || (!attendance?.attendance && !!attendance && !!at && !!until && (attendance.type === "other" || long));
      // Only the start and the end are known to need someone there. Unless the customer said so, not even that.
      if (ends && spans.length) { item.probes = [{ spans: spans.map(([x]) => [x, later(x, MINUTE)]) }, { spans: spans.map(([, y]) => [later(y, -MINUTE), y]) }]; item.loose = attendance?.attendance !== "ends"; } else if (spans.length) item.probes = [{ spans, ...(minute ? { minute } : {}) }];
      if (!attendance?.attendance && attendance?.type === "other") item.loose = true;
    } else if (a?.on && wallOf(a.on + "T00:00")) {
      const least = (a.durationMinutes && a.durationMinutes > 0 ? a.durationMinutes : 1) * MINUTE, day0 = wallOf(a.on + "T00:00")!, z = zoneAt(node);
      const local = (n: number) => { const at = day0.wall + n * MINUTE, iso = new Date(at).toISOString(); return day0.dated ? iso.slice(0, 16) : `day-${Math.floor(at / DAY)}T${iso.slice(11, 16)}`; };
      // A time inside a skipped hour is the moment the clocks change.
      const edge = (n: number): Reading[] => { for (let k = 0; k <= 12; k++) { const r = read({ local: local(n + k * 15) }, node, z, Number(year)); if (r.problem !== "skipped") return r.all; } return []; };
      const every = (hours ? spells : [{ open: 0, close: 1440 }]).map(p => pairs(edge(p.open), edge(p.close))).filter(t => t.length);
      // Real time, not clock time: a night when the clocks go back is an hour longer.
      const lasts = (t: [Reading, Reading][]) => Math.max(...t.map(([x, y]) => between(x, y)?.[1] ?? 0)), times = every.filter(t => lasts(t) >= least);
      if (unread) ask("TIME_INVALID", "contradictory", "unreadable_opening", `The opening times for your ${noun} can't be read.`, "When is it open that day?", { items: [id] });
      item.probes = times.map(spans => ({ spans, window: least })); item.any = true;
      item.loose = !!open.length && !plan.evidence.some(e => e.id === hours!.evidenceId && e.verification === "verified" && !["unknown", "fictional_example"].includes(e.source));
      if (unread) item.loose = true;
      if (!times.length) { item.untimed = unread ? "contradiction" : hours && every.length ? "brief" : "none"; item.short = Math.round((least - Math.max(0, ...every.map(lasts))) / MINUTE); }
    } else item.untimed = "none";
    items.push(item);
  };
  const merged = new Set<string>();
  for (const b of live(plan.bookings)) if (!transport.includes(b.type) && b.type !== "stay") { const entry = entryOf(b); if (entry) merged.add(entry.id); consider(b.id, "reservation", b.stopId ?? entry?.stopId, entry, b); }
    else if (b.type === "transfer" && b.stopId && !riding.has(b.id)) skipped.push({ id: b.id, stopId: b.stopId, verdict: "not_checked", findings: [], byMember: {} });
  for (const a of live(plan.activities)) {
    const b = a.bookingId ? bookings.get(a.bookingId) : undefined;
    if (merged.has(a.id)) continue;
    if (a.kind === "rest" || a.kind === "transport") skipped.push({ id: a.id, stopId: a.stopId, verdict: "not_checked", findings: [], byMember: {} });
    else consider(a.id, a.kind === "meal" ? "meal" : "activity", a.stopId, a, undefined, b);
  }
  items.sort((a, b) => a.id < b.id ? -1 : 1);

  /* ── Each traveler's own journeys ── */
  const reached = new Set(segs.flatMap(s => [s.from, s.to])), journeys: RouteAssessment["journeys"] = [], broken = new Set<string>(), results = new Map<string, Map<string, Outcome>>(items.map(i => [i.id, new Map()]));
  const groups = new Map<string, { ids: string[]; sure: Seg[]; maybe: Seg[]; /** A booking with no route and no time, which could fall anywhere. */ fog?: string }>();
  for (const id of crowd.all) {
    const mine = segs.filter(s => riders(s.id).includes(id) && !(copies.has(s.id))), extra = loose.filter(x => x.ids.includes(id)), key = mine.map(s => s.id).join("|") + "||" + extra.map(x => x.id).join("|"), old = groups.get(key);
    if (old) old.ids.push(id);
    else groups.set(key, { ids: [id], sure: [...mine.filter(s => !unsure.has(s.id)), ...extra.flatMap(x => x.seg ? [x.seg] : [])], maybe: mine.filter(s => unsure.has(s.id)), ...(extra.some(x => !x.seg) ? { fog: extra.find(x => !x.seg)!.id } : {}) });
  }
  let work = 0, stopped = false;
  for (const g of groups.values()) {
    const { ids, fog } = g, everyone = ids.length === crowd.all.length, you = everyone ? "you" : "one traveler", do_ = everyone ? "do" : "does", get = everyone ? "get" : "gets", more = (legIds: string[], stops: string[] = []): More => ({ legs: legIds.filter(x => legOf.has(x)), items: legIds.filter(x => !legOf.has(x)), stops: stops.filter(s => trip.stops.some(x => x.id === s)), members: ids });
    const sure = [...g.sure], maybe = [...g.maybe];
    if (!sure.length && !maybe.length) {
      if (segs.length || loose.length) ask("MEMBER_ROUTE_MISSING", "incomplete", "no_journey", "One traveler has no journey in the plan.", "How is this traveler getting there?", { members: ids });
      else for (const i of items) for (const id of ids) results.get(i.id)!.set(id, { verdict: "not_checked" });
      if (!segs.length && !loose.length) continue;
    }
    /* Two rides at once cannot both be right, so neither can prove anything else for certain. */
    for (let i = 0; i < sure.length; i++) for (let j = i + 1; j < sure.length; j++) {
      const [a, b] = [sure[i], sure[j]].sort((x, y) => (x.dep[0]?.lo ?? 0) - (y.dep[0]?.lo ?? 0) || (x.id < y.id ? -1 : 1));
      if (!collide(a, b)) continue;
      const short = spread(b.dep, a.arr) ?? [NaN, NaN] as [number, number], known = Number.isFinite(short[0]) && Number.isFinite(short[1]), linked = a.to === b.from && a.to !== UNKNOWN, times = [...(shown.get(a.id)?.arr ? [{ what: "arrives", at: shown.get(a.id)!.arr! }] : []), ...(shown.get(b.id)?.dep ? [{ what: "leaves", at: shown.get(b.id)!.dep! }] : [])], apart = !linked && [a, b].every(x => crowd.of.get(x.id)?.implied), kind = a.opaque || b.opaque || apart ? "possible_conflict" as const : "confirmed_conflict" as const;
      if (linked && known) add("CONNECTION_SHORT", kind, "complete", "leaves_before_arrival", `The ${ride(legOf.get(b.id))} from ${name(b.from)} leaves ${lasting(short[0] / MINUTE)} before the ${ride(legOf.get(a.id))} arrives there.`, { ...more([a.id, b.id], [b.from]), minutes: minutes(short), times });
      else add("SEGMENT_OVERLAP", kind, kind === "possible_conflict" ? "ambiguous" : "complete", apart ? "group_may_be_split" : "two_journeys_at_once", `${everyone ? "Two of your journeys" : "One traveler's two journeys"} are under way at the same time.`, { ...(apart ? { question: "Is your group travelling separately? If so, who is on each journey?" } : {}), ...more([a.id, b.id]), ...(known ? { minutes: minutes(short) } : {}), times });
      for (const x of [a, b]) { if (!maybe.includes(x)) maybe.push(x); lower(x.id, "contradictory"); }
    }
    const fixed = sure.filter(s => !maybe.includes(s)), worlds: { path: Seg[]; loose: boolean }[] = [];
    let lost = maybe.length > limits.uncertainLegs;
    if (!lost) for (let mask = 0; mask < 1 << maybe.length; mask++) {
      const list = [...fixed, ...maybe.filter((_, i) => mask & (1 << i))];
      if (list.some((a, i) => list.slice(i + 1).some(b => collide(a, b)))) continue;
      const o = orders(list);
      if (!o.list.length) { lost = true; break; }
      for (const path of o.list) worlds.push({ path, loose: o.loose });
    }
    if (worlds.length > limits.orders * 2) lost = true;
    const all = [...new Set([...sure, ...maybe])], one = !lost && !maybe.length && worlds.length === 1;
    if (all.length) journeys.push({ members: ids.filter(m => m !== "group"), legs: (one ? worlds[0].path : [...all].sort((a, b) => a.id < b.id ? -1 : 1)).map(s => s.id), order: one ? "certain" : lost ? "unknown" : "ambiguous" });
    if (!one) for (const s of all) broken.add(s.id);
    if (!maybe.length && (lost || worlds.length > 1)) ask("ORDER_UNKNOWN", "ambiguous", lost ? "too_many_orders" : "several_orders", "These journeys can be taken in more than one order.", "In what order do you take these journeys?", more(all.map(s => s.id)));
    if (one) route(worlds[0].path);
    // With several possible routes, two known journeys that follow each other in all of them can still be compared.
    else if (!lost && worlds.length && worlds.every(w => !w.loose)) worlds[0].path.forEach((b, i, path) => { const a = path[i - 1]; if (a && fixed.includes(a) && fixed.includes(b) && joins(a, b) && !a.opaque && !b.opaque && worlds.every(w => w.path.indexOf(b) === w.path.indexOf(a) + 1)) change(a, b); });

    /** Missing links, connections and lodging. Only when there is one possible order. */
    function route(path: Seg[]) {
      const first = path[0], last = path[path.length - 1];
      if (!first) return;
      if (!trip.local && first.from !== HOME && first.from !== UNKNOWN) { ask("OUTBOUND_MISSING", "incomplete", "no_way_there", `We don't know how ${you} ${get} from home to ${name(first.from)}.`, `How ${do_} ${you} get from home to ${name(first.from)}?`, more([first.id], [first.from])); }
      path.forEach((b, i) => {
        const a = path[i - 1];
        if (!a) return;
        const pair = more([a.id, b.id], [a.to, b.from]);
        if (!joins(a, b)) {
          for (const s of [a, b]) broken.add(s.id);
          ask("JOURNEY_GAP", "incomplete", isVia(a.to) && isVia(b.from) ? "between_terminals" : isVia(a.to) ? "no_way_back" : "no_link", `We don't know how ${you} ${get} from ${name(a.to)} to ${name(b.from)}.`, `How ${do_} ${you} get from ${name(a.to)} to ${name(b.from)}?`, pair);
          return;
        }
        if (!a.opaque && !b.opaque) change(a, b);
      });
      if (last.to !== HOME && last.to !== UNKNOWN && !trip.local) {
        if (isVia(last.to)) { ask("JOURNEY_GAP", "incomplete", "no_way_back", `We don't know where ${you} ${everyone ? "go" : "goes"} after ${name(last.to)}.`, `How ${do_} ${you} get back from ${name(last.to)}?`, more([last.id])); broken.add(last.id); }
        else if (trip.returnsHome === true) { ask("RETURN_MISSING", "incomplete", "no_way_home", `We don't know how ${you} ${get} home from ${name(last.to)}.`, `How ${do_} ${you} get home from ${name(last.to)}?`, more([last.id], [last.to])); }
      }
      if (everyone) for (const s of trip.stops) if (!reached.has(s.id) && !loose.length) ask("STOP_NOT_REACHED", "incomplete", "no_journey_to_stop", `No journey in the plan reaches ${name(s.id)}.`, `How do you get to ${name(s.id)}?`, { stops: [s.id] });
      // Nights paid for after everyone on the booking has left.
      for (const s of live(plan.stays)) {
        const who = attendees(crowd, s.bookingId ? bookings.get(s.bookingId)?.who : undefined), leave = path.filter(x => x.from === s.stopId).at(-1), when = leave && shown.get(leave.id)?.dep, out = wallOf(s.checkOut + "T00:00"), gone = when && wallOf(when.local);
        if (!leave || !out || !gone || out.dated !== gone.dated || path.slice(path.indexOf(leave) + 1).some(x => x.to === s.stopId) || !who.each || !who.ids.every(id => ids.includes(id))) continue;
        const nights = Math.round((out.wall - Math.floor(gone.wall / DAY) * DAY) / DAY);
        if (nights > 0) add("LODGING_PAST_DEPARTURE", "possible_conflict", "complete", "checkout_after_leaving", `Your stay in ${name(s.stopId)} runs ${nights} night${nights === 1 ? "" : "s"} past your ${ride(legOf.get(leave.id))} out.`, { legs: [leave.id], stops: [s.stopId], items: [s.id], members: ids, times: [{ what: "leaves", at: when! }], question: `Do you still need the last night${nights === 1 ? "" : "s"} in ${name(s.stopId)}?` });
      }
    }
    /** From one journey to the next, at a connection or in a town. */
    function change(a: Seg, b: Seg) {
        const pair = more([a.id, b.id], [a.to, b.from]), x = side.segments.get(a.id), y = side.segments.get(b.id), leg = legOf.get(b.id)!, wait = spread(a.arr, b.dep), connects = isVia(a.to) || (x?.journeyId !== undefined && x.journeyId === y?.journeyId);
        const terminals = [x?.toPlaceId, y?.fromPlaceId];
        const away = terminals.every(t => t !== undefined && t !== a.to) && terminals[0] !== terminals[1];
        // Terminal and leg references describe alternatives for the same movement.
        const moves = plan.transfers.filter(t => (t.from === a.id && t.to === b.id) ||
          (away && t.from === terminals[0] && t.to === terminals[1]));
        const known = moves.filter(t => Number.isSafeInteger(t.minutes) && t.minutes >= 0 &&
          ["customer", "verified", "estimate"].includes(t.basis));
        const missing = known.length !== moves.length;
        const conflict = new Set(known.map(t => t.minutes)).size > 1;
        const transfer = {
          hard: !known.length || missing || known.every(t => t.basis === "estimate") ? 0 : Math.min(...known.map(t => t.minutes)) * MINUTE,
          soft: known.length ? Math.max(...known.map(t => t.minutes)) * MINUTE : 0
        };
        const references = [...new Set(moves.flatMap(t => t.evidenceId ? [t.evidenceId] : []))].sort();
        const times = [...(shown.get(a.id)?.arr ? [{ what: "arrives", at: shown.get(a.id)!.arr! }] : []), ...(shown.get(b.id)?.dep ? [{ what: "leaves", at: shown.get(b.id)!.dep! }] : [])];
        // In a town the traveler may have hours or days. Without a stated journey, only a short wait is worth a question.
        const told = legOf.get(a.id)!.after && b.lead.known, open = connects || (!told && (!wait || wait[0] < TIGHT));
        if (missing || conflict || (away && open && !moves.length))
          ask("TERMINAL_CHANGE", conflict ? "contradictory" : "incomplete", conflict ? "transfer_times_disagree" : missing ? "transfer_incomplete" : "two_terminals",
            conflict ? "Different durations were supplied for this transfer." : "The transfer duration is missing.",
            "How long does it take between these two journeys?", { ...pair, evidence:references, times, ...(wait ? { minutes: minutes(wait) } : {}) });
        if (!wait) return;
        for (const t of moves) compared.add(t);
        const c = need(leg.connection), steps = need(legOf.get(a.id)!.after, leg.before, leg.checkIn);
        // A verified through minimum replaces the trip to town, never a separate departure requirement.
        const required = leg.connection && leg.connection.basis !== "estimate" ? need(leg.before, leg.checkIn) : steps;
        // A leg-pair duration covers the change as a whole. Never add the same time twice.
        const inclusive = moves.some(t => t.from === a.id && t.to === b.id);
        const hard = Math.max(c.hard, inclusive ? Math.max(required.hard, transfer.hard) : required.hard + transfer.hard);
        const soft = Math.max(c.soft, inclusive ? Math.max(steps.soft, transfer.soft) : steps.soft + transfer.soft);
        const from = (n: number) => `You have ${wait[0] === wait[1] ? lasting(wait[0] / MINUTE) : `between ${lasting(Math.max(0, wait[0]) / MINUTE)} and ${lasting(wait[1] / MINUTE)}`} to change in ${name(a.to)}, and ${lasting(n / MINUTE)} ${n === MINUTE ? "is" : "are"} needed.`;
        if (wait[1] < hard) add("CONNECTION_SHORT", "confirmed_conflict", "complete", "less_than_supplied_minimum", from(hard), { ...pair, evidence:references, times, minutes: minutes([hard - wait[1], hard - wait[0]]) });
        else if (wait[0] < soft) add("CONNECTION_SHORT", "possible_conflict", wait[0] === wait[1] ? "incomplete" : "ambiguous", wait[0] < hard ? "depends_on_clock" : "less_than_supplied_total", from(soft), { ...pair, evidence:references, times, minutes: minutes([soft - wait[1], soft - wait[0]]) });
        else if (!leg.connection && !moves.length && !away && open) ask("CONNECTION_UNCHECKED", "incomplete", "no_minimum_supplied", `You have ${wait[0] === wait[1] ? lasting(wait[0] / MINUTE) : "some time, but we don't know how much,"} to change in ${name(a.to)}. We don't know how long you need.`, `How long do you need to change in ${name(a.to)}?`, { ...pair, times, minutes: minutes(wait) });
    }

    /* ── Items against those journeys ── */
    const views = worlds.map(w => ({ list: stretches(w.path), loose: w.loose, touched: new Set(w.path.flatMap(s => [s.from, s.to])) }));
    const near = new Map<string, { item: Item; free: [number, number]; window: boolean; leg: string; end: "after" | "before"; all: Map<string, Item> }>();
    for (const item of items) {
      const mine = item.who.ids.filter(id => ids.includes(id));
      if (!mine.length) continue;
      const put = (o: Outcome) => { for (const id of mine) results.get(item.id)!.set(id, o); };
      if (item.untimed === "brief") { put({ verdict: item.loose ? "possible_conflict" : "confirmed_conflict", cause: { code: "WINDOW_MISSED", reason: "open_too_briefly", minutes: { min: item.short!, max: item.short! }, state: item.loose ? "incomplete" : "complete" } }); continue; }
      if (item.untimed) { put({ verdict: item.untimed === "none" ? "not_checked" : "unresolved" }); continue; }
      if (lost || !views.length || (!sure.length && !maybe.length)) { put({ verdict: "unresolved" }); continue; }
      work += views.reduce((n, v) => n + v.list.length, 0) * item.probes.length;
      if (work > limits.work) { stopped = true; put({ verdict: "unresolved" }); continue; }
      const outcomes = views.map(v => (item.any ? best : worst)(item.probes.map(p => place(item, p, v.list, v.loose, v.touched))));
      const o = combine(outcomes);
      // A traveler with a continuous, feasible itinerary cannot be placed on
      // an unassigned leg just because adding an unlisted journey would let
      // them take it. Ask for the link. Keep warnings on every viable path.
      const continuous = (i: number) => !views[i].list.some(s => s.kind === "gap");
      if (maybe.length === 1 && crowd.of.get(maybe[0].id)?.reason === "split_group" && o.cause?.reason === "depends_on_route" &&
          outcomes.some((x,i) => continuous(i) && x.verdict === "clear") &&
          outcomes.every((x,i) => !continuous(i) || x.verdict === "clear")) {
        const question = ask("TRAVELERS_UNKNOWN","incomplete","split_group",
          "This timing depends on an unassigned journey.", "Who is taking that journey?",
          {items:[item.id], legs:[maybe[0].id], members:mine});
        put({verdict:"unresolved", also:[question], near:o.near});
      } else put(o);
      for (const n of o.near ?? []) closest(n);
    }
    for (const n of near.values()) {
      const l = legOf.get(n.leg)!, into = n.end === "after", spot = name(into ? l.to : l.from), gap = n.free[0] === n.free[1] ? lasting(n.free[0] / MINUTE) : "some time", check = !into && l.mode === "flight" && !!l.before && !l.checkIn;
      const id = ask("TRANSFER_UNKNOWN", "incomplete", into ? "arrival_to_item" : check ? "check_in" : "item_to_departure", n.window ? `Your ${n.item.noun} in ${spot} is on a day you ${into ? "arrive" : "leave"}. We don't know how long ${into ? "the trip there" : check ? "check-in" : `the trip to your ${ride(l)}`} takes.` : into ? `Your ${n.all.size > 1 ? "first " : ""}${n.item.noun} in ${spot} starts ${gap} after your ${ride(l)} arrives. We don't know how long the trip there takes.` : `Your ${n.all.size > 1 ? "last " : ""}${n.item.noun} in ${spot} ends ${gap} before your ${ride(l)} leaves. We don't know how long ${check ? "check-in takes" : "it takes to get there"}.`,
        into ? `How long does it take to get into ${spot} after you arrive?` : check ? "How early do you need to check in?" : `How long does it take to reach your ${ride(l)} from ${spot}?`, { legs: [l.id], items: [...n.all.keys()].sort(), members: ids, ...(n.window ? {} : { minutes: minutes(n.free) }), times: [{ what: into ? "arrives" : "leaves", at: (into ? shown.get(l.id)!.arr : shown.get(l.id)!.dep)! }] });
      for (const item of n.all.values()) for (const m of item.who.ids.filter(x => ids.includes(x))) {
        const o = results.get(item.id)!.get(m)!;
        if (o.verdict === "clear") results.get(item.id)!.set(m, { verdict: "conditional", cause: { code: "TRANSFER_UNKNOWN", reason: id, state: "incomplete" } });
        else if (o.verdict === "conditional") results.get(item.id)!.set(m, { ...o, also: [...(o.also ?? []), id] });
      }
    }

    /** One item against one possible route. */
    function place(item: Item, p: Probe, list: Stretch[], weak: boolean, touched: Set<string>): Outcome {
      const here = (node: string): "yes" | "no" | "maybe" => node === UNKNOWN || !item.node ? "maybe" : node === item.node ? "yes" : [[node, item.node], [item.node, node]].some(([v, s]) => isVia(v) && !isVia(s) && fold(v.slice(4)) === fold(trip.stops.find(x => x.id === s)?.name)) ? "maybe" : "no";
      // On the day a stop begins or ends, a journey nobody listed could be the one that matters.
      const settled = (node: string, end: boolean) => { const s = trip.stops.find(x => x.id === node), a = s && wallOf(s.arriveOn + "T00:00"), z = s && wallOf(s.leaveOn + "T00:00"); return node === HOME || (!!a && !!z && item.day !== undefined && (end ? a.wall <= item.day && item.day < z.wall : a.wall < item.day && item.day <= z.wall)); };
      const nearby: Near[] = [];
      let open: Outcome | null = null, mixed = false, best: { s: Stretch; late: [number, number]; early: [number, number] } | null = null, anywhere = false;
      const raise = (verdict: Verdict, cause?: Cause) => { if (!open || ranks.indexOf(verdict) > ranks.indexOf(open.verdict)) open = { verdict, cause }; };
      for (const s of list) {
        const rel = here(s.node), hard = contains(s, p, false);
        mixed ||= !!hard.mixed;
        if (hard.state !== "no") anywhere = true;
        if (rel === "yes" && hard.state === "no" && !hard.mixed) { const by = (f: { late: [number, number]; early: [number, number] }) => Math.max(0, f.late[0]) + Math.max(0, f.early[0]); if (!best || by(hard) < by(best)) best = { s, late: hard.late, early: hard.early }; }
        if (hard.state === "no") continue;
        const about = s.b ?? s.a;
        if (rel === "no") { if ((s.kind === "end" || s.kind === "start") && !settled(s.node, s.kind === "end")) raise("possible_conflict", { code: "NOT_THERE", leg: s.a ?? s.b, reason: "later_journey_missing", state: "incomplete", node: s.node }); continue; }
        if (hard.mixed) { raise("unresolved", { code: "MIXED_DATES", leg: about, reason: "dated_and_undated", state: "incomplete" }); continue; }
        if (s.kind === "ride") { raise("possible_conflict", { code: "DURING_JOURNEY", leg: s.a, reason: "journey_without_route", state: "ambiguous" }); continue; }
        if (s.kind === "gap") { raise("unresolved", { code: "JOURNEY_GAP", leg: s.a, reason: "between_unlinked_journeys", state: "incomplete" }); continue; }
        if (hard.state === "maybe") {
          // The stop's own dates speak for the days in between, but not for the days of travel.
          const stop = trip.stops.find(x => x.id === item.node), a = stop && wallOf(stop.arriveOn + "T00:00"), z = stop && wallOf(stop.leaveOn + "T00:00"), within = !!a && !!z && item.day !== undefined && a.wall < item.day && item.day < z.wall;
          if (s.lacks.length) raise(within && rel === "yes" ? "conditional" : "unresolved", { code: "TIME_MISSING", leg: s.lacks[0], reason: "journey_time_missing", state: "incomplete" });
          // The allowance for a possible clock change is uncertainty, not
          // evidence that a clock change occurs. Compare local wall margins
          // only at the same unzoned stop. Never infer a UTC offset.
          else if (rel === "yes" && item.sure && !p.window && !p.minute &&
              p.spans.length === 1 && s.from.length === 1 && s.to.length === 1 &&
              p.spans[0].every(r => r.axis === "date" && r.frame === "place:" + s.node) &&
              (hard.late[1] <= 0 || (s.from[0].frame === p.spans[0][0].frame &&
                p.spans[0][0].wall - s.from[0].wall >= s.after.soft)) &&
              (hard.early[1] <= 0 || (s.to[0].frame === p.spans[0][1].frame &&
                s.to[0].wall - p.spans[0][1].wall >= s.lead.soft))) {
            raise("unresolved", {code:"ZONE_UNKNOWN", node:s.node, reason:"check_local_clock", state:"incomplete"});
          }
          else { const late = Math.max(0, hard.late[1]) >= Math.max(0, hard.early[1]); raise("possible_conflict", { code: late ? "STARTS_BEFORE_ARRIVAL" : "RUNS_PAST_DEPARTURE", leg: late ? s.a : s.b, minutes: minutes(late ? hard.late : hard.early), reason: "depends_on_clock", state: "ambiguous" }); }
          continue;
        }
        const soft = contains(s, p, true), touch = p.minute && soft.state === "yes" ? contains(s, { spans: p.minute }, true) : null;
        if (touch && touch.state !== "yes") { const late = Math.max(0, touch.late[1]) >= Math.max(0, touch.early[1]); raise("possible_conflict", { code: late ? "STARTS_BEFORE_ARRIVAL" : "RUNS_PAST_DEPARTURE", leg: late ? s.a : s.b, reason: "at_the_limit", state: "incomplete" }); continue; }
        if (soft.state !== "yes") { const late = Math.max(0, soft.late[1]) >= Math.max(0, soft.early[1]); raise("possible_conflict", { code: late ? "STARTS_BEFORE_ARRIVAL" : "RUNS_PAST_DEPARTURE", leg: late ? s.a : s.b, minutes: minutes(late ? soft.late : soft.early), reason: "less_than_estimate", state: "incomplete" }); continue; }
        if (rel === "yes") {
          // An unknown transfer can spoil every plan near the journey, not just the nearest one.
          const arrived = s.a && !s.after.known && legOf.get(s.a) && shown.get(s.a)?.arr, leaving = s.b && !s.lead.known && legOf.get(s.b) && shown.get(s.b)?.dep;
          if (arrived) nearby.push({ item, window: p.window !== undefined, free: [-hard.late[1], -hard.late[0]], leg: s.a!, end: "after" });
          if (leaving) nearby.push({ item, window: p.window !== undefined, free: [-hard.early[1], -hard.early[0]], leg: s.b!, end: "before" });
        }
        // A booking that never says where it goes leaves the way to it unknown, and the place after it is only inferred.
        if (s.b && !legOf.has(s.b) && hard.early[1] <= -FAR) assumed.add("TRANSFER_UNDER_12_HOURS");
        const vague = s.a && !legOf.has(s.a) ? s.a : s.b && !legOf.has(s.b) && hard.early[1] > -FAR ? s.b : fog;
        // With no journey in, being there is not known until the day after the stop begins. With no journey out, not from the day it ends.
        const stop = trip.stops.find(x => x.id === s.node), from = stop && wallOf(stop.arriveOn + "T00:00"), to = stop && wallOf(stop.leaveOn + "T00:00"), known = !!from && !!to && item.day !== undefined && (s.kind === "start" ? from.wall < item.day : item.day < to.wall);
        const missing = trip.local || known || !stop ? null : s.kind === "start" ? "OUTBOUND_MISSING" as const : s.kind === "end" && trip.returnsHome === true ? "RETURN_MISSING" as const : null, odd = [s.a, s.b].find(id => !!id && legOf.has(id) && !Object.hasOwn(nouns, legOf.get(id)!.mode));
        if (rel === "yes" && item.sure && !vague && (missing || odd)) raise("conditional", missing ? { code: missing, leg: s.a ?? s.b, reason: "journey_missing", state: "incomplete" } : { code: "MODE_UNSUPPORTED", leg: odd, reason: "mode_unsupported", state: "unsupported" });
        else if (rel === "yes" && item.sure && !weak && !vague) raise("clear");
        else raise("conditional", vague ? { code: "BOOKING_WITHOUT_ROUTE", leg: vague, reason: "journey_without_route", state: "incomplete" } : rel === "yes" && item.sure ? { code: "JOURNEY_GAP", leg: s.a ?? s.b, reason: "order_uncertain", state: "incomplete" } : { code: "PLACE_UNRESOLVED", reason: "place_unknown", state: "ambiguous" });
      }
      if (open) return { ...(open as Outcome), near: nearby };
      if (mixed) return { verdict: "unresolved", cause: { code: "MIXED_DATES", reason: "dated_and_undated", state: "incomplete" } };
      // From here on, no reading of this route has the traveler there for the whole item.
      const doubt = weak || fog || item.loose || (!item.sure && anywhere), verdict = doubt ? "possible_conflict" as const : "confirmed_conflict" as const, state = doubt ? "ambiguous" as const : "complete" as const;
      if (!item.node || (!item.sure && !anywhere && !best)) { const during = list.findLast(s => s.b && s.kind !== "ride" && contains(s, p, false).late[1] <= 0)?.b ?? list[0]?.b; return { verdict, cause: { code: "DURING_JOURNEY", leg: during, reason: "under_way", state } }; }
      const b = best as { s: Stretch; late: [number, number]; early: [number, number] } | null;
      if (!b) {
        if (touched.has(item.node) || reached.has(item.node)) return { verdict, cause: { code: "NOT_THERE", reason: "never_there", state, node: item.node } };
        return { verdict: "unresolved", cause: { code: "STOP_NOT_REACHED", reason: "no_journey_to_stop", state: "incomplete", node: item.node } };
      }
      const late = Math.max(0, b.late[0]) >= Math.max(0, b.early[0]);
      if (p.window !== undefined) return { verdict, cause: { code: "WINDOW_MISSED", leg: late ? b.s.a : b.s.b, ...((late ? b.late : b.early)[0] > 0 ? { minutes: minutes(late ? b.late : b.early) } : {}), reason: late ? "arrives_too_late" : "leaves_too_early", state } };
      return { verdict, cause: { code: late ? "STARTS_BEFORE_ARRIVAL" : "RUNS_PAST_DEPARTURE", leg: late ? b.s.a : b.s.b, minutes: minutes(late ? b.late : b.early), reason: late ? "arrives_after_start" : "leaves_before_end", state } };
    }
    function closest({ item, window, free, leg, end }: Near) {
      if (free[0] >= FAR) { assumed.add("TRANSFER_UNDER_12_HOURS"); return; }
      const key = leg + end, old = near.get(key), all = (old?.all ?? new Map<string, Item>()).set(item.id, item);
      // One question for each end of a journey, about the nearest item with a time of its own.
      const nearer = !old || (window !== old.window ? !window : free[0] < old.free[0] || (free[0] === old.free[0] && item.id < old.item.id));
      near.set(key, nearer ? { item, free, window, leg, end, all } : { ...old, all });
    }
  }

  /* ── One result for each item ── */
  const done: ItemResult[] = [];
  for (const item of items) {
    const each = results.get(item.id)!, list = [...each.entries()], at = (v: Verdict) => list.filter(([, o]) => o.verdict === v), notes: string[] = [];
    let verdict: Verdict = list.length ? ranks.find(v => at(v).length)! : "not_checked";
    const clash = at("confirmed_conflict");
    if (!item.who.each && clash.length && clash.length < list.length) verdict = "possible_conflict";
    if (!item.who.each && (clash.length || at("possible_conflict").length)) notes.push(ask("ITEM_TRAVELERS_UNKNOWN", "ambiguous", "attendees_unknown", `We don't know who is going to your ${item.noun}${item.node ? ` in ${name(item.node)}` : ""}.`, `Who is going to this ${item.noun}?`, { items: [item.id], members: item.who.ids }));
    for (const [id, o] of list) if (o.cause && ["confirmed_conflict", "possible_conflict"].includes(o.verdict)) notes.push(tell(item, id, o.verdict === "confirmed_conflict" && verdict !== "confirmed_conflict" ? { verdict: "possible_conflict", cause: { ...o.cause, state: "ambiguous" } } : o, list.length));
    for (const [, o] of list) {
      notes.push(...(o.also ?? []));
      if (o.cause?.reason === "check_local_clock" && o.cause.node)
        notes.push(ask("ZONE_UNKNOWN","incomplete","no_zone","Local times appear to fit, but the clock change is unknown.",
          "Which time zone applies in " + name(o.cause.node) + "?", {items:[item.id], stops:[o.cause.node]}));
      else if (o.cause?.code === "MIXED_DATES") notes.push(ask("MIXED_DATES", "incomplete", "dated_and_undated", "Some plans have calendar dates and others only a day number, so they can't be compared.", "What is the first date of the trip?", {}));
      else if (o.cause?.code === "TRANSFER_UNKNOWN") notes.push(o.cause.reason);
      else if (o.cause && (o.verdict === "unresolved" || o.verdict === "conditional")) for (const f of found.values()) if (f.code === o.cause.code && (f.items.includes(item.id) || (!!o.cause.leg && (f.legs.includes(o.cause.leg) || f.items.includes(o.cause.leg))) || (!!o.cause.node && f.stops.includes(o.cause.node)))) notes.push(f.id);
    }
    if (!notes.length && (verdict === "unresolved" || verdict === "conditional")) {
      const near = new Set(list.flatMap(([, o]) => o.cause?.leg ? [o.cause.leg] : [])), about = [...found.values()].filter(f => f.kind === "missing_information" && (f.items.includes(item.id) || f.legs.some(id => near.has(id)) || f.members.some(m => item.who.ids.includes(m)) || (!!item.stopId && f.stops.includes(item.stopId))));
      notes.push(...(about.length ? about : [...found.values()].filter(f => f.kind === "missing_information")).map(f => f.id));
    }
    done.push({ id: item.id, ...(item.stopId ? { stopId: item.stopId } : {}), verdict, findings: [...new Set(notes)].sort(), byMember: Object.fromEntries(list.sort(([a], [b]) => a < b ? -1 : 1).map(([id, o]) => [id, o.verdict])) });
  }
  function tell(item: Item, member: string, { verdict, cause }: Outcome, count: number): string {
    const c = cause!, l = c.leg ? legOf.get(c.leg) : undefined, kind = verdict === "confirmed_conflict" ? "confirmed_conflict" as const : "possible_conflict" as const, t = c.leg ? shown.get(c.leg) : undefined, m = c.minutes, exact = m && m.min === m.max && Number.isFinite(m.min) ? lasting(m.min) : "", thing = `${item.noun}${item.node && name(item.node) !== "an unknown place" ? ` in ${name(item.node)}` : ""}`, may = kind === "possible_conflict", whose = count > 1 || crowd.all.length > 1 && !item.who.each ? "the" : "your";
    const ready = l && c.code === "STARTS_BEFORE_ARRIVAL" && (l.after?.minutes ?? 0) > 0, early = l && c.code === "RUNS_PAST_DEPARTURE" && ((l.before?.minutes ?? 0) + (l.checkIn?.minutes ?? 0)) > 0, by = exact ? `${exact} ` : "";
    const text = c.reason === "open_too_briefly" ? `Your ${thing} needs ${lasting(m!.min)} more than the place is open for that day.`
      : c.reason === "at_the_limit" ? `Your ${thing} ${item.point === "end" ? "ends" : "starts"} just as ${c.code === "STARTS_BEFORE_ARRIVAL" ? ready ? `you can get there from ${whose} ${ride(l)}` : `${whose} ${ride(l)} arrives` : early ? `you need to leave for ${whose} ${ride(l)}` : `${whose} ${ride(l)} leaves`}. We don't know how long it lasts.`
      : c.code === "STARTS_BEFORE_ARRIVAL" ? `Your ${thing} ${item.point === "end" ? may ? "may end" : "ends" : may ? "may start" : "starts"} ${by}before ${ready ? `you can get there from ${whose} ${ride(l)}` : `${whose} ${ride(l)} arrives`}.`
      : c.code === "RUNS_PAST_DEPARTURE" ? `Your ${thing} ${item.point === "start" ? may ? "may start" : "starts" : may ? "may end" : "ends"} ${by}after ${early ? `you need to leave for ${whose} ${ride(l)}` : `${whose} ${ride(l)} leaves`}.`
      : c.code === "WINDOW_MISSED" ? `Your ${thing} ${may ? "may not fit" : "does not fit"} between ${whose} ${ride(l)} and its opening time that day.`
      : c.code === "DURING_JOURNEY" ? `Your ${thing} ${may ? "may be" : "is"} during a journey.`
      : c.reason === "never_there" ? `Your ${thing} includes a traveler whose journeys do not go there.` : `The plan has you in ${name(c.node ?? HOME)} when your ${thing} takes place.`;
    const times = [...(item.at ? [{ what: "starts", at: item.at }] : []), ...(item.until ? [{ what: "ends", at: item.until }] : []), ...(c.code === "STARTS_BEFORE_ARRIVAL" && t?.arr ? [{ what: "arrives", at: t.arr }] : []), ...(c.code === "RUNS_PAST_DEPARTURE" && t?.dep ? [{ what: "leaves", at: t.dep }] : [])];
    const evidence = [l?.evidenceId, l?.bookingId && bookings.get(l.bookingId)?.evidenceId].filter((x): x is string => !!x);
    return add(c.code, kind, c.state, c.reason, text, { items: [item.id], legs: l ? [l.id] : [], stops: item.stopId ? [item.stopId] : [], members: [member], times, evidence, assumptions: kind === "confirmed_conflict" ? ["LISTED_JOURNEYS", "ONE_CLOCK"] : [], ...(m && Number.isFinite(m.min) && Number.isFinite(m.max) ? { minutes: m } : {}),
      ...(c.reason === "later_journey_missing" ? { question: `How do you get from ${name(c.node!)} to ${item.node ? name(item.node) : "your " + item.noun}?` } : {}) });
  }
  const restricted = namesRestrictedPlace(plan, routeEvidence);
  if (restricted.plan || restricted.details) add("RESTRICTED_PLACE", "unsupported", "unsupported", restricted.details ? "named_in_route_details" : "existing_review_decides", "This route may include Nepal. The existing Nepal review has to settle that first.");
  if (stopped) add("LIMIT_REACHED", "unsupported", "unsupported", "work_limit", "This trip is too complex to check completely.");
  return finish();

  function zoneAnswer(l: Leg) {
    const s = side.segments.get(l.id);
    const gaps = [[l.depart,l.from,s?.fromZone],[l.arrive,l.to,s?.toZone]] as const;
    const needed = gaps.filter(([m,node]) => m && !m.zone && !m.offset && !placeZone(node));
    return needed.length && needed.every(([, , zone]) => zone) ? { zoneAnswered: true } : {};
  }
  function finish(): RouteAssessment {
    const local = new Set([...trip.stops, ...plan.activities, ...plan.stays].map(x => x.id));
    const unread = plan.transfers.some(t => !compared.has(t) && !local.has(t.from) && !local.has(t.to));
    if (unread && legs.length > 1) ask("CONNECTION_UNCHECKED", "incomplete", "transfer_not_compared",
      "A supplied transfer could not be matched to a timed connection.", "Which journeys does this transfer connect?", { legs: legs.map(l => l.id).sort() });
    const list = [...found.values()], place = new Map<string, number>();
    // Earlier problems come first, because later ones often follow from them.
    for (const f of list) place.set(f.id, Math.min(...f.legs.map(id => { const s = segs.find(x => x.id === id); return (s?.dep[0] ?? s?.arr[0])?.lo ?? Infinity; }), ...f.items.map(id => items.find(x => x.id === id)?.probes[0]?.spans[0]?.[0].lo ?? Infinity), Infinity));
    const by = (a: Finding, b: Finding) => weight(a) - weight(b) || cmp(place.get(a.id)!, place.get(b.id)!) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0), of = (k: FindingKind) => list.filter(f => f.kind === k).sort(by);
    const conflicts = of("confirmed_conflict"), possible = of("possible_conflict"), questions = of("missing_information"), unsupported = of("unsupported"), results = [...done, ...skipped].sort((a, b) => a.id < b.id ? -1 : 1);
    const next = [...questions, ...possible.filter(f => f.question)].sort((a, b) => urgency(a) - urgency(b) || by(a, b))[0], tally = Object.fromEntries(ranks.map(v => [v, results.filter(r => r.verdict === v).length])) as Record<Verdict, number>;
    const checked = segs.length > 0 && results.some(r => r.verdict !== "not_checked") || segs.length > 1;
    const status: AssessmentStatus = conflicts.length ? "conflict" : possible.length ? "possible_conflict" : unsupported.length ? "unsupported" : questions.length ? "needs_information" : checked ? "no_conflict_in_verified_segments" : "not_checked";
    const legList: LegResult[] = legs.map(l => ({ id: l.id, ...zoneAnswer(l), evidenceState: legState.get(l.id)!, continuous: !broken.has(l.id) && !copies.has(l.id) }));
    const state = (total: number, ok: number) => total === 0 ? "not_checked" as const : ok === total ? "checked" as const : ok ? "partly" as const : "not_checked" as const, timed = segs.filter(s => legs.some(l => l.id === s.id) && s.dep.length && s.arr.length).length, judged = results.filter(r => ["confirmed_conflict", "possible_conflict", "conditional", "clear"].includes(r.verdict)).length;
    return { version: ASSESSMENT_VERSION, tripId: trip.id, ...(trip.revision ? { revision: trip.revision } : {}), assessedAt: now, status, routeEvidence: { state: side.state, ...(side.reason ? { reason: side.reason } : {}) },
      conflicts, possible, questions, unsupported, nextQuestion: next ? { id: next.id, text: next.question! } : null, journeys: journeys.sort((a, b) => a.legs.join() + a.members.join() < b.legs.join() + b.members.join() ? -1 : 1), legs: legList, items: results,
      coverage: { legs: { total: legs.length, timed, travelersKnown: legs.filter(l => crowd.of.get(l.id)!.sure).length }, items: { total: results.length, ...tally },
        checks: [{ check: "items_against_journeys", state: state(results.length, judged) }, { check: "journey_order", state: state(journeys.length, journeys.filter(j => j.order === "certain").length) }, { check: "connections", state: legs.length < 2 ? "not_checked" : questions.some(f => ["CONNECTION_UNCHECKED", "TERMINAL_CHANGE"].includes(f.code)) || unread || journeys.some(j => j.order !== "certain") ? "partly" : "checked" },
          { check: "transfers_to_and_from_terminals", state: questions.some(f => f.code === "TRANSFER_UNKNOWN") ? "partly" : state(results.length, judged) }, { check: "items_against_each_other", state: "left_to_baseline" }, { check: "opening_hours_of_timed_items", state: "left_to_baseline" }, { check: "hotel_nights_rooms_and_check_in", state: "left_to_baseline" }, { check: "visas_transit_and_airport_rules", state: "not_checked" }] },
      evidenceUsed: [...used.values()].sort((a, b) => a.kind + a.ref < b.kind + b.ref ? -1 : 1), assumptions: [...assumed].sort(), withhold: hold([...conflicts, ...possible, ...unsupported, ...questions]) };
  }
}
const kinds: FindingKind[] = ["confirmed_conflict", "possible_conflict", "unsupported", "missing_information"];
const cmp = (a: number, b: number) => a === b ? 0 : a < b ? -1 : 1;
const weight = (f: Finding) => f.evidenceState === "contradictory" ? 0 : 1;
/** Questions whose answer can change the most conclusions come first. */
const first: RouteCode[] = ["ROUTE_EVIDENCE_REJECTED", "TIME_CONTRADICTION", "TIME_INVALID", "TIME_SKIPPED", "MIXED_DATES", "BOOKING_LINK_INVALID", "TRAVELERS_CONFLICT", "TRAVELERS_UNKNOWN", "ZONE_CONFLICT", "ORDER_UNKNOWN", "JOURNEY_ORDER_CONFLICT", "DUPLICATE_RECORD", "BOOKING_WITHOUT_ROUTE", "ROUND_TRIP_TIMES_MISSING", "ITEM_TRAVELERS_UNKNOWN", "TIME_REPEATED", "TERMINAL_CHANGE", "JOURNEY_GAP", "JOURNEY_INCOMPLETE", "STOP_NOT_REACHED", "MEMBER_ROUTE_MISSING", "TIME_MISSING", "TRANSFER_UNKNOWN", "CONNECTION_UNCHECKED", "OUTBOUND_MISSING", "RETURN_MISSING", "PLACE_CONFLICT", "PLACE_UNRESOLVED", "ZONE_UNKNOWN", "MODE_UNKNOWN"];
const urgency = (f: Finding) => { const i = first.indexOf(f.code); return i < 0 ? first.length : i; };
const nearAll = (all: Outcome[], o: Outcome): Outcome => ({ ...o, near: all.flatMap(x => x.near ?? []) });
const worst = (all: Outcome[]): Outcome => nearAll(all, [...all].sort((a, b) => ranks.indexOf(a.verdict) - ranks.indexOf(b.verdict))[0]);
/** One alternative that works is enough. Among equals, the one that waits for the fewest answers, then the nearest miss. */
const best = (all: Outcome[]): Outcome => [...all].sort((a, b) => ranks.indexOf(b.verdict) - ranks.indexOf(a.verdict) || (a.near?.length ?? 0) - (b.near?.length ?? 0) || cmp(a.cause?.minutes?.min ?? Infinity, b.cause?.minutes?.min ?? Infinity))[0];
/** Several routes are possible. Only what holds in all of them is certain. */
function combine(all: Outcome[]): Outcome {
  if (all.every(o => o.verdict === all[0].verdict)) return nearAll(all, all[0]);
  const clash = all.find(o => o.verdict === "confirmed_conflict") ?? all.find(o => o.verdict === "possible_conflict");
  return nearAll(all, clash ? { verdict: "possible_conflict", cause: { ...clash.cause!, state: "ambiguous", reason: "depends_on_route" } } : all.find(o => o.verdict === "unresolved") ?? worst(all));
}
function hold(list: Finding[]): Withheld[] {
  const out = new Map<string, Withheld>(), put = (check: Withheld["check"], f: Finding) => { const key = [check, ...f.legs, "|", ...f.stops, "|", ...f.items].join(","), old = out.get(key); if (old) old.because.push(f.id); else out.set(key, { check, because: [f.id], legs: f.legs, stops: f.stops, items: f.items, members: f.members }); };
  for (const f of list) {
    if (["RESTRICTED_PLACE", "LIMIT_REACHED", "MIXED_DATES"].includes(f.code)) { put("everything", f); continue; }
    if (f.items.length) put("move_item", f);
    if (f.legs.length) put("change_leg", f);
    // An open question about a journey or a place leaves free time around it unproven.
    if (f.legs.length || f.stops.length || ["MEMBER_ROUTE_MISSING", "BOOKING_WITHOUT_ROUTE"].includes(f.code)) put("add_item", f);
    if (["JOURNEY_GAP", "OUTBOUND_MISSING", "RETURN_MISSING", "STOP_NOT_REACHED", "ORDER_UNKNOWN", "BOOKING_WITHOUT_ROUTE", "TERMINAL_CHANGE", "MEMBER_ROUTE_MISSING"].includes(f.code)) put("add_transport", f);
  }
  return [...out.values()];
}
function refuse(plan: unknown, now: unknown, { reason, large }: { reason: string; large?: boolean }): RouteAssessment {
  const code: RouteCode = large ? "TOO_LARGE" : "INPUT_INVALID", text = large ? "This trip has too many parts to check." : "The trip details could not be read, so the route was not checked.", trip = (plan as TripPlan | undefined)?.trip, id = typeof trip?.id === "string" ? trip.id : "";
  const f: Finding = { id: code, code, kind: "unsupported", evidenceState: large ? "unsupported" : "contradictory", reason, legs: [], stops: [], items: [], members: [], text, evidence: [], assumptions: [] };
  return { version: ASSESSMENT_VERSION, tripId: id, assessedAt: typeof now === "string" ? now : "", status: large ? "unsupported" : "invalid_input", routeEvidence: { state: "absent" }, conflicts: [], possible: [], questions: [], unsupported: [f], nextQuestion: null, journeys: [], legs: [], items: [],
    coverage: { legs: { total: 0, timed: 0, travelersKnown: 0 }, items: { total: 0, confirmed_conflict: 0, possible_conflict: 0, unresolved: 0, conditional: 0, clear: 0, not_checked: 0 }, checks: [] }, evidenceUsed: [], assumptions: [], withhold: [{ check: "everything", because: [code], legs: [], stops: [], items: [], members: [] }] };
}
