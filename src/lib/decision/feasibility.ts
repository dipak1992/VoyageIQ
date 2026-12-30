import type { TripInputData, ItineraryDay } from "@/types/trip";

export function feasibility(input: TripInputData, days: ItineraryDay[], stops: number, nights: number) {
  const d = input.details ?? {};
  const conflicts = new Set<string>();
  const missing = new Set<string>();
  const busy = new Set<string>();
  if (days.length > input.days) conflicts.add("Schedule exceeds available days");
  if (days.length < input.days) missing.add("Some days are unscheduled");
  if (nights + (d.overnightAfterDays?.length ?? 0) < input.days - 1) missing.add("Check uncovered nights");
  if (stops > 1 && stops * 2 > input.days) busy.add("Frequent changes of destination");
  if (d.arrivalMinute == null || d.departureMinute == null) missing.add("Arrival or departure time unknown");
  days.forEach((day, i) => {
    if (!day.items.length) missing.add("Some days are unscheduled");
    const start = i === 0 ? d.arrivalMinute ?? 0 : 0;
    const end = i === input.days - 1 ? d.departureMinute ?? 1440 : 1440;
    const slots = (d.bookings ?? []).filter(b => b.day === i + 1).map(({ start, end }) => ({ start, end, rest: false }));
    let activityCount = 0;
    let duration = 0;
    for (const item of day.items) {
      if (item.type === "activity") activityCount++;
      duration += item.duration;
      const times = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(item.timeSlot);
      if (!times) { missing.add("Some times are unknown"); continue; }
      const a = Number(times[1]) * 60 + Number(times[2]);
      const b = Number(times[3]) * 60 + Number(times[4]);
      if (b <= a || (item.duration && b - a < item.duration)) conflicts.add("Activity does not fit its time slot");
      slots.push({ start: a, end: b, rest: item.type === "rest" });
    }
    if (duration > end - start) conflicts.add("Insufficient hours");
    slots.sort((a,b) => a.start - b.start);
    let longestBreak = 0;
    if (slots.length > 1 && d.transitMinutes == null) missing.add("Transit times unknown");
    slots.forEach((slot, j) => {
      if (slot.start < start || slot.end > end) conflicts.add("Outside arrival or departure window");
      if (slot.rest) longestBreak = Math.max(longestBreak, slot.end - slot.start);
      if (!j) return;
      const gap = slot.start - slots[j - 1].end;
      if (gap < 0) conflicts.add("Overlapping activities or bookings");
      else if (gap < (d.transitMinutes ?? 0)) conflicts.add("Insufficient transit time");
      longestBreak = Math.max(longestBreak, gap - (d.transitMinutes ?? 0));
    });
    if (activityCount > ({ relaxed: 2, moderate: 4, packed: 6 })[input.travelPace]) busy.add("Many activities for this pace");
    if (longestBreak < (d.restMinutes ?? 0)) {
      if (d.transitMinutes == null || missing.has("Some times are unknown")) missing.add("Check time for required breaks");
      else conflicts.add("Required break missing");
    } else if ((input.kids || d.infants) && activityCount > 2 && !longestBreak) busy.add("Allow time for family breaks");
  });
  if (stops > 1) missing.add("Verify travel between stops");
  return {
    state: conflicts.size ? "Unrealistic" : busy.size ? "Busy" : missing.size ? "Insufficient information" : "Realistic",
    reasons: [...conflicts, ...busy, ...missing],
  };
}
