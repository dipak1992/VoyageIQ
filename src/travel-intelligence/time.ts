// Local labels and zoned instants. The caller supplies every time: nothing here reads a clock.
import { ordinal, shiftDate } from "@/lib/decision/calendar";
import type { DateLabel, Moment } from "./contracts";

const DAY = 1440;
/** Widest possible difference between two local clocks: UTC+14 against UTC-12. */
export const ZONE_SPREAD = 26 * 60;

export type Parsed = { on: DateLabel; dated: boolean; day: number; minute: number };
// Dates repeat many times within one trip. Only valid calendar labels are kept.
const labels = new Map<DateLabel, { dated: boolean; day: number }>();
export function parseLabel(on: DateLabel): { dated: boolean; day: number } | null {
  const known = labels.get(on), found = known ?? readLabel(on);
  if (found && !known) { if (labels.size > 5_000) labels.clear(); labels.set(on, Object.freeze(found)); }
  return found;
}
function readLabel(on: DateLabel): { dated: boolean; day: number } | null {
  const open = /^day-([1-9]\d{0,2})$/.exec(on);
  if (open) return { dated: false, day: Number(open[1]) };
  try { return { dated: true, day: ordinal(on) }; } catch { return null; }
}
export function parse(m: Moment): Parsed | null {
  const [on, time, ...rest] = m.local.split("T");
  const label = parseLabel(on);
  const clock = /^(\d\d):(\d\d)$/.exec(time ?? "");
  if (!label || !clock || rest.length) return null;
  const minute = Number(clock[1]) * 60 + Number(clock[2]);
  return Number(clock[2]) > 59 || minute > DAY ? null : { on, ...label, minute };
}
export const labelOf = (m: Moment): DateLabel => m.local.split("T")[0];
export const clockText = (minute: number) => {
  const h = Math.floor(minute / 60) % 24;
  return `${h % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
export const hhmm = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
export function shiftLabel(on: DateLabel, days: number): DateLabel {
  const label = parseLabel(on);
  if (!label) throw Error("Invalid date label");
  if (label.dated) return shiftDate(on, days);
  if (label.day + days < 1) throw Error("Before the first day");
  return "day-" + (label.day + days);
}
/** Whole days from a to b, or null when one is dated and the other is not. */
export function daysBetween(a: DateLabel, b: DateLabel): number | null {
  const x = parseLabel(a), y = parseLabel(b);
  return x && y && x.dated === y.dated ? y.day - x.day : null;
}

const formats = new Map<string, Intl.DateTimeFormat>();
/** Local wall time at an instant, as if it were UTC. Throws for an unknown zone. */
function wall(ms: number, zone: string) {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    if (formats.size > 600) formats.clear();
    formats.set(zone, format);
  }
  const p: Record<string, number> = {};
  for (const { type, value } of format.formatToParts(ms)) p[type] = Number(value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
const HOUR = 3_600_000, DAY_MS = 24 * HOUR;
// Zone offsets at fixed UTC moments. Calendar facts only: no trip or customer value is kept.
const offsets = new Map<string, number>();
function offsetOn(ms: number, zone: string) {
  const key = zone + "|" + ms;
  let offset = offsets.get(key);
  if (offset === undefined) {
    if (offsets.size > 20_000) offsets.clear();
    offsets.set(key, offset = wall(ms, zone) - ms);
  }
  return offset;
}
/** Local time minus UTC. Looks closer only on days when the clocks change, which they do on a quarter hour. */
function offsetAt(ms: number, zone: string) {
  const day = Math.floor(ms / DAY_MS) * DAY_MS, before = offsetOn(day, zone), quarter = HOUR / 4;
  return before === offsetOn(day + DAY_MS, zone) ? before : offsetOn(Math.floor(ms / quarter) * quarter, zone);
}
function offsetMs(text: string) {
  if (text === "Z") return 0;
  const m = /^([+-])(\d\d):(\d\d)$/.exec(text);
  if (!m || Number(m[2]) > 14 || Number(m[3]) > 59) return null;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000;
}

export type Resolved = { ok: true; ms: number } | { ok: false; reason: "no_zone" | "undated" | "invalid" | "nonexistent" | "ambiguous" | "offset_mismatch" };
/** Every instant a local time can mean. Two when the clocks go back over it. */
function instants(m: Moment): number[] {
  const r = resolve(m);
  if (r.ok) return [r.ms];
  if (r.reason !== "ambiguous") return [];
  const p = parse(m)!, local = Date.parse(p.on + "T00:00:00Z") + p.minute * 60_000;
  return [...new Set([-24, 0, 24].map(h => local - offsetAt(local + h * HOUR, m.zone!)))].filter(ms => ms + offsetAt(ms, m.zone!) === local);
}
export function resolve(m: Moment): Resolved {
  const p = parse(m);
  if (!p) return { ok: false, reason: "invalid" };
  if (!p.dated) return { ok: false, reason: "undated" };
  const local = Date.parse(p.on + "T00:00:00Z") + p.minute * 60_000;
  const given = m.offset === undefined ? undefined : offsetMs(m.offset);
  if (given === null) return { ok: false, reason: "invalid" };
  if (!m.zone) return given === undefined ? { ok: false, reason: "no_zone" } : { ok: true, ms: local - given };
  try {
    // A clock change can give one local time two instants, or none.
    const offsets = new Set([-24, 0, 24].map(h => offsetAt(local + h * HOUR, m.zone!)));
    const matches = [...offsets].map(o => local - o).filter(ms => ms + offsetAt(ms, m.zone!) === local);
    if (!matches.length) return { ok: false, reason: "nonexistent" };
    if (given !== undefined) {
      const exact = matches.find(ms => local - ms === given);
      return exact === undefined ? { ok: false, reason: "offset_mismatch" } : { ok: true, ms: exact };
    }
    return matches.length > 1 ? { ok: false, reason: "ambiguous" } : { ok: true, ms: matches[0] };
  } catch { return { ok: false, reason: "invalid" }; }
}

/** The same instant after some minutes, written in another zone. Null when the start is not one known instant. */
export function shiftTo(m: Moment, minutes: number, zone: string): Moment | null {
  const at = resolve(m);
  if (!at.ok) return null;
  try { const ms = at.ms + minutes * 60_000, shift = offsetAt(ms, zone) / 60_000, size = Math.abs(shift);
    return { local: new Date(ms + shift * 60_000).toISOString().slice(0, 16), zone, ...(Number.isInteger(shift) ? { offset: (shift < 0 ? "-" : "+") + hhmm(size) } : {}) }; } catch { return null; }
}
/** Adds real minutes. With no zone it adds wall minutes, the only thing known. */
export function addMinutes(m: Moment, minutes: number): Moment | null {
  const p = parse(m);
  if (!p) return null;
  const at = resolve(m);
  if (at.ok && m.zone) {
    const ms = at.ms + minutes * 60_000, shift = offsetAt(ms, m.zone) / 60_000, local = ms + shift * 60_000, size = Math.abs(shift);
    // Keep the offset so a repeated hour stays unambiguous.
    return { local: new Date(local).toISOString().slice(0, 16), zone: m.zone,
      ...(Number.isInteger(shift) ? { offset: (shift < 0 ? "-" : "+") + hhmm(size) } : {}) };
  }
  const total = p.minute + minutes, days = Math.floor(total / DAY);
  try { return { ...m, local: `${shiftLabel(p.on, days)}T${hhmm(total - days * DAY)}` }; } catch { return null; }
}

/** Minutes ahead of UTC in each month. The year only shows which zones change their clocks. */
function yearly(m: Moment): number[] | null {
  const fixed = m.offset === undefined ? null : offsetMs(m.offset);
  if (fixed !== null) return Array(12).fill(fixed / 60_000);
  try { return m.zone ? Array.from({ length: 12 }, (_, i) => offsetOn(Date.UTC(2027, i, 15), m.zone!) / 60_000) : null; } catch { return null; }
}
/** Minutes on one shared line, for sorting only. */
export function position(m: Moment): number { const p = parse(m)!; return p.day * DAY + p.minute - (p.dated ? 0 : yearly(m)?.[0] ?? 0); }
/** A time at a node: home, a stop, or a connection point. `zones` lists every zone it could be in when the place is not known. */
export type Point = { at: Moment; node: string; zones?: string[] };
/** `bounded` means the range comes from real readings of the clock. Otherwise a zone is unknown and the range is only the widest possible. */
export type Gap = { min: number; max: number; exact: boolean; bounded: boolean };
export const readings = ({ at, zones }: Point): number[] => zones && !at.zone && !at.offset ? [...new Set(zones.flatMap(zone => instants({ ...at, zone })))] : instants(at);
/** Every way a start and an end can be read together. A repeated hour gives several. Null when either has no known zone. */
export function periods(start: Point, end: Point): [number, number][] | null {
  // One place has one zone, so both ends are read in the same one.
  const same = start.node === end.node && start.zones && end.zones ? start.zones.filter(z => end.zones!.includes(z)) : null;
  const all = (s: Point, e: Point) => readings(s).flatMap(x => readings(e).map((y): [number, number] => [x, y]));
  const list = (same ? same.flatMap(z => all({ ...start, zones: [z] }, { ...end, zones: [z] })) : all(start, end)).filter(([s, e]) => e > s);
  return list.length ? list : null;
}
/** Clocks change in the small hours of a Sunday in spring or autumn almost everywhere that changes them. */
const mayShift = (p: { on: string; minute: number }) => p.minute < 240 && new Date(p.on + "T00:00:00Z").getUTCDay() === 0 && [3, 4, 9, 10, 11].includes(Number(p.on.slice(5, 7)));
/** Minutes from a to b. Unknown zones at different places give a range, never a guess. */
export function gap(a: Point, b: Point): Gap | null {
  const x = readings(a), y = readings(b);
  if (x.length && y.length) {
    const all = x.flatMap(i => y.map(j => Math.round((j - i) / 60_000))), min = Math.min(...all), max = Math.max(...all);
    return { min, max, exact: min === max, bounded: true };
  }
  const p = parse(a.at), q = parse(b.at);
  if (!p || !q || p.dated !== q.dated) return null;
  const n = (q.day - p.day) * DAY + q.minute - p.minute, told = (m: Moment) => !!m.zone || !!m.offset;
  // Open dates still have offsets. When two zones move apart during the year, every month's difference is possible.
  if (!p.dated && told(a.at) && told(b.at) && !(a.at.zone && a.at.zone === b.at.zone && !a.at.offset && !b.at.offset)) {
    const x = yearly(a.at), y = yearly(b.at);
    if (x && y) { const all = x.map((o, i) => n + o - y[i]), min = Math.min(...all), max = Math.max(...all); return { min, max, exact: min === max, bounded: true }; }
  }
  // A clock with a known zone cannot be set against one without, even at the same place.
  const same = (!!a.at.zone && a.at.zone === b.at.zone) || (a.node === b.node && told(a.at) === told(b.at));
  // With no zone, a night when clocks may change can make the real gap an hour longer or shorter.
  if (same && p.dated && !told(a.at) && !told(b.at) && Math.abs(n) <= 240 && (mayShift(p) || mayShift(q))) return { min: n - 60, max: n + 60, exact: false, bounded: true };
  return same ? { min: n, max: n, exact: true, bounded: true } : { min: n - ZONE_SPREAD, max: n + ZONE_SPREAD, exact: false, bounded: false };
}
