// A date is the local calendar label at that stop. Never subtract zone offsets
// or elapsed instants for hotel nights. Convert to Gregorian day ordinals.
export function pastDeparture(date?: string, today = new Date().toISOString().slice(0, 10)) {
  return !!date && date < today;
}
export function ordinal(date: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw Error("Use YYYY-MM-DD");
  const [year, month, day] = date.split("-").map(Number);
  if (year < 1000 || new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) !== date) {
    throw Error("Invalid local date");
  }
  const y = year - (month < 3 ? 1 : 0);
  const m = (month + 9) % 12;
  return 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + Math.floor((153 * m + 2) / 5) + day;
}

export function localDate(instant: string, timeZone: string) {
  if (!/(Z|[+-]\d\d:\d\d)$/.test(instant)) throw Error("Supply the offset");
  const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date(instant));
  return ["year", "month", "day"].map(k => parts.find(p => p.type === k)?.value).join("-");
}

export function allocateDays(days: number, weights: number[]) {
  if (!Number.isInteger(days) || !weights.length || weights.length > days || weights.some(w => !Number.isSafeInteger(w) || w <= 0))
    throw Error("Allow at least one day per stop");
  let remaining = days;
  let weight = weights.reduce((a,b) => a + b, 0);
  return weights.map((w, index) => {
    const count = Math.max(1, Math.min(remaining - (weights.length - index - 1), Math.round(remaining * w / weight)));
    remaining -= count;
    weight -= w;
    return count;
  });
}

export function calendarToday(zone: unknown, now = new Date()) {
  if (!zone) return now.toISOString().slice(0, 10);
  if (typeof zone !== "string" || zone.length > 80) throw Error("Invalid time zone");
  return localDate(now.toISOString(), zone);
}

export function shiftDate(date: string, days: number) {
  ordinal(date);
  const result = new Date(date + "T00:00:00Z");
  result.setUTCDate(result.getUTCDate()+days);
  const shifted = result.toISOString().slice(0,10);
  ordinal(shifted);
  return shifted;
}
