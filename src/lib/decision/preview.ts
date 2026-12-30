import { createHash } from "node:crypto";
import { alternative, type Snapshot } from "./snapshot";
import { Conflict } from "../commerce/core";

export function compareStay(saved: Snapshot, stamp: unknown[], quote?: number) {
  let comparison;
  try {
    comparison = alternative(saved, quote);
  } catch {
    throw new Conflict("Check the lodging total and currency precision.", 400);
  }
  const key = createHash("sha256")
    .update(JSON.stringify([stamp, saved, quote, comparison.preview]))
    .digest("hex");
  // The pure comparison exposes changed components. The HTTP preview also shows full trip totals.
  const { original, revised } = comparison.preview;
  return { ...comparison, key, preview: { ...comparison.preview, originalStay: original, replacement: revised,
    original: saved.decision.compared, revised: comparison.snapshot.decision.compared } };
}
