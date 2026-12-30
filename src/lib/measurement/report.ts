import { observation, identity, segment, type Observation, type Name } from "./contract";
import type { Signal } from "./operations";

const day = 86400000;
const utc = (n: number) => Math.floor(n / day);
const distinct = (rows: Observation[]) => new Set(rows.map((r) => r.person)).size;
export function percentile(values: number[], fraction: number) {
  return values.length ? [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1] : null;
}
export function reliabilitySummary(signals: Signal[]) {
  const unique = [...new Map(signals.map((r) => [[r.operation, r.attempt, r.name].join(":"), r])).values()];
  const completed = unique.filter((r) => r.name === "generation_completed");
  const timings = completed.map((r) => r.ms);
  return {
    attempts: unique.filter((r) => r.name === "generation_started").length,
    completed: new Set(completed.map((r) => r.operation)).size,
    failed: unique.filter((r) => r.name === "generation_failed").length,
    recovered: unique.filter((r) => r.name === "operation_recovered").length,
    persistenceFailures: unique.filter((r) => r.name === "persistence_failed").length,
    timeoutAttempts: unique.filter((r) => r.name === "provider_timeout").length,
    p50: percentile(timings, 0.5),
    p95: percentile(timings, 0.95),
  };
}

// [from,to) for entrances. cutoff is the exclusive watermark for observed follow-up.
export function report(input: unknown[], from: number, to: number, cutoff: number) {
  if (!(
    from < to &&
    to <= cutoff &&
    [from, to, cutoff].every((n) => Number.isSafeInteger(n) && n % day === 0)
  ))
    throw Error("Use complete UTC days");
  const seen = new Set<string>();
  const rows = input
    .map((r) => observation.parse(r))
    .sort((a, b) => a.time - b.time)
    .filter((r) => {
      const id = identity(r);
      if (seen.has(id) || r.time >= cutoff) return false;
      seen.add(id);
      return true;
    });
  const windowRows = rows.filter((r) => r.time >= from && r.time < to);
  const decisions = rows.filter((r) => r.name === "decision_rendered" && r.time < to);
  const entrants = decisions.filter((r) => r.time >= from);
  function after(row: Observation, name: Name, limit = 7) {
    return rows.find(
      (r) =>
        r.name === name &&
        (name !== "trip_reopened" || utc(r.time) > utc(row.time)) &&
        r.person === row.person &&
        r.decision === row.decision &&
        r.time > row.time &&
        r.time < row.time + limit * day,
    );
  }
  const meaningful = entrants.filter(
    (d) =>
      !d.incomplete &&
      (after(d, "trip_saved") ||
        after(d, "alternative_applied") ||
        rows.some(
          (r) =>
            r.name === "trip_reopened" &&
            r.person === d.person &&
            r.decision === d.decision &&
            utc(r.time) > utc(d.time) &&
            r.time < d.time + 7 * day,
        )),
  );
  const cohort = new Map<string, Observation>();
  for (const row of rows)
    if (row.name === "decision_rendered" && !cohort.has(row.person)) cohort.set(row.person, row);
  const retention = [1, 7, 30].map((n) => {
    const mature = [...cohort.values()].filter(
      (r) => r.time >= from && r.time < to && utc(r.time) + n < utc(cutoff),
    );
    const returned = mature.filter((d) =>
      rows.some(
        (r) =>
          r.person === d.person &&
          utc(r.time) === utc(d.time) + n &&
          (r.name === "decision_rendered" || r.name === "trip_reopened"),
      ),
    );
    return {
      day: n,
      eligible: mature.length,
      returned: returned.length,
      rate: mature.length ? returned.length / mature.length : null,
    };
  });
  const sessions = new Map<string, Observation[]>();
  for (const row of rows) {
    const group = sessions.get(row.session) ?? [];
    group.push(row);
    sessions.set(row.session, group);
  }
  const landings = windowRows.filter((r) => r.name === "eligible_landing_viewed");
  const acquisition = landings.map((landing) => {
    const events = sessions
      .get(landing.session)!
      .filter((r) => r.time >= landing.time && r.time < landing.time + day);
    const has = (name: Name) => events.some((r) => r.name === name);
    const start = events.find((r) => r.name === "planning_started");
    const rendered = events.filter((r) => r.name === "decision_rendered");
    return {
      page: landing.page!,
      group: segment(landing.page!),
      device: landing.device,
      channel: landing.channel,
      starts: !!start,
      qualified: !!start && events.some((r) => r.name === "decision_requested" && r.time >= start.time),
      abandoned:
        start && start.time + day <= cutoff
          ? !rows.some(
              (r) =>
                r.session === start.session &&
                r.name === "decision_rendered" &&
                r.time >= start.time &&
                r.time < start.time + day,
            )
          : null,
      decisions: !!rendered.length,
      meaningful: rendered.some((r) => meaningful.includes(r)),
      saves: rendered.some((r) => after(r, "trip_saved")),
      returns: rendered.some((r) => after(r, "trip_reopened")),
      checkouts: has("checkout_started"),
    };
  });
  const groupBy = (dimension: "page" | "group" | "device" | "channel") =>
    [...new Set(acquisition.map((r) => r[dimension]))].map((key) => {
      const group = acquisition.filter((r) => r[dimension] === key);
      const counts = Object.fromEntries(
        (
          [
            "starts",
            "qualified",
            "decisions",
            "meaningful",
            "saves",
            "returns",
            "checkouts",
            "abandoned",
          ] as const
        ).map((k) => [k, group.filter((r) => r[k] === true).length]),
      );
      return {
        key,
        sessions: group.length,
        ...counts,
        abandonmentEligible: group.filter((r) => r.abandoned !== null).length,
        attributedPurchases: null,
      };
    });
  const funnel = (steps: Name[], method?: "photo" | "text", organic = false) => {
    const counts = steps.map(() => 0);
    for (const events of sessions.values()) {
      let i = 0,
        entered = 0,
        op: string | undefined;
      for (const r of events) {
        if (r.name !== steps[i] || (method && r.method !== method)) continue;
        if (!i) {
          if (r.time < from || r.time >= to || (organic && r.channel !== "search")) continue;
          entered = r.time;
        }
        if (r.time >= entered + day) break;
        if (r.name === "decision_requested") op = r.action;
        if (r.name === "decision_rendered" && op && r.action !== op) continue;
        counts[i++]++;
        if (i === steps.length) break;
      }
    }
    return counts;
  };
  const times = meaningful
    .filter((r, i) => meaningful.findIndex((m) => m.person === r.person) === i)
    .flatMap((d) => {
      const start = rows.find(
        (r) => r.session === d.session && r.name === "planning_started" && r.time <= d.time,
      );
      return start ? [d.time - start.time] : [];
    });
  return {
    v: 1,
    evidence: "SYNTHETIC",
    decisions: entrants.length,
    incomplete: entrants.filter((r) => r.incomplete).length,
    meaningfulTravelers: distinct(meaningful),
    mature: to + 7 * day <= cutoff,
    retention,
    firstUsefulMs: percentile(times, 0.5),
    byPage: groupBy("page"),
    byGroup: groupBy("group"),
    byDevice: groupBy("device"),
    byChannel: groupBy("channel"),
    funnels: {
      organic: funnel(
        ["eligible_landing_viewed", "planning_cta_selected", "planning_started", "decision_rendered"],
        undefined,
        true,
      ),
      text: funnel(
        [
          "planning_started",
          "text_input_submitted",
          "traveler_details_confirmed",
          "decision_requested",
          "decision_rendered",
        ],
        "text",
      ),
      photo: funnel(
        [
          "photo_upload_started",
          "photo_analysis_completed",
          "destination_confirmed",
          "traveler_details_confirmed",
          "decision_requested",
          "decision_rendered",
        ],
        "photo",
      ),
      commercial: funnel(["pricing_viewed", "product_selected", "checkout_started"]),
    },
    events: Object.fromEntries(
      [...new Set(windowRows.map((r) => r.name))].map((name) => [
        name,
        windowRows.filter((r) => r.name === name).length,
      ]),
    ),
  };
}
