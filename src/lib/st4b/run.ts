import { currentPrice } from "./financial";
import { firstReply, settle } from "./settle";
import { previewReceipt } from "./mode";
import { createHash, randomUUID } from "node:crypto";
import { Worker } from "node:worker_threads";
import type { Job, evaluate, Insight } from "./assess";
import type { Snapshot } from "../decision/snapshot";

type Result = ReturnType<typeof evaluate>;
let active = 0;
export function run(job: Job, shadow?: false): Promise<Result>;
export function run(job: Job, shadow: true): Promise<Result["summary"]>;
export async function run(job: Job, shadow = false): Promise<Result | Result["summary"]> {
  job = {...job, routing: process.env.ST4BC_ROUTE==="on"};
  const request=job.request ?? randomUUID();
  job={...job,request};
  if (
    active >= 2 ||
    JSON.stringify(job).length > 96000 ||
    job.snapshot.decision.lines.length > 64 ||
    (job.snapshot.input.details?.bookings?.length ?? 0) > 20 ||
    (job.saved?.plan.activities.length ?? 0) > 32
  )
    throw Error("Limit");
  active++;
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<Result | Result["summary"]>((resolve, reject) => {
      const limit=shadow ? 500 : 2500;
      const deadline=performance.now()+limit;
      const receive=firstReply<Result | Result["summary"] | undefined>(answer=>{
        const review=answer && typeof answer==="object" && ("summary" in answer ? answer.summary : answer);
        const prices=job.facts?.prices ?? job.saved?.prices ?? job.before?.ledger.prices ?? [];
        if (!answer || !review || !Array.isArray(review.codes) || !Array.isArray(prices) ||
          (!review.financialHold && prices.some(p=>!p || !currentPrice(p, Date.now()))) ||
          review.request!==request || typeof review.financialHold!=="boolean" ||
          performance.now()>=deadline || ("summary" in answer)===shadow) {
          reject(Error("Assessment unavailable"));
        } else resolve(answer);
      });
      const fail=()=>receive(undefined);
      const path = process.cwd() + "/.st4b/engine.cjs";
      worker = new Worker(path, {
        workerData: { job, shadow },
        env: {},
        execArgv: [],
        resourceLimits: { maxOldGenerationSizeMb: 96 },
      });
      timer = setTimeout(fail, limit);
      worker.once("message", receive);
      worker.once("error", fail);
      worker.once("exit", fail);
    });
  } finally {
    clearTimeout(timer);
    try {
      await worker?.terminate();
    } finally {
      active--;
    }
  }
}
// Select from the private registry once, before pricing is released. A bad
// registry is different from a legitimate calculation with no attached data.
export function selection(receipt: string) {
  const manifest = process.env.ST4B_SYNTHETIC_FACTS;
  if (!manifest) return { required:false };
  try {
    if (manifest.length > 64000) throw Error();
    const rows=JSON.parse(manifest);
    if (!rows || typeof rows !== "object" || Array.isArray(rows)) throw Error();
    if (!Object.hasOwn(rows,receipt)) return {required:false};
    const facts=rows[receipt];
    if (!facts || typeof facts!=="object" || Array.isArray(facts)) throw Error();
    return {required:true, facts:facts as Job["facts"]};
  } catch {
    return {required:true, invalid:true};
  }
}

export async function assessCheck(snapshot: Snapshot, receipt:string, mode:"PREVIEW"|"SHADOW", baseReason?:string) {
  const start=performance.now();
  const selected=selection(receipt);
  const request=randomUUID();
  const job: Job={request,snapshot,series:"guest",revision:receipt,now:new Date().toISOString(),facts:selected.facts};
  const binding=previewReceipt(receipt);
  let answer: Result | undefined, summary: Result["summary"] | undefined;
  try {
    if (!selected.invalid) {
      if (mode==="SHADOW") summary=await run(job,true);
      else { answer=await run(job); summary=answer.summary; }
    }
  } catch { /* The required review remains unanswered. */ }
  const changed=binding!==previewReceipt(receipt) ||
    createHash("sha256").update(JSON.stringify(snapshot)).digest("hex")!==receipt;
  const result=settle(snapshot,baseReason,{request,required:selected.required || changed},
    summary && !changed ? summary : undefined);
  if(mode==="SHADOW"){
    const ms=performance.now()-start;
    const counts: Record<string,number>={};
    for(const code of summary?.codes ?? []) counts[code]=(counts[code]??0)+1;
    const disagreement=summary?.disagreement ?? "unavailable";
    console.info("ST4B_AGGREGATE",JSON.stringify({counts,disagreement,
      outcome:result.reason ? "held" : "base",
      bucket:ms<100?"<100":ms<250?"100-249":ms<500?"250-499":"500+"}));
  }
  return {...result, binding:result.reason ? "held."+binding : binding, required:selected.required || changed,
    insight:mode==="PREVIEW" ? result.reason ? {...unavailable,detail:"Confirm the reservation costs first.",next:result.reason} : answer?.view ?? unavailable : undefined};
}

export async function guest(snapshot: Snapshot, mode: "SHADOW" | "PREVIEW"): Promise<Insight | undefined> {
  const receipt=createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
  return (await assessCheck(snapshot,receipt,mode)).insight;
}
export const unavailable: Insight = {
  version: "st4b.1",
  hold: true,
  title: "Review needed",
  detail: "The optional check is unavailable.",
  next: "Review your costs before relying on this budget.",
  timing: "not checked",
  party: "not checked",
};
