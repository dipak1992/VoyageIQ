import { createHash } from "node:crypto";
import { Conflict, type Tx } from "@/lib/commerce/core";
import type { Snapshot } from "../decision/snapshot";
import type { Ledger } from "./ledger";
import { run, unavailable } from "./run";
import { protectedId } from "./mode";

// Normalise JSONB key order without changing the values or relying on the client.
export function digest(data: unknown) {
  return createHash("sha256")
    .update(
      JSON.stringify(data, (_, v) =>
        v && typeof v === "object" && !Array.isArray(v)
          ? Object.fromEntries(
              Object.keys(v)
                .sort()
                .map((k) => [k, v[k]]),
            )
          : v,
      ),
    )
    .digest("hex");
}
export async function write(
  tx: Tx,
  owner: string,
  snapshot: Snapshot,
  ledger: Ledger,
  operation: string,
  consent: unknown,
) {
  const { id: series, revision } = ledger.plan.trip;
  if (!protectedId(series) || !protectedId(revision)) throw new Conflict("Wrong evidence scope.");
  const data = JSON.stringify({ version: 1, snapshot: digest(snapshot), ledger, checksum: digest(ledger) });
  const count =
    await tx.$executeRaw`INSERT INTO "CheckEvidence" (revision,series,owner,payload,operation,consent)
    SELECT t.id,t."seriesId",t."userId",${data}::jsonb,${operation},${JSON.stringify(consent)}::jsonb
    FROM "Trip" t JOIN "TripSeries" s ON s.id=t."seriesId" AND s."userId"=t."userId"
    WHERE t.id=${revision} AND s.id=${series} AND t."userId"=${owner}`;
  if (count !== 1) throw new Conflict("Evidence unavailable.");
}
export async function load(tx: Tx, owner: string, s: Snapshot, series: string, revision: string) {
  const [record] = await tx.$queryRaw<
    {
      payload: { version: number; snapshot: string; ledger: Ledger; checksum: string };
      consent: { field?: import("./assess").Job["change"] };
    }[]
  >`
    SELECT payload,consent FROM "CheckEvidence" WHERE owner=${owner} AND series=${series} AND revision=${revision}`;
  const p = record?.payload;
  if (
    !p ||
    p.version !== 1 ||
    p.snapshot !== digest(s) ||
    p.checksum !== digest(p.ledger) ||
    p.ledger.plan.trip.id !== series ||
    p.ledger.plan.trip.revision !== revision
  )
    throw new Conflict("This version needs evidence review.");
  return { ledger: p.ledger, field: record.consent?.field };
}
export async function reopen(tx: Tx, owner: string, snapshot: Snapshot, series: string, revision: string) {
  try {
    const { ledger: saved } = await load(tx, owner, snapshot, series, revision);
    return (await run({ snapshot, series, revision, saved, now: new Date().toISOString() })).view;
  } catch {
    return unavailable;
  }
}
