// Days on which nobody can say where a traveler is, because no journey to the next town has a time. Nothing about those days is certain.
import { HOME } from "@/travel-intelligence";
import type { Pref } from "./read";
import type { Ask } from "./report";
import { DAY, dayOf, sameClock } from "./clock";
import { isVia, townOf, zoneOf, type Ride } from "./timeline";
import type { Context } from "./windows";

/** `from` and `to` are the days on which the group should change town. `clocks`: another local time is involved. It can move a date by up to two days. */
export type Gap = { from: number; to: number; clocks: boolean; ask: Ask; ride?: Ride };
const on = (r: Ride, m: string) => r.who.yes.includes(m) || r.who.maybe.includes(m), lost = (r: Ride) => Number(!r.dep) + Number(!r.arr);

const kept = new WeakMap<Context, Map<string, Gap[]>>();
export function gapsOf(c: Context, m: string): Gap[] {
  const known = kept.get(c) ?? new Map<string, Gap[]>(), old = known.get(m), gaps = old ?? find(c, m);
  if (!old) kept.set(c, known.set(m, gaps));
  return gaps;
}
function find(c: Context, m: string): Gap[] {
  const mine = c.rides.filter(r => on(r, m)), stops = c.plan.trip.stops, out: Gap[] = [];
  /** The fewest times missing on any way from one town to the next. One missing time is handled where the journey itself is read. */
  const missing = (at: string, goal: string, seen: Ride[]): number => Math.min(Infinity, ...mine.filter(r => r.from === at && !seen.includes(r) && lost(r) < 2).map(r => lost(r) + (r.to === goal ? 0 : isVia(r.to) && seen.length < 6 ? missing(r.to, goal, [...seen, r]) : Infinity)));
  const look = (a: string, b: string, from?: string, to?: string) => {
    const x = from === undefined ? null : dayOf(from), y = to === undefined ? null : dayOf(to), ride = mine.find(r => (r.from === a || r.to === b) && lost(r) > 0);
    // A trip without its journey from or to home is ordinary. One that names it without times is not.
    if ((!x && !y) || missing(a, b, []) <= 1 || ((a === HOME || b === HOME) && !ride)) return;
    const days = [x, y].flatMap(d => d ? [d.day] : []), p = zoneOf(c.plan, a), q = zoneOf(c.plan, b), town = townOf(c.plan, b) || "the next town";
    out.push({ from: Math.min(...days), to: Math.max(...days), clocks: !p || !q || !sameClock(p, q, c.dated ? days[0] : null) || mine.some(r => (r.from === a && isVia(r.to)) || (r.to === b && isVia(r.from))), ...(ride ? { ride } : {}),
      ask: { id: `JOURNEY:${a}+${b}`, prompt: `When do you leave for ${town}, and when do you arrive, in local time?`, reason: "Without those times, nobody can say where you are on that day." } });
  };
  stops.forEach((s, i) => { if (i) look(stops[i - 1].id, s.id, stops[i - 1].leaveOn, s.arriveOn); });
  if (stops.length) { look(HOME, stops[0].id, undefined, stops[0].arriveOn); look(stops.at(-1)!.id, HOME, stops.at(-1)!.leaveOn); }
  return out;
}
const timed = ["rest_window", "meal_window", "earliest_start", "latest_finish", "breaks", "max_continuous"];
/** "Kept" becomes "kept if" around a change of town that has no times, and for a request on one clock when a journey has only one. */
export function loosen(c: Context, p: Pref) {
  if (!timed.includes(p.kind)) return;
  const days = new Set<number>(), add = (from: number, to: number) => { for (let d = from; d <= to; d++) days.add(d); };
  for (const m of p.who) for (const g of gapsOf(c, m)) { const reach = g.clocks ? 2 : 0; add(g.from - reach, g.to + reach); }
  if (p.zone) for (const r of c.rides) if (lost(r) === 1 && p.who.some(m => on(r, m))) { const d = Math.floor((r.dep ?? r.arr)!.wall.at / DAY); add(d - 2, d + 2); }
  for (const d of days) if (d >= c.first && d <= c.last && p.on(d) && c.states.kept(p.id, d)) c.states.set(p.id, d, "met_if");
}
