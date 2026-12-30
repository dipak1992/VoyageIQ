import { clarify, limited } from "./financial";
import type { Snapshot } from "../decision/snapshot";

// The worker can veto a recommendation. It cannot replace a calculated
// amount, grant approval, clear a prior hold or supply a different revision.
export type Review = { request: string; financialHold: boolean };
export type Check = { request: string; required: boolean };

export function settle(snapshot: Snapshot, baseReason: string | undefined, check: Check, result?: Review) {
  const accepted = result?.request === check.request && result.financialHold === false;
  const reason = baseReason ?? (check.required && !accepted ? clarify : undefined);
  return { reason, snapshot: reason ? limited(snapshot,reason) : snapshot };
}

// Worker message, error, timeout and exit race for one terminal result.
export function firstReply<T>(consume:(value:T)=>void) {
  let closed=false;
  return (value:T)=>{
    if (closed) return;
    closed=true;
    consume(value);
  };
}
