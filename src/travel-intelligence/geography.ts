// Place consistency from supplied labels and coordinates. Distances here are straight lines, never travel times.
import type { Coordinates, Moment, Place, Stop, TripPlan } from "./contracts";
import { issue, tidy, type Issue } from "./issues";
import { clocked, isVia, nodeName, route, verifiedBy, zoned } from "./journey";
import { daysBetween, gap, labelOf, type Point } from "./time";
import { atHome, longVisit, overruns, passive, stayStop, timed } from "./schedule";

export type GeographicDistance = { type: "geographic_distance"; meters: number; note: "Straight line only. Not a walking, driving or transit distance or time." };
export const validCoordinates = (c: Coordinates) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180;

/** Great-circle distance on a sphere of mean Earth radius. Null when either point is invalid. */
export function geographicDistance(a: Coordinates, b: Coordinates): GeographicDistance | null {
  if (!validCoordinates(a) || !validCoordinates(b)) return null;
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return { type: "geographic_distance", meters: Math.round(2 * 6_371_008.8 * Math.asin(Math.min(1, Math.sqrt(h)))), note: "Straight line only. Not a walking, driving or transit distance or time." };
}
const letters: Record<string, string> = { ł: "l", ø: "o", đ: "d", ð: "d", ß: "ss", æ: "ae", œ: "oe", ı: "i" };
export const plain = (s: string | undefined) => (s ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[łøđðßæœı]/g, c => letters[c]).replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const names: Record<string, string> = { "united states of america": "united states", england: "united kingdom", scotland: "united kingdom", wales: "united kingdom", "czech republic": "czechia", holland: "netherlands" };
let regions: Intl.DisplayNames | undefined;
/** "PT", "UK" and "Portugal" style labels in one form. A label it does not know is only compared as text. */
export function country(s: string | undefined) {
  const t = plain(s), short = t === "usa" || t === "u s a" || t === "u s" ? "us" : t === "u k" || t === "great britain" ? "gb" : t;
  if (!/^[a-z]{2}$/.test(short)) return names[t] ?? t;
  regions ??= new Intl.DisplayNames("en", { type: "region", fallback: "none" });
  return plain(regions.of(short.toUpperCase())) || t;
}

let lands: Set<string> | undefined;
/** Whether a label is a country written in full. "CA" can be California, so two letters prove nothing. */
export function isCountry(s: string | undefined) {
  if (!lands) { const show = new Intl.DisplayNames("en", { type: "region", fallback: "none" }), az = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]; lands = new Set([...Object.keys(names), ...az.flatMap(a => az.map(b => plain(show.of(a + b)))).filter(Boolean)]); }
  return plain(s).length > 2 && (lands.has(plain(s)) || lands.has(country(s)));
}

/** Local and English names of one town, only inside its own country. A short reviewed list, not a gazetteer: other names need a verified alias on the stop. */
export const localNames: Record<string, string[][]> = {
  portugal: [["lisbon", "lisboa"], ["porto", "oporto"]], germany: [["munich", "munchen", "muenchen"], ["cologne", "koln", "koeln"]], austria: [["vienna", "wien"]],
  italy: [["florence", "firenze"], ["rome", "roma"], ["venice", "venezia"], ["milan", "milano"], ["naples", "napoli"], ["turin", "torino"]],
};
export function sameTown(a: string | undefined, b: string | undefined, land: string | undefined) {
  const x = plain(a), y = plain(b);
  return !!x && (x === y || !!Object.hasOwn(localNames, country(land)) && localNames[country(land)].some(t => t.includes(x) && t.includes(y)));
}
/** Whether a town label means this stop. A label for another country never borrows a local name. */
export function isStop(plan: TripPlan, label: string | undefined, stop: Stop, land?: string) {
  // "Rome, Italy" is Rome when the stop is in Italy.
  const cut = label?.lastIndexOf(",") ?? -1, town = cut > 0 && country(label!.slice(cut + 1)) === country(stop.country) ? label!.slice(0, cut) : label;
  if (plain(town) === plain(stop.name)) return !!plain(town);
  return (!land || country(land) === country(stop.country)) && (sameTown(town, stop.name, stop.country) || !!stop.aliases?.some(a => plain(a.name) === plain(town) && !!plain(town) && verifiedBy(plan, a.evidenceId)));
}

/** One time comes before another in every reading of the clocks. */
const certainly = (a: Point, b: Point) => { const g = gap(a, b); return !!g?.bounded && g.min > 0; };
export function checkGeography(raw: TripPlan): Issue[] {
  const plan = clocked(raw);
  const issues: Issue[] = [], { stops } = plan.trip;
  const say = (...a: Parameters<typeof issue>) => { issues.push(issue(...a)); };
  const live = plan.activities.filter(a => a.status !== "cancelled"), bookings = plan.bookings.filter(b => b.status !== "cancelled");
  const legs = route(plan);
  /** Travel that day to the other city, or an undated side trip there, explains the difference. */
  const travels = (city: string, on: string | undefined, item: { start?: Moment; end?: Moment }, stopId: string) => legs.some(l => [l.from, l.to].some(n => plain(nodeName(plan, n)) === city && (l.depart || l.arrive || isVia(n))) &&
    // The group is not there yet, or has already left.
    !(plain(nodeName(plan, l.to)) === city && item.end && (l.arrive ?? l.depart) && certainly({ at: item.end, node: stopId }, { at: (l.arrive ?? l.depart)!, node: l.arrive ? l.to : l.from })) &&
    !(plain(nodeName(plan, l.from)) === city && item.start && (l.depart ?? l.arrive) && certainly({ at: (l.depart ?? l.arrive)!, node: l.depart ? l.from : l.to }, { at: item.start, node: stopId })) &&
    ([l.depart, l.arrive].every(m => !m) || (!!on && [l.depart, l.arrive].some(m => m && daysBetween(labelOf(m), on) === 0))));
  const cityStop = (p?: Place) => stops.find(s => isStop(plan, p?.city, s, p?.country) && (!p?.country || country(p.country) === country(s.country))) ?? stops.find(s => isStop(plan, p?.city, s, p?.country));

  /** A booking that names a town but no stop is held against where the group is that day. */
  const presumed = (b: (typeof bookings)[number]): string | undefined => {
    const at = b.start ?? b.end, city = b.place?.city;
    if (b.stopId || !city || !at || ["flight", "train", "transfer"].includes(b.type) || (atHome(plan, at) && sameTown(city, plan.trip.origin, b.place!.country))) return b.stopId;
    const known = b.type === "stay" ? stayStop(plan, b) : undefined, day = labelOf(at), here = stops.filter(s => (daysBetween(s.arriveOn, day) ?? -1) >= 0 && (daysBetween(day, s.leaveOn) ?? -1) >= 0);
    return (known ?? here.find(s => isStop(plan, city, s, b.place!.country)) ?? here[0])?.id;
  };
  for (const [id, stopId, place, booked, on] of [...live.map(a => [a.id, a.stopId, a.place, false, a.on ?? (a.start && labelOf(a.start))] as const), ...bookings.map(b => [b.id, presumed(b), b.place, true, (b.start ?? b.end) && labelOf((b.start ?? b.end)!)] as const)]) {
    const stop = stops.find(s => s.id === stopId);
    if (stopId && !stop) { say("ACTIVITY_WRONG_STOP", "confirmed_conflict", [id], "This is assigned to a stop that is not on the trip.", { needsInput: true }); continue; }
    if (!place) continue;
    if (place.coordinates && !validCoordinates(place.coordinates)) say("COORDINATES_INVALID", "confirmed_conflict", [id], "The coordinates are outside the valid range.", { severity: "important" });
    if (!stop) continue;
    if (place.country && country(place.country) !== country(stop.country)) say("PLACE_LABEL_CONFLICT", "potential_conflict", [id], `${place.name} is labelled ${place.country}, but this stop is in ${stop.country}.`, { needsInput: true, facts: { label: place.country, stop: stop.country } });
    const named = isStop(plan, place.city, stop, place.country), other = named ? undefined : cityStop(place);
    // Towns in different states can share a name.
    if (named && place.region && stop.region && plain(place.region) !== plain(stop.region)) say("PLACE_LABEL_CONFLICT", "potential_conflict", [id], `${place.name} is labelled ${place.region}, but this stop is in ${stop.region}.`, { needsInput: true, facts: { label: place.region, stop: stop.region } });
    // "Portland, Maine" may not be this Portland while the stop does not say its state.
    if (named && place.region && !stop.region && country(stop.country) === "united states" && plain(place.region) !== plain(stop.name)) say("TOWN_UNRESOLVED", "missing_information", [id], `${place.name} is in ${place.region}. We don't know which state ${stop.name} is in.`, { severity: "advisory", needsInput: false, facts: { place: place.region, planned: stop.name } });
    const item = [...live, ...bookings].find(x => x.id === id && x.place === place)!, s = "durationMinutes" in item ? item.durationMinutes : undefined;
    const span = timed(plan, { start: item.start, end: item.end, durationMinutes: s, stopId: stopId! }), times = { ...(span ? { start: zoned(plan, span.start, stopId!), end: zoned(plan, span.end, stopId!) } : {}) };
    if (travels(plain(other?.name ?? place.city), on, times, stopId!) && !named) continue;
    // A day trip that was never entered is possible, so this is not proof of an error.
    if (other) say(booked ? "BOOKING_LOCATION_MISMATCH" : "ACTIVITY_WRONG_STOP", "potential_conflict", [id], item.stopId ? `${place.name} is in ${other.name}, but it is planned for ${stop.name}.` : `${place.name} is in ${other.name}, but you are in ${stop.name} that day.`, { needsInput: true, facts: { place: other.name, planned: stop.name } });
    // The same city name can be written many ways, so an unknown city is only a question.
    else if (place.city && booked && !named && !` ${plain(place.name)} `.includes(` ${plain(stop.name)} `)) say("BOOKING_LOCATION_MISMATCH", "potential_conflict", [id], item.stopId ? `Your booking is in ${place.city}, and it is planned for ${stop.name}.` : `Your booking is in ${place.city}, but you are in ${stop.name} that day.`, { needsInput: true, facts: { place: place.city, planned: stop.name } });
    else if (place.city && !named && (booked || !legs.some(l => [l.from, l.to].some(n => plain(nodeName(plan, n)) === plain(place.city))))) say("TOWN_UNRESOLVED", "missing_information", [id], `We can't tell whether ${place.city} is the same place as ${stop.name}.`, { severity: "advisory", needsInput: false, facts: { place: place.city, planned: stop.name } });
  }
  for (const a of live) {
    const b = bookings.find(x => x.id === a.bookingId);
    if (b?.stopId && b.stopId !== a.stopId) say("BOOKING_LOCATION_MISMATCH", "confirmed_conflict", [a.id, b.id], `${a.title} and its booking are at different stops.`, { needsInput: true });
    const stop = stops.find(s => s.id === a.stopId), on = a.on ?? (a.start && labelOf(a.start));
    if (!stop || !on) continue;
    const early = daysBetween(stop.arriveOn, on), late = daysBetween(on, stop.leaveOn);
    if ((early !== null && early < 0) || (late !== null && late < 0)) say("ACTIVITY_WRONG_STOP", "confirmed_conflict", [a.id], `${a.title} is planned for ${stop.name} on a day the group is not there.`, { facts: { on, stop: stop.name } });
    else if (overruns(timed(plan, a)?.end, stop.leaveOn)) say("ACTIVITY_WRONG_STOP", "confirmed_conflict", [a.id], `${a.title} is still running in ${stop.name} after the group leaves.`, { facts: { on, stop: stop.name } });
  }
  for (const b of bookings) {
    const stop = stops.find(s => s.id === b.stopId), on = b.start && labelOf(b.start);
    // Transport bookings are checked as legs, and stays by their nights.
    if (!stop || !on || ["flight", "train", "transfer", "stay"].includes(b.type)) continue;
    const early = daysBetween(stop.arriveOn, on), late = daysBetween(on, stop.leaveOn);
    if ((early !== null && early < 0) || (late !== null && late < 0)) say("BOOKING_LOCATION_MISMATCH", "confirmed_conflict", [b.id], `${b.label ?? "Your reservation"} is in ${stop.name} on a day the group is not there.`, { needsInput: true, facts: { on, stop: stop.name } });
    else if (overruns(b.end, stop.leaveOn) && !passive(plan, b)) say("BOOKING_LOCATION_MISMATCH", longVisit(b) ? "potential_conflict" : "confirmed_conflict", [b.id], `${b.label ?? "Your reservation"} is still running in ${stop.name} after the group leaves.`, { needsInput: true, facts: { on, stop: stop.name } });
  }

  const town = (a: (typeof live)[number]) => { const own = stops.find(s => s.id === a.stopId), at = !a.place?.city || (own && isStop(plan, a.place.city, own, a.place.country)) ? own : cityStop(a.place); return plain(at?.name ?? a.place?.city); };
  /* Different cities on one day need a journey between them. A day trip is possible, so this is not proof of an error. */
  const dated = live.map(a => ({ a, on: a.on ?? (a.start && labelOf(a.start)), city: town(a) })).filter(x => x.on && x.city);
  const days = new Map<string, typeof dated>();
  for (const x of dated) days.set(x.on!, [...(days.get(x.on!) ?? []), x]);
  for (const [on, list] of days) {
    const cities = new Map<string, (typeof dated)[number]>();
    for (const x of list) if (!cities.has(x.city)) cities.set(x.city, x);
    if (cities.size < 2 || legs.some(l => [l.depart, l.arrive].some(m => m && daysBetween(labelOf(m), on) === 0) ||
      (!l.depart && !l.arrive && !isVia(l.from) && !isVia(l.to) && [l.from, l.to].every(n => cities.has(plain(nodeName(plan, n))))))) continue;
    const [x, y] = [...cities.values()], p = x.a.place?.coordinates, q = y.a.place?.coordinates, far = p && q && geographicDistance(p, q);
    say("SAME_DAY_CITIES", "potential_conflict", [...cities.values()].map(c => c.a.id), `${x.a.title} and ${y.a.title} are in different cities on the same day, with no travel planned.`,
      { needsInput: true, facts: { on, ...(far ? { straightLineMeters: far.meters } : {}) } });
  }
  return tidy(issues);
}
