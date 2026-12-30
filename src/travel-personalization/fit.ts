// Whether rooms, tickets, prices and places fit the people who go. Only supplied rules count. No age, need or relationship is guessed.
import { type Booking, type Stay, type Suitability } from "@/travel-intelligence";
import type { SupplierFact } from "./contracts";
import { count, dayOf, dayText, labelOf } from "./clock";
import { share, type Who } from "./people";
import { live, needKey, proofOf, type Pref, type Use } from "./read";
import type { Ask } from "./report";
import { namesOf, townOf, type Item, type Ride } from "./timeline";
import { asks, named, sourceIds, unknownWho, type Context, type Source } from "./windows";

type Person = { id: string; infant: boolean; adult: boolean; /** Completed years this traveler can be. */ lo: number; hi: number };
/** An adult with no age is 18 or more, a child under 18, and an infant under 2. Nothing narrower is assumed. A child whose stated age is under 2 counts as an infant for room rules, whatever the plan calls them. */
export function persons(c: Context): Person[] {
  const { party } = c.plan, of = (id: string, kind: "adult" | "child" | "infant", age?: number): Person => ({ id, infant: kind === "infant" || (age !== undefined && age < 2), adult: kind === "adult", lo: age ?? (kind === "adult" ? 18 : 0), hi: age ?? (kind === "adult" ? 130 : kind === "child" ? 17 : 1) });
  if (party.members?.length) return party.members.map(m => of(m.id, m.kind, m.age)).sort((a, b) => a.id < b.id ? -1 : 1);
  return [...Array.from({ length: party.adults }, (_, n) => of("adult-" + n, "adult")), ...Array.from({ length: party.children }, (_, n) => of("child-" + n, "child", party.childAges.length === party.children ? party.childAges[n] : undefined)), ...Array.from({ length: party.infants }, (_, n) => of("infant-" + n, "infant"))];
}
type FactOf<K extends SupplierFact["kind"]> = Extract<SupplierFact, { kind: K }>;
type Rule<K extends SupplierFact["kind"]> = { state: "none" } | { state: "unclear"; /** Any of these may be the one that holds. */ facts: FactOf<K>[] } | { state: "current"; fact: FactOf<K>; evidence: string; records: number };
/** One usable rule, or none. Two that disagree, or one whose evidence is not current for these dates, stay unclear. */
function rule<K extends SupplierFact["kind"]>(c: Context, targets: string[], kind: K, use: Use): Rule<K> {
  const all = [...new Set(targets)].flatMap(t => c.facts.of(t)).filter((f): f is FactOf<K> => f.kind === kind).sort((a, b) => a.id < b.id ? -1 : 1);
  if (!all.length) return { state: "none" };
  const say = (f: SupplierFact) => JSON.stringify(Object.entries(f).filter(([k, v]) => !["id", "appliesTo", "evidenceId"].includes(k) && v !== undefined).sort(([a], [b]) => a < b ? -1 : 1)), good = all.filter(f => proofOf(c.plan, f.evidenceId, c.now, use).state === "current");
  if (good.length && new Set(good.map(say)).size === 1) return { state: "current", fact: good[0], evidence: good[0].evidenceId, records: good.length };
  return { state: "unclear", facts: good.length ? good : all };
}
const ruleAsk = (what: string, id: string): Ask => ({ id: "RULE:" + id, prompt: `Can you check the ${what} rule with the provider for your dates?`, reason: "The rule on record is not confirmed for these dates, so it isn't used." });
const headcount = (c: Context) => c.plan.party.adults + c.plan.party.children + c.plan.party.infants;
/** The list of travelers and the counts disagree, so nothing that depends on the number is certain. */
export const countUnclear = (c: Context) => { const { party } = c.plan, m = party.members, n = (k: string) => m!.filter(x => x.kind === k).length; return !!m?.length && (n("adult") !== party.adults || n("child") !== party.children || n("infant") !== party.infants); };
export const partyAsk: Ask = { id: "PARTY", prompt: "How many people are traveling?", reason: "Two parts of the trip disagree." };
const people = (n: number) => n === 1 ? "1 person" : `${n} people`;

/* ── Rooms ── */
function stayWho(c: Context, s: Stay): { sure: boolean; ids: string[] } {
  const b = c.plan.bookings.find(x => x.id === s.bookingId && x.status !== "cancelled"), w: Who = c.crowd.who(b?.who);
  // A group that travels apart for a day still sleeps in the same rooms unless a stay says otherwise.
  return b?.who ? { sure: !w.maybe.length, ids: w.yes } : { sure: !c.plan.party.split, ids: c.crowd.all };
}
export function rooms(c: Context) {
  const disputed = countUnclear(c);
  const all = persons(c), stays = live(c.plan.stays), wishes = c.prefs.filter((p): p is Pref & { kind: "rooms" } => p.kind === "rooms"), listed = !!c.plan.party.members?.length;
  for (const s of [...stays].sort((a, b) => a.id < b.id ? -1 : 1)) {
    const span = [dayOf(s.checkIn), dayOf(s.checkOut)], dates = { from: s.checkIn, to: s.checkOut }, group = stayWho(c, s), guests = listed ? all.filter(p => group.ids.includes(p.id)) : all, n = guests.length, grown = guests.filter(p => !p.infant).length;
    // Two stays for the same nights may share the group between them.
    const beside = stays.some(o => { const x = [dayOf(o.checkIn), dayOf(o.checkOut)]; return o !== s && span.every(Boolean) && x.every(Boolean) && x[0]!.dated === span[0]!.dated && x[0]!.day < span[1]!.day && span[0]!.day < x[1]!.day; });
    const place = townOf(c.plan, s.stopId), where = place ? ` in ${place}` : "", base = { stays: [s.id], members: listed ? group.ids : [], days: span[0] ? [span[0].day] : [], facts: [s.id] }, known = Number.isInteger(s.rooms) && s.rooms! > 0 ? s.rooms! : undefined;
    const use: Use = { dates, names: namesOf(c.plan, [s.stopId]), travelers: headcount(c) }, r = rule(c, [s.id, s.bookingId ?? s.id], "occupancy", use), stated = s.maxGuestsPerRoom !== undefined, own = stated ? proofOf(c.plan, s.occupancyEvidenceId, c.now, use).state : "missing";
    const clash = r.state === "current" && r.fact.maxGuestsPerRoom !== undefined && stated && own === "current" && r.fact.maxGuestsPerRoom !== s.maxGuestsPerRoom;
    const limit = clash ? undefined : r.state === "current" && r.fact.maxGuestsPerRoom !== undefined ? r.fact.maxGuestsPerRoom : stated && own === "current" ? s.maxGuestsPerRoom! : undefined, infants = r.state === "current" ? r.fact.infantsCount : undefined, evidence = [...(r.state === "current" ? [r.evidence] : []), ...(s.occupancyEvidenceId ? [s.occupancyEvidenceId] : [])];
    const unsure = beside || !group.sure || disputed;
    // One of the limits on record would leave somebody out.
    const tight = known !== undefined && [...(r.state === "unclear" ? r.facts : r.state === "current" ? [r.fact] : []).map(f => f.maxGuestsPerRoom), s.maxGuestsPerRoom].some(l => l !== undefined && l * known < n), full = known !== undefined && (n > 2 * known || tight);
    const rate = (missing: string[]) => c.report.repricing.push({ id: `rooms_missing:${s.id}`, tripId: c.plan.trip.id, revision: c.plan.trip.revision!, reason: "rooms_missing", affected: [s.id], travelers: n, ...(limit !== undefined && known !== undefined ? { coveredTravelers: limit * known } : {}), ...(known !== undefined ? { rooms: known } : {}), dates, missing });
    if (known !== undefined && limit !== undefined) {
      const beds = limit * known, sized = `The booked ${known === 1 ? "room" : `${known} rooms`}${where} ${known === 1 ? "sleeps" : "sleep"} ${beds}`;
      if (grown > beds || (infants === true && n > beds)) {
        c.report.add({ ...base, key: `OCCUPANCY_EXCEEDED:${s.id}`, code: "OCCUPANCY_EXCEEDED", certainty: unsure ? "possible" : "certain", text: `${sized}, and your group is ${people(infants === false ? grown : n)}.`, impact: "The hotel may refuse the extra guests.", evidence, same: ["STAY_OCCUPANCY", "STAY_ROOMS_MISMATCH"],
          asks: [disputed ? partyAsk : unsure ? { id: "ROOMS:" + s.id, prompt: `Who stays in these rooms${where}?`, reason: "Some of your group may sleep somewhere else." } : { id: "ROOMS:" + s.id, prompt: `Would you like to add a room${where} or choose a larger one?`, reason: "The booked rooms don't sleep everyone." }] });
        if (!unsure) rate(["room_count", "price_for_added_rooms", "taxes"]);
      } else if (n > beds && infants === undefined) c.report.add({ ...base, key: `INFANT_RULE_UNKNOWN:${s.id}`, code: "INFANT_RULE_UNKNOWN", certainty: "unknown", text: `${sized}. Whether an infant counts toward that limit is not known.`, impact: "The room may or may not be large enough.", evidence, same: ["STAY_OCCUPANCY"], asks: [{ id: "INFANTS:" + s.id, prompt: `Does the hotel${where} count infants toward the room limit?`, reason: "Hotels differ, so this isn't assumed." }] });
    } else if (full && (clash || r.state === "unclear" || (stated && own !== "missing"))) c.report.add({ ...base, key: `SUPPLIER_RULE_UNCLEAR:${s.id}`, code: "SUPPLIER_RULE_UNCLEAR", certainty: "unknown", text: `The room limit on record${where} is not confirmed for your dates.`, impact: "The rooms may or may not sleep everyone.", evidence, same: ["STAY_OCCUPANCY"], asks: [ruleAsk("room limit", s.id)] });
    else if (full && !unsure) c.report.add({ ...base, key: `OCCUPANCY_UNKNOWN:${s.id}`, code: "OCCUPANCY_UNKNOWN", certainty: "unknown", text: `Your group is ${people(n)} in ${count(known!, "room")}${where}. How many each room sleeps is not known.`, impact: "The rooms may or may not sleep everyone.", same: ["STAY_OCCUPANCY"], asks: [{ id: "OCCUPANCY:" + s.id, prompt: `How many people can sleep in each room${where}?`, reason: "The group is large for the rooms booked." }] });

    for (const p of wishes) {
      const nights = span.every(Boolean) ? Array.from({ length: Math.min(400, Math.max(1, span[1]!.day - span[0]!.day)) }, (_, k) => span[0]!.day + k).some(p.on) : true;
      if (!nights || (listed && !share(p.who, group.ids).length)) continue;
      const mark = span[0]?.day ?? 0, more = { ...base, pref: p, members: listed ? share(p.who, group.ids) : [] }, wanted = p.value.rooms, asked = p.value.together ?? [], sets = asked.filter(x => x.every(m => group.ids.includes(m))), torn = asked.filter(x => x.some(m => group.ids.includes(m)) && !x.every(m => group.ids.includes(m)));
      const unknown = () => { c.report.add({ ...more, key: `ROOM_SHARING_UNKNOWN:${p.id}+${s.id}`, code: "ROOM_SHARING_UNKNOWN", certainty: "unknown", text: `Whether the rooms${where} match what you asked for is not known.`, impact: "The room arrangement is still open.", asks: [{ id: "ROOM_PLAN:" + s.id, prompt: known === undefined ? `How many rooms are booked${where}?` : `Who shares each room${where}?`, reason: "The booking doesn't say." }] }); c.states.set(p.id, mark, "unresolved"); };
      if (torn.length) {
        // Certain only for a night that was asked for, on which everyone has a known bed and no booked place holds them all.
        const list = stays.map(o => ({ o, g: stayWho(c, o), a: dayOf(o.checkIn), b: dayOf(o.checkOut) })), nights = span[0] && span[1] && span[0].dated === span[1].dated ? Array.from({ length: Math.min(400, Math.max(0, span[1].day - span[0].day)) }, (_, k) => span[0]!.day + k).filter(p.on) : [];
        const night = nights.find(n => { const there = list.filter(x => x.a && x.b && x.a.dated === span[0]!.dated && x.a.day <= n && n < x.b.day); return there.every(x => x.g.sure) && torn.some(x => x.every(m => there.some(t => t.g.ids.includes(m))) && !there.some(t => x.every(m => t.g.ids.includes(m)))); });
        if (night === undefined || list.some(x => !x.a || !x.b)) { unknown(); continue; }
        const other = list.filter(x => x.o !== s && x.a!.day <= night && night < x.b!.day && torn.some(t => t.some(m => x.g.ids.includes(m)))).map(x => x.o);
        c.report.add({ ...more, key: `ROOM_REQUEST_UNMET:${p.id}+apart+${[s, ...other].map(o => o.id).sort().join("+")}`, stays: [s, ...other].map(o => o.id).sort(), code: "ROOM_REQUEST_UNMET", certainty: "certain", members: [...new Set(torn.flat())].sort(), text: "Some people asked to share a room, and they are booked in different places for the same nights.", impact: "They can't be in one room as booked.", asks: [{ id: "ROOM_PLAN:" + p.id, prompt: "Should the people who asked to share a room stay in the same place?", reason: "They are booked in two places for the same nights." }] });
        c.states.set(p.id, mark, "broken"); continue;
      }
      if (wanted !== undefined && known !== undefined && known < wanted) {
        if (unsure) { unknown(); continue; }
        c.report.add({ ...more, key: `ROOM_REQUEST_UNMET:${p.id}+${s.id}`, code: "ROOM_REQUEST_UNMET", certainty: "certain", text: `You asked for ${count(wanted, "room")}. ${count(known, "room")} ${known === 1 ? "is" : "are"} booked${where}.`, impact: "The group would share fewer rooms than you wanted.", asks: [{ id: "ROOMS:" + s.id, prompt: `Would you like to ask for ${count(wanted - known, "more room")}${where}?`, reason: "Fewer rooms are booked than you asked for." }] });
        c.states.set(p.id, mark, "broken"); rate(["room_count", "price_for_added_rooms", "taxes"]);
      } else if (known === undefined || (sets.length && limit === undefined) || (sets.length && unsure)) unknown();
      else if (sets.some(x => x.length > limit!)) { c.report.add({ ...more, key: `ROOM_REQUEST_UNMET:${p.id}+${s.id}`, code: "ROOM_REQUEST_UNMET", certainty: "certain", text: `Some people asked to share a room, and no booked room${where} sleeps that many.`, impact: "They can't all be in one room.", evidence, asks: [{ id: "ROOMS:" + s.id, prompt: `Would you like to look for a larger room${where}?`, reason: "The booked rooms are too small for the people who want to share." }] }); c.states.set(p.id, mark, "broken"); }
      else if (sets.length && !packs(sets, n, known, limit!)) unknown();
      else c.states.set(p.id, mark, "met");
    }
  }
}
/** Tries to place the largest groups first. A miss means "not known", never "impossible". */
function packs(sets: string[][], guests: number, rooms: number, limit: number) {
  const left = Array<number>(rooms).fill(limit), used = new Set<string>();
  for (const s of [...sets].sort((a, b) => b.length - a.length)) { if (s.some(m => used.has(m))) return false; const at = left.findIndex(n => n >= s.length); if (at < 0) return false; left[at] -= s.length; s.forEach(m => used.add(m)); }
  return left.reduce((a, b) => a + b, 0) >= guests - used.size;
}

/* ── Tickets, admission and prices ── */
export function tickets(c: Context) {
  const disputed = countUnclear(c), all = persons(c), listed = !!c.plan.party.members?.length, targets = new Map<string, { booking?: Booking; ids: string[]; who: Who; noun: string; where: string; day: number | null; source: Source; stay: boolean }>();
  const put = (id: string, booking: Booking | undefined, x: Item | Ride, day: number | null) => {
    const old = targets.get(id), src: Source = { id: x.id, who: x.who, alts: 1, blocks: [], ...("slots" in x ? { item: x } : { ride: x }) };
    // Several entries of one booking: only people named on all of them are sure.
    if (old) { old.ids = [...new Set([...old.ids, ...x.ids])]; const yes = share(old.who.yes, x.who.yes); old.who = { yes, maybe: [...new Set([...old.who.yes, ...old.who.maybe, ...x.who.yes, ...x.who.maybe])].filter(m => !yes.includes(m)).sort() }; return; }
    const town = "slots" in x ? townOf(c.plan, x.node) : ""; targets.set(id, { booking, ids: x.ids, who: booking ? c.crowd.who(booking.who, x.who.maybe.length ? undefined : x.who.yes) : x.who, noun: x.noun, where: town ? ` in ${town}` : "", day, source: src, stay: false });
  };
  const live_ = new Map(live(c.plan.bookings).map(b => [b.id, b]));
  for (const i of c.items) if (i.kind !== "rest" && i.doubt !== "gone") { const b = live_.get(i.ids[1] ?? i.id); if (b?.type !== "stay") put(b?.id ?? i.id, b, i, i.day); }
  for (const r of c.rides) { const b = live_.get(r.ids[1] ?? ""); put(b?.id ?? r.id, b, r, r.dep?.wall.day ?? null); }
  for (const [id, t] of [...targets].sort(([a], [b]) => a < b ? -1 : 1)) {
    const day = t.day === null ? undefined : labelOf(t.day, c.dated), dates = day ? { from: day, to: day } : undefined, on = day ? ` on ${dayText(day)}` : "", thing = `the ${t.noun}${t.where}${on}`, q = t.booking?.quantity;
    const sure = listed ? all.filter(p => t.who.yes.includes(p.id)) : t.who.maybe.length ? [] : all, whole = listed ? all.filter(p => t.who.yes.includes(p.id) || t.who.maybe.includes(p.id)) : all, open = whole.length > sure.length;
    const base = { ...sourceIds(t.source), items: t.source.item ? t.ids : t.ids.filter(x => x !== t.source.id), days: t.day === null ? [] : [t.day], facts: t.ids }, nodes = t.source.item ? [t.source.item.node] : [t.source.ride!.from, t.source.ride!.to], use: Use = { ...(dates ? { dates } : {}), names: namesOf(c.plan, nodes, t.source.item?.activity?.place ?? t.booking?.place) }, a = rule(c, t.ids, "admission", { ...use, travelers: headcount(c) });
    if (a.state === "unclear") { if (a.facts.some(f => whole.some(p => p.lo < (f.minAge ?? 0) || p.hi > (f.maxAge ?? 130)) || (f.ticketFromAge !== undefined && !sure.every(p => p.adult)))) c.report.add({ ...base, key: `SUPPLIER_RULE_UNCLEAR:${id}`, code: "SUPPLIER_RULE_UNCLEAR", certainty: "unknown", members: listed ? whole.map(p => p.id) : [], text: `The age rule on record for ${thing} is not confirmed for your dates.`, impact: "Some of your group may not be admitted.", evidence: a.facts.map(f => f.evidenceId).sort(), asks: [ruleAsk("age", id)] }); }
    else if (a.state === "current") {
      const { minAge: lo = 0, maxAge: hi = 130 } = a.fact, out = sure.filter(p => p.hi < lo || p.lo > hi), vague = whole.filter(p => !(p.hi < lo || p.lo > hi) && (p.lo < lo || p.hi > hi)), ruled = a.fact.minAge !== undefined || a.fact.maxAge !== undefined;
      if (ruled && out.length) c.report.add({ ...base, key: `ADMISSION_NOT_MET:${id}`, code: "ADMISSION_NOT_MET", certainty: "certain", members: listed ? out.map(p => p.id) : [], text: `The provider's age rule for ${thing} doesn't admit ${people(out.length)} in your group.`, impact: "They could be turned away.", evidence: [a.evidence], asks: [{ id: "ADMISSION:" + id, prompt: `The age rule for ${thing} rules out part of your group. Would you like to look at other options for everyone?`, reason: "The rule comes from the provider." }] });
      else if (ruled && vague.length) c.report.add({ ...base, key: `ADMISSION_AGE_UNKNOWN:${id}`, code: "ADMISSION_AGE_UNKNOWN", certainty: "unknown", members: listed ? vague.map(p => p.id) : [], text: `${thing[0].toUpperCase()}${thing.slice(1)} has an age rule, and an age needed to check it is missing.`, impact: "Some of your group may not be admitted.", evidence: [a.evidence], asks: [{ id: "AGE:" + id, prompt: `Does everyone going to ${thing} meet the provider's age rule?`, reason: "One age is missing. You don't have to give it." }] });
      else if (ruled && open && whole.some(p => p.hi < lo || p.lo > hi)) lacksWho(c, t.source, id, base);
    }
    // One car or one private transfer is not one ticket, so a number there says nothing about people.
    if (q !== undefined && t.booking && !["stay", "transfer", "other"].includes(t.booking.type)) {
      const from = a.state === "current" ? a.fact.ticketFromAge : undefined, need = (ps: Person[], side: "min" | "max") => ps.filter(p => from === undefined ? side === "max" || p.adult : side === "max" ? p.hi >= from : p.lo >= from).length, min = need(sure, "min"), max = need(sure, "max"), restaurant = t.booking.type === "restaurant";
      const word = restaurant ? "place" : "ticket";
      if (q < min) { c.report.add({ ...base, key: `TICKETS_SHORT:${id}`, code: "TICKETS_SHORT", certainty: disputed && !t.booking.who ? "possible" : "certain", members: listed ? sure.map(p => p.id) : [], text: `There ${q === 1 ? "is" : "are"} ${count(q, word)} for ${thing}, and at least ${min} ${min === 1 ? "is" : "are"} needed.`, impact: "Someone could be left without a place.", ...(a.state === "current" ? { evidence: [a.evidence] } : {}), asks: [disputed && !t.booking.who ? partyAsk : { id: "TICKETS:" + id, prompt: `Do you need ${count(min - q, `more ${word}`)} for ${thing}?`, reason: "Fewer are booked than people going." }] });
        if (!disputed || t.booking.who) c.report.repricing.push({ id: `tickets_missing:${id}`, tripId: c.plan.trip.id, revision: c.plan.trip.revision!, reason: "tickets_missing", affected: [id], travelers: min, coveredTravelers: q, ...(dates ? { dates } : {}), missing: [`price_for_${min - q}_more`, "taxes"] }); }
      else if (q < max) c.report.add({ ...base, key: `TICKET_RULE_UNKNOWN:${id}`, code: "TICKET_RULE_UNKNOWN", certainty: "unknown", members: listed ? sure.map(p => p.id) : [], text: `There ${q === 1 ? "is" : "are"} ${count(q, word)} for ${thing}. Whether everyone in your group needs one is not known.`, impact: "You may need more, or you may not.", asks: [{ id: "TICKETS:" + id, prompt: `Does everyone need a ${word} for ${thing}?`, reason: `There are fewer ${word}s than people going.` }] });
      else if (open && q < need(whole, "min")) lacksWho(c, t.source, id, base);
    }
    price(c, { id, targets: t.ids, guests: sure.length, thing, base, use, currency: t.booking?.paid?.currency });
  }
  for (const s of live(c.plan.stays)) { const g = stayWho(c, s), d = dayOf(s.checkIn), town = townOf(c.plan, s.stopId); if (g.sure) price(c, { id: s.id, targets: [s.id, s.bookingId ?? s.id], guests: listed ? g.ids.length : all.length, rooms: s.rooms, thing: `the stay${town ? ` in ${town}` : ""}`, base: { stays: [s.id], days: d ? [d.day] : [], facts: [s.id] }, use: { dates: { from: s.checkIn, to: s.checkOut }, names: namesOf(c.plan, [s.stopId]) } }); }
}
function lacksWho(c: Context, s: Source, id: string, base: object) {
  const thing = s.item ?? { id: s.ride!.id, noun: s.ride!.noun };
  c.report.add({ ...base, key: `PARTICIPANTS_UNKNOWN:${id}`, code: "PARTICIPANTS_UNKNOWN", certainty: "unknown", text: "Nobody said who takes part in a plan with an age rule or a fixed number of tickets.", impact: "Nothing is assumed about who is there.", asks: [asks.who(c, { ...thing, id })] });
}
/** Says only that one stated price covers fewer people or rooms. The existing cost engine works out what that means. */
function price(c: Context, x: { id: string; targets: string[]; guests: number; rooms?: number; thing: string; base: object; use: Use; currency?: string }) {
  // The group a price was quoted for is what is compared here, so it does not rule the source out.
  const p = rule(c, x.targets, "price_scope", x.use);
  if (p.state === "none") return;
  const fewer = (f: FactOf<"price_scope">) => f.travelers !== undefined && f.travelers < x.guests, short = (f: FactOf<"price_scope">) => fewer(f) || (f.rooms !== undefined && x.rooms !== undefined && f.rooms < x.rooms), f = p.state === "current" ? p.fact : p.facts.find(short);
  if (!f || !short(f)) return;
  const few = fewer(f);
  if (p.state === "unclear") { c.report.add({ ...x.base, key: `SUPPLIER_RULE_UNCLEAR:price+${x.id}`, code: "SUPPLIER_RULE_UNCLEAR", certainty: "unknown", text: `What the price on record for ${x.thing} covers is not confirmed for your dates.`, impact: "The price may leave part of your group out.", evidence: p.facts.map(y => y.evidenceId).sort(), asks: [{ id: "PRICE_SCOPE:" + x.id, prompt: `Does the price for ${x.thing} cover everyone?`, reason: "The price on record may be for fewer people." }] }); return; }
  const e = c.plan.evidence.find(e => e.id === p.evidence);
  c.report.add({ ...x.base, key: `PRICE_COVERS_FEWER:${x.id}`, code: "PRICE_COVERS_FEWER", certainty: "possible", text: few ? `One price for ${x.thing} covers ${people(f.travelers!)}, and ${x.guests} are going.` : `One price for ${x.thing} covers ${count(f.rooms!, "room")}, and ${x.rooms} are booked.`, impact: "The real cost may be higher. The trip total has not been changed.", evidence: [p.evidence],
    asks: [{ id: "PRICE_SCOPE:" + x.id, prompt: p.records > 1 ? `Do the ${p.records} prices on record for ${x.thing} together cover everyone?` : `Is there also a price for the ${few ? "others" : "other rooms"} for ${x.thing}?`, reason: p.records > 1 ? "Each of them covers only part of what you need." : "The price on record doesn't cover everyone." }] });
  c.report.repricing.push({ id: `price_covers_fewer_travelers:${x.id}`, tripId: c.plan.trip.id, revision: c.plan.trip.revision!, reason: "price_covers_fewer_travelers", affected: [x.id], travelers: x.guests, ...(f.travelers !== undefined ? { coveredTravelers: f.travelers } : {}), ...(x.rooms !== undefined ? { rooms: x.rooms } : {}), ...(x.use.dates ? { dates: x.use.dates } : {}), ...(e?.currency ?? x.currency ? { currency: e?.currency ?? x.currency } : {}),
    missing: [...(few ? [`price_for_${x.guests}_travelers`] : [`price_for_${x.rooms}_rooms`]), ...(f.taxes === "included" ? [] : ["taxes"])] });
}

/* ── Access ── */
export function access(c: Context, p: Pref & { kind: "access" }) {
  const key = needKey(p.value.need), bookings = new Map(live(c.plan.bookings).map(b => [b.id, b])), notes = (id?: string) => bookings.get(id ?? "")?.suitability ?? [];
  type Part = { id: string; about: { items?: string[]; legs?: string[]; stays?: string[] }; who: Who; claims: Suitability[]; day: number | null; end?: number; name: string; names: string[] };
  const everyone = { yes: c.crowd.all, maybe: [] }, parts: Part[] = [];
  for (const i of c.items) {
    const claims = [...(i.activity?.suitability ?? []), ...notes(i.ids[1] ?? i.id)];
    if (i.kind === "rest" || (i.kind === "meal" && i.activity && !claims.length && i.activity.place?.precision !== "venue") || (i.kind === "transport" && !claims.length && !!i.activity)) continue;
    parts.push({ id: i.id, about: { items: i.ids }, who: i.who, claims, day: i.day, name: named(c, i), names: namesOf(c.plan, [i.node], i.activity?.place) });
  }
  for (const l of live(c.plan.legs)) { const r = c.rides.find(x => x.id === l.id)!; parts.push({ id: l.id, about: { legs: [l.id], items: r.ids.slice(1) }, who: r.who, claims: [...(l.suitability ?? []), ...notes(l.bookingId)], day: r.dep?.wall.day ?? null, name: `The ${r.noun} from ${townOf(c.plan, l.from) || "there"} to ${townOf(c.plan, l.to) || "there"}`, names: namesOf(c.plan, [l.from, l.to]) }); }
  for (const s of live(c.plan.stays)) { const g = stayWho(c, s), a = dayOf(s.checkIn), b = dayOf(s.checkOut), t = townOf(c.plan, s.stopId); parts.push({ id: s.id, about: { stays: [s.id] }, who: g.sure ? { yes: g.ids, maybe: [] } : { yes: [], maybe: everyone.yes }, claims: [...(s.suitability ?? []), ...notes(s.bookingId)], day: a?.day ?? null, ...(b ? { end: b.day } : {}), name: `The stay${t ? ` in ${t}` : ""}`, names: namesOf(c.plan, [s.stopId]) }); }
  let n = 0;
  for (const x of parts.sort((a, b) => a.id < b.id ? -1 : 1)) {
    const sure = share(p.who, x.who.yes), maybe = share(p.who, x.who.maybe);
    if ((!sure.length && !maybe.length) || (x.day !== null && !Array.from({ length: Math.min(400, Math.max(1, (x.end ?? x.day) - x.day + 1)) }, (_, k) => x.day! + k).some(p.on))) continue;
    const day = labelOf(x.day ?? c.first, c.dated), found = x.claims.filter(s => needKey(s.need) === key && proofOf(c.plan, s.evidenceId, c.now, { names: x.names, ...(x.day === null ? {} : { dates: { from: day, to: x.end === undefined ? day : labelOf(x.end, c.dated) } }) }).state === "current"), no = found.filter(s => !s.meets), yes = found.filter(s => s.meets), on = x.day === null || x.end !== undefined ? "" : ` on ${dayText(day)}`;
    const mark = n++, more = { pref: p, ...x.about, members: sure.length ? sure : maybe, days: x.day === null ? [] : [x.day], same: ["ACCESS_NOT_MET", "ACCESS_UNVERIFIED"] };
    if (no.length) {
      const certain = !yes.length && sure.length > 0;
      c.report.add({ ...more, key: `ACCESS_NOT_MET:${p.id}+${x.id}`, code: "ACCESS_NOT_MET", certainty: certain ? "certain" : "possible", text: certain ? `${x.name}${on} doesn't meet an access need you gave, according to a verified source.` : yes.length ? `Verified sources disagree about whether ${x.name[0].toLowerCase()}${x.name.slice(1)}${on} meets an access need you gave.` : `${x.name}${on} doesn't meet an access need you gave, and nobody said whether the person who has it takes part.`, impact: "Part of your group may not be able to take part.", evidence: found.map(s => s.evidenceId),
        asks: [{ id: `ACCESS_OPTIONS:${p.id}+${x.id}`, prompt: certain ? `Would you like to look for another option for everyone${on}?` : `Can you check access for this plan${on}?`, reason: certain ? "A verified source says this one doesn't fit." : "The answer is not clear yet." }] });
      c.states.set(p.id, mark, certain ? "broken" : "possible");
    } else if (yes.length) c.states.set(p.id, mark, "met");
    else { c.report.add({ ...more, key: `ACCESS_UNCONFIRMED:${p.id}`, code: "ACCESS_UNCONFIRMED", certainty: "unknown", text: "Nobody has confirmed yet that every place and journey meets an access need you gave.", impact: "Unconfirmed doesn't mean unsuitable. It still has to be checked.", asks: [{ id: "ACCESS:" + p.id, prompt: "Have the places you booked confirmed your access needs?", reason: "No current, verified source answers this for part of your trip." }] }); c.states.set(p.id, mark, "unresolved"); }
  }
}

/* ── Who goes along ── */
export function accompanied(c: Context, p: Pref & { kind: "accompanied" }) {
  let n = 0;
  for (const s of [...c.items.map((i): Source => ({ id: i.id, item: i, who: i.who, alts: 1, blocks: [] })), ...c.rides.map((r): Source => ({ id: r.id, ride: r, who: r.who, alts: 1, blocks: [] }))]) {
    const day = s.item ? s.item.day : s.ride!.dep?.wall.day ?? s.ride!.arr?.wall.day ?? null, named_ = share(p.who, s.who.yes), maybe = share(p.who, s.who.maybe);
    if ((!named_.length && !maybe.length) || (day !== null && !p.on(day))) continue;
    const mark = n++, by = (m: string, list: string[]) => p.value.by.some(x => (x !== m || p.everyone) && list.includes(x)), alone = named_.filter(m => !by(m, s.who.yes));
    const never = alone.filter(m => !by(m, s.who.maybe)), unclear = [...alone.filter(m => !never.includes(m)), ...maybe.filter(m => !by(m, s.who.yes))].sort();
    if (never.length) {
      // An entry whose booking is gone may not take place, and someone who is also named as company may be fine alone.
      const sure = s.item?.doubt !== "gone" && !never.every(m => p.value.by.includes(m));
      const label = day === null ? "" : ` on ${dayText(labelOf(day, c.dated))}`, thing = s.item ? named(c, s.item) : `The ${s.ride!.noun} from ${townOf(c.plan, s.ride!.from) || "there"} to ${townOf(c.plan, s.ride!.to) || "there"}`;
      c.report.add({ key: `NOT_ACCOMPANIED:${p.id}+${s.id}`, code: "NOT_ACCOMPANIED", certainty: sure ? "certain" : "possible", pref: p, ...sourceIds(s), members: never, days: day === null ? [] : [day], text: `${thing}${label} doesn't include anyone you asked to go along.`, impact: "The company you asked for is missing.", facts: s.item?.ids ?? s.ride!.ids, asks: [s.item?.doubt === "gone" ? asks.gone(c, s.item) : { id: "COMPANY:" + s.id, prompt: `Who goes along to the ${s.item?.noun ?? s.ride!.noun}${label}?`, reason: "You asked that someone is always there." }] });
      c.states.set(p.id, mark, sure ? "broken" : "possible");
    } else if (unclear.length) unknownWho(c, p, s, unclear, day ?? c.first, mark);
    else c.states.set(p.id, mark, "met");
  }
}
