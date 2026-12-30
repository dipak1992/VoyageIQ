import { createHash } from "node:crypto";
import { calendarToday, pastDeparture } from "./calendar";
import { checkBudget } from "./check";
import { NepalSelectionError } from "../nepal/safety";
import { nepalClarification } from "../nepal/identity";

export async function readCheck(req: Request) {
  try {
    if (!req.headers.get("content-type")?.startsWith("application/json") || !req.body) throw Error();
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 24000) { await reader.cancel(); throw Error(); }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const snapshot = checkBudget(body.input);
    if (pastDeparture(snapshot.input.departureDate,calendarToday(body.timeZone))) throw Error("Past date");
    // Recompute from validated input on save, never trust a browser verdict.
    const receipt = createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
    return {snapshot, receipt, body};
  } catch(error) {
    return {error: error instanceof NepalSelectionError ? nepalClarification :
      "Review the places, dates, party, rooms and prices. Allow one day per stop and check each amount paid."};
  }
}
