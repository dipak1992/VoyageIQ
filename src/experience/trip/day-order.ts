import type { ActivityView } from "../contracts";

const parts: ActivityView["part"][] = ["Morning", "Afternoon", "Evening"];
const partOf = (time: string) => parts[time < "12:00" ? 0 : time < "17:00" ? 1 : 2];
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Puts an edited activity where its new time belongs. Travel notes between neighbors that changed are dropped, not guessed. */
export function placeInDay(items: ActivityView[], next: ActivityView): ActivityView[] {
  const was = items.find(x => x.id === next.id);
  if (!next.time || next.time === was?.time) return items.map(x => (x.id === next.id ? next : x));
  const moved = { ...next, part: partOf(next.time) },
    rest = items.filter(x => x.id !== next.id),
    later = rest.findIndex(x => (x.time ? x.time > moved.time! : parts.indexOf(x.part) > parts.indexOf(moved.part))),
    at = later < 0 ? rest.length : later,
    out = [...rest.slice(0, at), moved, ...rest.slice(at)];
  const before = (list: ActivityView[], id: string) => list[list.findIndex(x => x.id === id) - 1]?.id;
  return out.map(x => (x.travel && before(out, x.id) !== before(items, x.id) ? { ...x, travel: undefined } : x));
}
/** A later activity on the list that starts before this one ends. */
export function clash(items: ActivityView[], i: number): ActivityView | undefined {
  const a = items[i];
  if (!a.time || a.status === "unavailable" || a.status === "open") return;
  const start = minutes(a.time),
    end = start + (a.minutes ?? 0);
  return items.slice(i + 1).find(b => {
    if (!b.time || b.status === "unavailable" || b.status === "open") return false;
    const from = minutes(b.time);
    return from === start || (from < end && start < from + (b.minutes ?? 1));
  });
}
