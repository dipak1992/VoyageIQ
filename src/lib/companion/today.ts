import { resolve } from "@/travel-intelligence";
import { localDate } from "../decision/calendar";
import { disruptions, type Day, type MayaContext, type StopItem, type TodaySummary } from "./contracts";

export const hhmm = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");
export function slot(label: string) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(label);
  if (!m) return {};
  const start = +m[1] * 60 + +m[2],
    end = +m[3] * 60 + +m[4];
  return end > start ? { start, end } : {};
}
export const protectedStop = (i: StopItem) =>
  i.booked || i.paid || i.locked || i.completed || i.type === "transport";
export function stableClock(d: Day) {
  if (!d.zone || !d.date) return false;
  const read = (time: string) => resolve({ local: d.date + "T" + time, zone: d.zone });
  const a = read("00:00"),
    b = read("23:59");
  return a.ok && b.ok && b.ms - a.ms === 1439 * 60000;
}
export function minuteAt(day: Day, now: Date) {
  if (!day.zone || !stableClock(day) || localDate(now.toISOString(), day.zone) !== day.date) return;
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: day.zone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}
export const deadline = (i: StopItem) =>
  i.start != null && i.transfer ? i.start - i.transfer.minutes - i.transfer.buffer : undefined;
export function summarize(c: MayaContext, now: Date, selected?: string, canAdjust = false): TodaySummary {
  const days = c.days,
    first = days[0],
    last = days.at(-1);
  const t: TodaySummary = {
    state: "missing_itinerary",
    date: selected,
    reservations: [],
    completed: [],
    remaining: [],
    protected: [],
    actions: [],
    budget: c.budget,
    uncertainty: [...c.review],
  };
  if (!first || !last || !days.some((d) => d.items.length)) return t;
  const iso = now.toISOString();
  const matches = days.filter(
    (d) => d.date && (selected ? d.date === selected : d.zone && localDate(iso, d.zone) === d.date),
  );
  const from = selected ?? (first.zone ? localDate(iso, first.zone) : undefined),
    to = selected ?? (last.zone ? localDate(iso, last.zone) : undefined);
  if (!matches.length) {
    if (first.date && from && from < first.date) return { ...t, state: "before" };
    if (last.date && to && to > last.date) return { ...t, state: "completed" };
    if (selected && first.date && last.date && selected > first.date && selected < last.date)
      return { ...t, state: "missing_itinerary" };
  }
  if (matches.length !== 1 || (!selected && days.some((d) => !d.zone || !d.date))) {
    t.uncertainty.push("Choose a dated itinerary day and confirm the destination time zone.");
    return { ...t, state: "uncertain_time" };
  }
  const d = matches[0],
    clock = minuteAt(d, now);
  Object.assign(t, { date: d.date, day: d.number, zone: d.zone, destination: d.city, clock });
  t.reservations = c.reservations.filter((r) => r.day === d.number);
  t.completed = d.items.filter((i) => i.completed);
  t.protected = d.items.filter(protectedStop);
  const timed = d.items.every((i) => i.start != null && i.end != null && i.end - i.start >= i.duration);
  const ordered = d.items.slice().sort((a, b) => (a.start ?? 1440) - (b.start ?? 1440));
  t.remaining = ordered.filter((i) => !i.completed && (clock == null || i.end == null || i.end > clock));
  if (!d.items.length) return t;
  if (!stableClock(d) || !timed || ordered.some((i, j) => j > 0 && i.start! < ordered[j - 1].end!)) {
    t.uncertainty.push(
      "Confirm time zone, clock changes and non-overlapping time slots before relying on timing.",
    );
    return { ...t, state: "uncertain_time" };
  }
  if (clock != null) {
    t.now = t.remaining.find((i) => i.start! <= clock);
    t.next = t.remaining.find((i) => i.start! > clock);
  }
  t.state = t.now?.type === "transport" ? "between" : "active";
  if (t.state === "between") delete t.destination;
  const target = t.remaining.find((i) => i.start! >= (clock ?? 0) && (protectedStop(i) || i.transfer));
  if (t.reservations.some((r) => r.end > (clock ?? 0) && (!target || r.start <= target.start!))) {
    t.uncertainty.push("Confirm the route to your separate reservation.");
    return t;
  }
  if (target) {
    const at = deadline(target);
    if (at == null || at < 0)
      t.uncertainty.push("Confirm the transfer and arrival buffer before choosing a departure time.");
    else {
      t.leaveBy = hhmm(at);
      if (clock != null && clock > at)
        t.conflict =
          "The planned departure time of " +
          t.leaveBy +
          " has passed. Check the reservation before continuing.";
    }
  }
  if (
    canAdjust &&
    !t.conflict &&
    d.date! >= localDate(iso, d.zone!) &&
    t.remaining.some((i) => i.type === "activity" && !protectedStop(i) && i.start! >= (clock ?? 0))
  )
    t.actions = [...disruptions];
  return t;
}
