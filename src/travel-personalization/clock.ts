// Local wall time at a place. Every instant comes from the engine's public resolver, and nothing reads the computer's own time zone.
import { daysBetween, gap, resolve, shiftLabel, type DateLabel, type Moment } from "@/travel-intelligence";

export const DAY = 1440;
/** Minutes on one local calendar: day number times 1440, plus the minute. Dated and relative days never share a line. */
export type Wall = { dated: boolean; day: number; minute: number; at: number };
const EPOCH = "2000-01-01", months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function dayOf(label: unknown): { dated: boolean; day: number } | null {
  if (typeof label !== "string") return null;
  const dated = daysBetween(EPOCH, label);
  if (dated !== null) return { dated: true, day: dated };
  const open = daysBetween("day-1", label);
  return open === null ? null : { dated: false, day: open + 1 };
}
export const labelOf = (day: number, dated: boolean): DateLabel => dated ? shiftLabel(EPOCH, day) : "day-" + day;
export function wall(m: Moment): Wall | null {
  const [label, time, ...rest] = typeof m?.local === "string" ? m.local.split("T") : [], clock = /^(\d\d):(\d\d)$/.exec(time ?? ""), on = dayOf(label);
  if (!on || !clock || rest.length) return null;
  const minute = Number(clock[1]) * 60 + Number(clock[2]);
  return Number(clock[2]) > 59 || minute > DAY ? null : { ...on, minute, at: on.day * DAY + minute };
}
export const localOf = (at: number, dated: boolean) => { const day = Math.floor(at / DAY), m = at - day * DAY; return `${labelOf(day, dated)}T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

const formats = new Map<string, Intl.DateTimeFormat>();
/** The same instant, written on another clock. Null when either clock is unknown. */
export function moved(m: Moment, zone: string): Moment | null {
  const r = resolve(m);
  if (!r.ok) return null;
  try {
    let f = formats.get(zone);
    if (!f) { f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }); if (formats.size > 200) formats.clear(); formats.set(zone, f); }
    const p = Object.fromEntries(f.formatToParts(r.ms).map(x => [x.type, x.value])), local = `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`, shift = (Date.parse(local + ":00Z") - r.ms) / 60_000, size = Math.abs(shift);
    // The offset keeps an hour that happens twice exact.
    return { local, zone, ...(Number.isInteger(shift) && size <= 840 ? { offset: `${shift < 0 ? "-" : "+"}${String(Math.floor(size / 60)).padStart(2, "0")}:${String(size % 60).padStart(2, "0")}` } : {}) };
  } catch { return null; }
}
/** The zone exists. "Asia/Tokio" does not. */
export const realZone = (zone: string) => moved({ local: "2020-01-01T12:00", offset: "+00:00" }, zone) !== null;
/** Two names for one clock, such as "Japan" and "Asia/Tokyo". Without a date, both halves of a year have to agree. */
export function sameClock(a: string, b: string, day: number | null): boolean {
  if (a === b) return true;
  const labels = day === null ? ["2020-01-01", "2020-07-01"] : [labelOf(day - 1, true), labelOf(day + 1, true)];
  return labels.every(l => { const at = { local: l + "T12:00", offset: "+00:00" }, x = moved(at, a), y = moved(at, b); return !!x && !!y && x.local === y.local; });
}
/** Real minutes between two times at one place. */
export const minutesBetween = (a: Moment, b: Moment, node = "here", other = node) => gap({ at: a, node }, { at: b, node: other });

export function clockText(minute: number): string {
  const n = ((minute % DAY) + DAY) % DAY, h = Math.floor(n / 60), m = n % 60;
  return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`;
}
export function dayText(label: DateLabel): string {
  const [, month, day] = /^\d{4}-(\d\d)-(\d\d)$/.exec(label) ?? [];
  return month ? `${Number(day)} ${months[Number(month) - 1]}` : label.replace("-", " ");
}
export function lasting(minutes: number): string {
  const n = Math.round(minutes), h = Math.floor(n / 60), m = n % 60, part = (k: number, w: string) => k ? [`${k} ${w}${k === 1 ? "" : "s"}`] : [];
  return [...part(h, "hour"), ...part(m, "minute")].join(" ") || "0 minutes";
}
export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
