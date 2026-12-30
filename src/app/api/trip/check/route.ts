import {clarify,limited} from "@/lib/st4b/financial";
import {baseCheck} from "@/lib/st4b/base-check";
import {mode} from "@/lib/st4b/mode";
import {assessCheck,selection} from "@/lib/st4b/run";
import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { readCheck } from "@/lib/decision/check-request";

export async function POST(req: NextRequest) {
  const headers = {"Cache-Control":"private, no-store"};
  const client = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  if (!rateLimit("check:"+client,60,60000).success)
    return NextResponse.json({error:"Please wait a minute before checking again."},{status:429,headers});
  const data = await readCheck(req);
  if ("error" in data) return NextResponse.json(data,{status:400,headers});
  const {receipt} = data;
  const base=await baseCheck(req,data.snapshot,receipt);
  const active=mode(req);
  const review=active==="OFF" ? undefined : await assessCheck(data.snapshot,receipt,active,base.reason ?? (base.imported && selection(receipt).required ? clarify : undefined));
  const {snapshot,reason}=review ?? base;
  const insight=review?.insight;
  return NextResponse.json({snapshot:insight?.hold && !reason && !snapshot.decision.incomplete ? limited(snapshot, insight.next) : snapshot, receipt:review && (active==="PREVIEW" || review.required) ? review.binding : receipt, insight, operationId:crypto.randomUUID()},{headers});
}
