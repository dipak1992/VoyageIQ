// Where one traveler is, and when, from the legs that traveler is on. Every order and every reading the evidence allows is kept.
import { HOME, type Leg } from "@/travel-intelligence";
import { BEGIN, between, END, MINUTE, spread, type Reading } from "./clock";
import { limits } from "./contracts";

export const UNKNOWN = "?";
/** Supplied minutes around a leg. `soft` adds the ones that are only an estimate. */
export type Need = { hard: number; soft: number; known: boolean };
export type Seg = { id: string; from: string; to: string; mode: Leg["mode"]; dep: Reading[]; arr: Reading[]; after: Need; lead: Need;
  /** The times are not one unbroken ride for certain: a booking with no leg, or a kind of transport we do not support. */
  opaque: boolean; journey?: string; sequence?: number };
export type Stretch = { node: string; kind: "start" | "between" | "gap" | "ride" | "end"; from: Reading[]; to: Reading[]; after: Need; lead: Need;
  /** The legs at each end. */
  a?: string; b?: string;
  /** Legs whose missing time makes an end of this stretch uncertain. */
  lacks: string[] };
export const nothing: Need = { hard: 0, soft: 0, known: true };

const always = (g: [number, number] | null, least: number) => !!g && g[0] >= least;
/** a comes before b in every reading. */
export const precedes = (a: Seg, b: Seg): boolean => a.journey !== undefined && a.journey === b.journey && a.sequence !== b.sequence ? a.sequence! < b.sequence! : earlier(a, b);
/** The same, from the times alone. */
export function earlier(a: Seg, b: Seg): boolean {
  return always(spread(a.arr, b.dep), 0) || always(spread(a.dep, b.dep), 1) || always(spread(a.arr, b.arr), 1);
}
/** One end of b falls while a is under way, whatever b's other end is. */
const cuts = (a: Seg, b: Seg) => (always(spread(a.dep, b.dep), 0) && always(spread(b.dep, a.arr), 1)) || (always(spread(a.dep, b.arr), 1) && always(spread(b.arr, a.arr), 0));
/** Both are under way at one moment, in every reading. */
export const collide = (a: Seg, b: Seg) => (always(spread(a.dep, b.arr), 1) && always(spread(b.dep, a.arr), 1)) || cuts(a, b) || cuts(b, a);
export const joins = (a: Seg, b: Seg) => a.to === UNKNOWN || b.from === UNKNOWN || a.to === b.from;

export type Orders = { list: Seg[][]; /** An order had to be chosen across a gap with times missing, so it proves nothing for certain. */ loose: boolean };
/** Every order the evidence allows. An empty list means it allows too many, or none. List position is never used. */
export function orders(segs: Seg[]): Orders {
  if (segs.length < 2) return { list: [segs], loose: false };
  const key = (s: Seg) => (s.dep[0] ?? s.arr[0])?.lo ?? Infinity, sorted = [...segs].sort((a, b) => key(a) - key(b) || (a.id < b.id ? -1 : 1));
  if (sorted.every((s, i) => i === 0 || (precedes(sorted[i - 1], s) && (s.dep.length > 0 || s.arr.length > 0)))) return { list: [sorted], loose: false };
  const n = sorted.length, first = sorted.map((_, j) => sorted.flatMap((o, i) => i !== j && precedes(o, sorted[j]) && !precedes(sorted[j], o) ? [i] : [])), fromHome = sorted.some(s => s.from === HOME);
  for (let gaps = 0; gaps <= 2; gaps++) {
    const list: Seg[][] = [], used: boolean[] = Array(n).fill(false);
    let steps = 4000;
    const walk = (path: Seg[], left: number) => {
      if (steps-- < 0 || list.length > limits.orders) return;
      if (path.length === n) { list.push([...path]); return; }
      for (let i = 0; i < n; i++) {
        if (used[i] || first[i].some(k => !used[k])) continue;
        const cost = path.length ? Number(!joins(path[path.length - 1], sorted[i])) : Number(fromHome && sorted[i].from !== HOME && sorted[i].from !== UNKNOWN);
        if (cost > left) continue;
        used[i] = true; path.push(sorted[i]); walk(path, left - cost); path.pop(); used[i] = false;
      }
    };
    walk([], gaps);
    if (steps < 0 || list.length > limits.orders) return { list: [], loose: true };
    if (list.length) return { list, loose: gaps > 0 };
  }
  return { list: [], loose: true };
}

/** The stretches of time between legs, with the place each is spent in. */
export function stretches(path: Seg[]): Stretch[] {
  const out: Stretch[] = [];
  /** A missing time still lies between the known times around it. */
  const bound = (i: number, end: "dep" | "arr"): { at: Reading[]; lacks: string[] } => {
    const own = path[i][end];
    if (own.length) return { at: own, lacks: [] };
    const before = [...path.slice(0, i).flatMap(s => [...s.dep, ...s.arr]), ...(end === "arr" ? path[i].dep : [])], after = [...(end === "dep" ? path[i].arr : []), ...path.slice(i + 1).flatMap(s => [...s.dep, ...s.arr])];
    const axis = (before[0] ?? after[0])?.axis ?? "date";
    return { at: [{ lo: before.length ? Math.max(...before.map(r => r.lo)) : -Infinity, hi: after.length ? Math.min(...after.map(r => r.hi)) : Infinity, axis, wall: 0 }], lacks: [path[i].id] };
  };
  path.forEach((s, i) => {
    const dep = bound(i, "dep"), arr = bound(i, "arr"), last = path[i - 1], came = last && bound(i - 1, "arr");
    if (!last) out.push({ node: s.from, kind: "start", from: [BEGIN], to: dep.at, after: nothing, lead: s.lead, b: s.id, lacks: dep.lacks });
    else {
      const joined = joins(last, s), base = { from: came.at, to: dep.at, after: last.after, lead: s.lead, a: last.id, b: s.id, lacks: [...came.lacks, ...dep.lacks] };
      out.push(joined ? { ...base, kind: "between", node: last.to === UNKNOWN ? s.from : last.to } : { ...base, kind: "gap", node: UNKNOWN });
    }
    if (s.opaque) out.push({ node: UNKNOWN, kind: "ride", from: dep.at, to: arr.at, after: nothing, lead: nothing, a: s.id, b: s.id, lacks: [...dep.lacks, ...arr.lacks] });
    if (i === path.length - 1) out.push({ node: s.to, kind: "end", from: arr.at, to: [END], after: s.after, lead: nothing, a: s.id, lacks: arr.lacks });
  });
  return out;
}

/** A timed item has its own start and end. A window item needs some minutes inside its opening time. */
export type Probe = { spans: [Reading, Reading][]; window?: number; /** Only one end was given. The first or last minute, which can touch the limit without crossing it for certain. */ minute?: [Reading, Reading][] };
export type Fit = { state: "yes" | "no" | "maybe"; /** Milliseconds late after arriving, and early before leaving. Positive means short. */ late: [number, number]; early: [number, number]; mixed?: boolean };
export function contains(s: Stretch, p: Probe, soft: boolean): Fit {
  const after = soft ? s.after.soft : s.after.hard, lead = soft ? s.lead.soft : s.lead.hard;
  let yes = 0, no = 0, all = 0;
  const late: [number, number] = [Infinity, -Infinity], early: [number, number] = [Infinity, -Infinity], grow = (r: [number, number], min: number, max: number) => { r[0] = Math.min(r[0], min); r[1] = Math.max(r[1], max); };
  for (const [a, z] of p.spans) for (const from of s.from) for (const to of s.to) {
    const x = between(from, a), y = between(z, to), room = p.window === undefined ? null : [between(from, z), between(a, to), between(from, to), between(a, z)];
    if (!x || !y || room?.some(g => !g)) return { state: "maybe", late, early, mixed: true };
    all++;
    if (room) {
      const [late0, early0, stay, open] = room as [number, number][], free = [late0[0] - after, early0[0] - lead, stay[0] - after - lead, open[0]], most = [late0[1] - after, early0[1] - lead, stay[1] - after - lead, open[1]];
      if (Math.min(...free) >= p.window!) yes++; else if (Math.min(...most) < p.window!) no++;
      grow(late, p.window! + after - late0[1], p.window! + after - late0[0]); grow(early, p.window! + lead - early0[1], p.window! + lead - early0[0]);
      continue;
    }
    grow(late, after - x[1], after - x[0]); grow(early, lead - y[1], lead - y[0]);
    if (x[0] >= after && y[0] >= lead) yes++; else if (x[1] < after || y[1] < lead) no++;
  }
  return { state: all > 0 && yes === all ? "yes" : all > 0 && no === all ? "no" : "maybe", late, early };
}
export const minutes = (r: [number, number]) => ({ min: Math.round(r[0] / MINUTE), max: Math.round(r[1] / MINUTE) });
