// Turns local times into every instant they can mean. It uses the engine's public resolver and never the computer's own time zone.
import { resolve, type Moment } from "@/travel-intelligence";

export const MINUTE = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
/** One possible instant, or a range when the zone is unknown. `frame` marks times that share one unknown or undated clock. */
export type Reading = { lo: number; hi: number; axis: "date" | "day"; frame?: string; wall: number; steady?: boolean };
export type Problem = "invalid" | "skipped" | "repeated" | "no_zone";
export type Read = { all: Reading[]; problem?: Problem };
export const BEGIN: Reading = { lo: -Infinity, hi: -Infinity, axis: "date", wall: 0 }, END: Reading = { lo: Infinity, hi: Infinity, axis: "date", wall: 0 };

const shape = /^(?:(\d{4})-(\d\d)-(\d\d)|day-([1-9]\d{0,2}))T(\d\d):(\d\d)$/;
export function wallOf(local: unknown): { dated: boolean; wall: number } | null {
  const m = typeof local === "string" ? shape.exec(local) : null;
  if (!m) return null;
  const minute = Number(m[5]) * 60 + Number(m[6]);
  if (Number(m[6]) > 59 || minute > 1440) return null;
  if (m[4]) return { dated: false, wall: Number(m[4]) * DAY + minute * MINUTE };
  const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])), on = new Date(at);
  return Number(m[1]) >= 1900 && on.getUTCMonth() === Number(m[2]) - 1 && on.getUTCDate() === Number(m[3]) ? { dated: true, wall: at + minute * MINUTE } : null;
}
const localOf = (wall: number) => new Date(wall).toISOString().slice(0, 16);
const offsetText = (ms: number) => { const n = Math.abs(ms) / MINUTE; return `${ms < 0 ? "-" : "+"}${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`; };
export const validZone = (zone: unknown): zone is string => typeof zone === "string" && zone.length < 65 && resolve({ local: "2027-01-15T12:00", zone }).ok;

/** The least and most a zone is ahead of UTC during one year. */
function reach(zone: string, year: number): [number, number] | null {
  const all: number[] = [];
  for (let month = 0; month < 12; month++) {
    const wall = Date.UTC(year, month, 15, 12), r = resolve({ local: localOf(wall), zone });
    if (!r.ok) return null;
    all.push(wall - r.ms);
  }
  return [Math.min(...all), Math.max(...all)];
}
const fixed = (offset: string) => { const r = resolve({ local: "2027-01-15T12:00", offset }); return r.ok ? Date.UTC(2027, 0, 15, 12) - r.ms : null; };

/** `zone` is what the place's own evidence says. A zone or offset on the time itself wins. */
export function read(m: Moment, node: string, zone: string | undefined, year: number): Read {
  const at = m && typeof m === "object" ? wallOf(m.local) : null;
  if (!at || (m.zone !== undefined && !validZone(m.zone)) || (m.offset !== undefined && fixed(m.offset) === null)) return { all: [], problem: "invalid" };
  const use: Moment = m.zone || m.offset ? m : zone ? { local: m.local, zone } : { local: m.local }, { wall } = at;
  if (!at.dated) {
    const range = use.offset ? [fixed(use.offset)!, fixed(use.offset)!] : use.zone ? reach(use.zone, year) : null;
    if (!range) return { all: [{ lo: wall - 14 * HOUR, hi: wall + 12 * HOUR, axis: "day", frame: "place:" + node, wall }], problem: "no_zone" };
    return { all: [{ lo: wall - range[1], hi: wall - range[0], axis: "day", frame: use.offset ? "offset:" + use.offset : "zone:" + use.zone, wall, steady: range[0] === range[1] }] };
  }
  const point = (ms: number): Reading => ({ lo: ms, hi: ms, axis: "date", wall }), r = resolve(use);
  if (r.ok) return { all: [point(r.ms)] };
  if (r.reason === "no_zone") return { all: [{ lo: wall - 14 * HOUR, hi: wall + 12 * HOUR, axis: "date", frame: "place:" + node, wall }], problem: "no_zone" };
  if (r.reason === "ambiguous") {
    // The offsets on the day before and the day after are the two the hour can have.
    const found = new Set<number>();
    for (const step of [-DAY, DAY]) {
      const near = resolve({ local: localOf(wall + step), zone: use.zone });
      if (!near.ok) continue;
      const exact = resolve({ local: use.local, zone: use.zone, offset: offsetText(wall + step - near.ms) });
      if (exact.ok) found.add(exact.ms);
    }
    return { all: [...found].sort((a, b) => a - b).map(point), problem: "repeated" };
  }
  return { all: [], problem: r.reason === "nonexistent" ? "skipped" : "invalid" };
}
export const later = (r: Reading, ms: number): Reading => ({ ...r, lo: r.lo + ms, hi: r.hi + ms, wall: r.wall + ms });

/** Clocks change in the small hours, or between two days. */
const quiet = (a: Reading, b: Reading) => {
  // Midnight is the exclusive upper edge of the same relative evening.
  if (a.axis === "day" && a.frame?.startsWith("zone:") && a.wall % DAY >= 18 * HOUR && b.wall % DAY === 0 && b.wall - a.wall <= 6 * HOUR && b.wall > a.wall) return true;
  const x = a.wall % DAY, y = b.wall % DAY; return Math.floor(a.wall / DAY) === Math.floor(b.wall / DAY) && Math.min(x, y) >= 4 * HOUR && Math.max(x, y) <= 23 * HOUR; };
/** Least and most time from a to b. Null when one has a calendar date and the other only a day number. */
export function between(a: Reading, b: Reading): [number, number] | null {
  // Before everything, after everything, or no limit at all: these belong to neither kind of date.
  const open = (r: Reading) => !Number.isFinite(r.lo) && !Number.isFinite(r.hi);
  if (a.axis !== b.axis && !open(a) && !open(b)) return null;
  if (a.frame && a.frame === b.frame) {
    const n = b.wall - a.wall, slack = a.steady || quiet(a, b) ? 0 : HOUR;
    return [n - slack, n + slack];
  }
  const min = b.lo - a.hi, max = b.hi - a.lo;
  return [Number.isNaN(min) ? -Infinity : min, Number.isNaN(max) ? Infinity : max];
}
/** The same over every reading of both. */
export function spread(a: Reading[], b: Reading[]): [number, number] | null {
  let min = Infinity, max = -Infinity;
  for (const x of a) for (const y of b) { const g = between(x, y); if (!g) return null; min = Math.min(min, g[0]); max = Math.max(max, g[1]); }
  return a.length && b.length ? [min, max] : null;
}
/** Start and end readings that can be true together. An end never comes before its start. */
export const pairs = (a: Reading[], b: Reading[]): [Reading, Reading][] => a.flatMap(x => b.map((y): [Reading, Reading] => [x, y])).filter(([x, y]) => { const g = between(x, y); return !g || g[1] > 0; });

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The time as the traveler sees it there. */
export function said(m: Moment): string {
  const at = wallOf(m.local);
  if (!at) return "an unreadable time";
  const minute = (at.wall % DAY) / MINUTE, h = Math.floor(minute / 60), clock = `${h % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  if (!at.dated) return `${clock} on day ${Math.floor(at.wall / DAY)}`;
  const on = new Date(at.wall);
  return `${clock} on ${on.getUTCDate()} ${months[on.getUTCMonth()]}`;
}
export function lasting(minutes: number): string {
  const n = Math.round(Math.abs(minutes)), d = Math.floor(n / 1440), h = Math.floor((n % 1440) / 60), m = n % 60, part = (k: number, w: string) => k ? [`${k} ${w}${k === 1 ? "" : "s"}`] : [];
  return [...part(d, "day"), ...part(h, "hour"), ...part(m, "minute")].join(" ") || "0 minutes";
}
