// Order, direction and dates across several stops. A middle stop never leads home, and an unknown mode is never a flight.
import { HOME, type Activity, type Leg, type TripPlan } from "./contracts";
import { isStop } from "./geography";
import { issue, tidy, type Issue } from "./issues";
import { together } from "./group";
import { active, clocked, isVia, journey, nodeName, parties, riders, route, zoned } from "./journey";
import { daysBetween, gap, labelOf, parse } from "./time";

// Directions to the traveler, not any mention of a word. Wording is never proof, so these are possible conflicts.
const airport = /\b((to|at|from|for|reach) the airport|airport (transfer|check[- ]in|departure|drop[- ]off|pick[- ]?up)|(fly|flying|flight) home|fly back to|(catch|board) (your|the) flight|check in for (your|the) flight)\b/i;
const homeward = /\b(head(ing)? home(?! to (your|the) (apartment|hotel|rental|room))|return(ing)? home(?!-)|(fly|flying|flight|journey) home|fly back to|last moments (of|in)|end of (your|the) trip)\b/i;
export const textOf = (a: Pick<Activity, "title" | "description" | "tip">) => [a.title, a.description, a.tip].filter(Boolean).join(". ");

export function checkContinuity(raw: TripPlan): Issue[] {
  const plan = clocked(raw);
  const issues: Issue[] = [], { trip } = plan, legs = route(plan), stops = journey(plan);
  const say = (...a: Parameters<typeof issue>) => { issues.push(issue(...a)); };
  const name = (node: string) => nodeName(plan, node);
  const position = (node: string) => node === HOME ? -1 : trip.stops.findIndex(s => s.id === node);
  /** Follows connections, so home → via:London → stop counts as reaching the stop. */
  const reaches = (from: string, to: string) => legs.some((l, i) => {
    if (l.from !== from) return false;
    let at = l.to;
    for (const next of legs.slice(i + 1)) { if (!isVia(at)) break; if (next.from === at) at = next.to; }
    return at === to;
  });
  /** Where a leg finally leads once its connections are followed. */
  const chain = (i: number, path = legs) => { const all = [path[i]]; while (isVia(all.at(-1)!.to) && path[i + all.length]?.from === all.at(-1)!.to) all.push(path[i + all.length]); return all; };
  const chainInto = (i: number) => { const all = [legs[i]]; while (isVia(all[0].from) && legs[i - all.length]?.to === all[0].from) all.unshift(legs[i - all.length]); return all; };
  const placed = (l: Leg) => [zoned(plan, l.depart ?? { local: "" }, l.from), zoned(plan, l.arrive ?? { local: "" }, l.to)].every(m => !m.local || !!m.zone || !!m.offset);
  const local = !!trip.local || trip.stops.length === 1 && isStop(plan, trip.origin, trip.stops[0]) && !(trip.originZone && trip.stops[0].zone && trip.originZone !== trip.stops[0].zone);

  if (trip.stops.length && !local && !reaches(HOME, trip.stops[0].id)) say("OUTBOUND_LEG_MISSING", "missing_information", [trip.stops[0].id],
    `We don't know how you get from ${trip.origin} to ${trip.stops[0].name}.`, { severity: "advisory", facts: { from: trip.origin, to: trip.stops[0].name } });
  trip.stops.slice(1).forEach((s, i) => {
    const from = trip.stops[i];
    if (!reaches(from.id, s.id)) say("INTERCITY_LEG_MISSING", "missing_information", [from.id, s.id],
      `We don't know how you get from ${from.name} to ${s.name}.`, { facts: { from: from.name, to: s.name } });
  });
  const last = trip.stops.at(-1);
  /** A round trip can go home from an earlier stop once the last one is over. Getting back there is then what is missing. */
  const lateHome = (l: Leg, path = legs) => { const i = path.findIndex(x => x.id === l.id); return i >= 0 && !!last && !!l.depart && l.from !== last.id && trip.stops.some(s => s.id === l.from) && chain(i, path).at(-1)!.to === HOME && (daysBetween(last.leaveOn, labelOf(l.depart)) ?? -1) >= 0; };
  /** Whether this journey home is the last one booked for the people who land there, while someone else has not gone home from here too. */
  const leaves = (l: Leg, path: Leg[], from: number) => {
    const hops = chain(path.indexOf(l), path), end = hops.at(-1)!, on = hops.map(h => riders(plan, h)).filter(w => w?.length), who = on.length ? on.reduce((x, y) => x!.filter(id => y!.includes(id))) : undefined, all = active(plan.legs), named = (x: Leg) => riders(plan, x) ?? [];
    return !!who?.length && !path.slice(path.indexOf(end) + 1).some(x => named(x).length) && (plan.party.members ?? []).some(({ id }) => {
      const own = all.filter(x => named(x).includes(id));
      return !who.includes(id) && (!own.some(x => x.to === HOME) || own.some(x => Math.max(position(x.from), position(x.to)) > from));
    });
  };
  const missingBack = !!last && legs.some(l => lateHome(l));
  if (last && !local) {
    if (trip.returnsHome === "unknown") { if (!reaches(last.id, HOME)) say("RETURN_UNKNOWN", "missing_information", [last.id], `We don't know whether you go home from ${last.name}.`, { severity: "advisory" }); }
    else if (trip.returnsHome && !missingBack && !reaches(last.id, HOME)) say("RETURN_LEG_MISSING", "missing_information", [last.id],
      `We don't know how you get home from ${last.name}.`, { severity: "advisory", facts: { from: last.name, to: trip.origin } });
  }

  // Each part of the group has its own chain of journeys. A break in one that may not concern everyone is only possible.
  for (const { who, plan: own } of parties(plan)) { const legs = route(own), concerns = (x: Leg) => together(plan.party, who, riders(plan, x)) === "same"; legs.forEach((l, i) => {
    const from = position(l.from), to = position(l.to), evidence = l.evidenceId ? [l.evidenceId] : [];
    if (l.mode === "unknown") say("TRANSPORT_MODE_UNKNOWN", "missing_information", [l.id], `The type of transport from ${name(l.from)} to ${name(l.to)} is unknown.`, { facts: { from: name(l.from), to: name(l.to) } });
    const known = (node: string, at: number) => node === HOME || isVia(node) || at >= 0;
    if (!known(l.from, from) || !known(l.to, to) || l.from === l.to) { say("LEG_DISCONTINUOUS", "confirmed_conflict", [l.id], "This leg does not join two places on the trip.", { evidence, needsInput: true }); return; }
    if (last && lateHome(l, legs)) { if (legs[i - 1]?.to !== l.from) say("LEG_DISCONTINUOUS", "missing_information", [l.id, last.id], `We don't know how you get from ${last.name} to ${name(l.from)}.`, { facts: { from: last.name, to: name(l.from) } }); }
    // Someone who is named on it can go home before the others. It is a contradiction only once nobody is left to travel on.
    else if (from >= 0 && from < trip.stops.length - 1 && chain(i, legs).at(-1)!.to === HOME) { if (!leaves(l, legs, from)) say("RETURN_HOME_EARLY", plan.party.split && !riders(plan, l)?.length ? "potential_conflict" : "confirmed_conflict", [l.id],
      `This leg goes home from ${name(l.from)}, but ${trip.stops[from + 1].name} comes next.`, { evidence, needsInput: true }); }
    else if (from >= 0 && to >= 0 && to < from) say("LEG_REVERSED", "confirmed_conflict", [l.id], `This leg goes from ${name(l.from)} back to ${name(l.to)}, but the trip runs the other way.`, { evidence, needsInput: true });
    const next = legs[i + 1];
    if (next && l.to !== next.from && !lateHome(next, legs)) {
      // Missing links between consecutive stops are already reported above.
      const a = position(l.to), b = position(next.from), forward = !isVia(l.to) && !isVia(next.from) && b > a && l.to !== HOME && next.from !== HOME;
      // A side trip with no way back listed is a gap, not a contradiction.
      if (isVia(l.to) || isVia(next.from)) say("LEG_DISCONTINUOUS", "missing_information", [l.id, next.id], `We don't know how you get from ${name(l.to)} to ${name(next.from)}.`, { facts: { from: name(l.to), to: name(next.from) } });
      // Without time zones, local clocks can put two joined legs in the wrong order. Then the break is only possible.
      else if (!forward) say("LEG_DISCONTINUOUS", next.to === l.from && !(placed(l) && placed(next)) || !concerns(l) || !concerns(next) ? "potential_conflict" : "confirmed_conflict", [l.id, next.id], `One leg ends in ${name(l.to)}, but the next starts in ${name(next.from)}.`, { needsInput: true });
    }
    const twin = legs.findIndex(o => o.from === l.from && o.to === l.to && o.depart?.local === l.depart?.local && o.arrive?.local === l.arrive?.local);
    if (twin < i) say("LEG_DUPLICATED", l.depart ? "confirmed_conflict" : "potential_conflict", [legs[twin].id, l.id], `The journey from ${name(l.from)} to ${name(l.to)} is listed twice.`, { severity: "important", needsInput: true });
  }); }

  for (const s of stops) {
    const stop = trip.stops.find(x => x.id === s.stopId)!;
    const compare = (leg: Leg | undefined, at: Leg["arrive"], expected: string, verb: string) => {
      if (!leg || !at) return;
      const off = daysBetween(expected, labelOf(at));
      if (off) say("TRANSFER_DATE_MISMATCH", riders(plan, leg) && parties(plan).length > 1 ? "potential_conflict" : "confirmed_conflict", [leg.id, stop.id], `The plan has you ${verb} ${stop.name} on a different day from your transport.`,
        { severity: "important", needsInput: true, facts: { planned: expected, transport: labelOf(at) } });
    };
    compare(s.arrival, s.arrival?.arrive, stop.arriveOn, "reaching");
    if (!s.departure || !lateHome(s.departure)) compare(s.departure, s.departure?.depart, stop.leaveOn, "leaving");
  }

  /* Nights at each stop, plus nights spent travelling, must fill the trip. */
  const between = daysBetween(trip.startOn, trip.endOn), overnight = trip.overnightAfterDays?.length ?? 0;
  const nights = trip.stops.reduce((n, s) => n + s.nights, 0);
  // A journey that lands on an earlier date, or crosses the date line, gains or loses a calendar day, so one night more or less may be right.
  const nodes = [trip.originZone, ...trip.stops.map(s => s.zone), ...(trip.returnsHome === true ? [trip.originZone] : [])], noon = (zone: string) => ({ at: { local: (parse({ local: trip.startOn + "T12:00" })?.dated ? trip.startOn : "2027-01-15") + "T12:00", zone }, node: zone });
  const line = trip.stops.some((s, i) => i > 0 && (daysBetween(trip.stops[i - 1].leaveOn, s.arriveOn) ?? 0) < 0) || nodes.some((z, i) => { const y = nodes[i - 1], g = z && y && gap(noon(y), noon(z)); return !!g && Math.abs(g.min) > 720; }) || route(plan).some(l => { const g = l.depart && l.arrive && gap({ at: l.depart, node: l.from }, { at: l.arrive, node: l.to }), p = l.depart && parse(l.depart), q = l.arrive && parse(l.arrive); return !!g && !!p && !!q && (q.day < p.day || (g.exact && Math.abs(g.min - ((q.day - p.day) * 1440 + q.minute - p.minute)) > 720)); });
  const dateLine = line && !(between !== null && between + 1 !== trip.days) && Math.abs(nights - trip.nights) <= 1 && nights + overnight <= trip.days && Math.abs(trip.stops.reduce((n, s) => n + s.days, 0) - trip.days) <= 1;
  if ((between !== null && between + 1 !== trip.days) || nights !== trip.nights || nights + overnight > Math.max(0, trip.days - 1) || trip.stops.reduce((n, s) => n + s.days, 0) !== trip.days)
    say("NIGHTS_INCONSISTENT", dateLine ? "potential_conflict" : "confirmed_conflict", [trip.id], between !== null && between + 1 !== trip.days ? `The trip dates cover ${between + 1} days, but the plan is for ${trip.days}.` : `The stops add up to ${nights} hotel nights, but the trip has ${trip.nights} over ${trip.days} days.`, { severity: "important", facts: { stopNights: nights, tripNights: trip.nights, days: trip.days } });

  /* Wording that sends people to an airport or home at the wrong time. */
  for (const a of plan.activities) {
    const s = stops.find(x => x.stopId === a.stopId);
    if (!s || a.status === "cancelled") continue;
    const text = textOf(a), onward = s.onward;
    if (onward.type === "next_stop" && homeward.test(text)) say("DEPARTURE_TEXT_TOO_EARLY", "potential_conflict", [a.id], `This reads like the end of the trip, but ${onward.name} comes after ${s.name}.`);
    const day = a.on ?? (a.start && labelOf(a.start)), stay = trip.stops.find(x => x.id === a.stopId)!;
    if (onward.type === "home" && homeward.test(text) && day && (daysBetween(day, stay.leaveOn) ?? 0) > 0)
      say("DEPARTURE_TEXT_TOO_EARLY", "potential_conflict", [a.id], `This reads like the end of the trip, but you are in ${s.name} for longer.`);
    if (!airport.test(text)) continue;
    // Only the leg that matches this day can justify an airport. Arrival day looks at the way in.
    const arriving = day === stay.arriveOn && day !== stay.leaveOn;
    const leg = arriving ? s.arrival : s.departure;
    const at = leg ? legs.findIndex(l => l.id === leg.id) : -1, whole = at < 0 ? [] : arriving ? chainInto(at) : chain(at);
    if (whole.some(l => l.mode === "flight")) continue;
    if (!arriving && onward.type === "next_stop" && !leg) say("DEPARTURE_TEXT_TOO_EARLY", "potential_conflict", [a.id], `This sends you to an airport, but you are going on to ${onward.name} and no flight is planned.`);
    else say("FLIGHT_ASSUMED", "potential_conflict", [a.id], leg && leg.mode !== "unknown"
      ? `This mentions an airport, but the ${arriving ? "arrival" : "departure"} is by ${leg.mode}.` : "This assumes a flight, but the transport is unknown.");
  }
  return tidy(issues);
}
