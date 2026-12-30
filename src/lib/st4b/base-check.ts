import type { NextRequest } from "next/server";
import type { Snapshot } from "../decision/snapshot";
import { localSession } from "./mode";
import { clarify, financialQuestion, limited } from "./financial";

// One server-selected import per synthetic owner. The independent financial
// check can run before CheckEvidence exists. Never trust a browser-supplied ID.
export async function baseCheck(req: NextRequest, snapshot: Snapshot, receipt:string) {
  let imported=false, reason=financialQuestion(snapshot,[]);
  if (process.env.ST4BC_LOCAL_IMPORT==="owner-check" && process.env.SNAPTRIP_ENV==="local" &&
      process.env.ST4B_OWNER?.startsWith("synthetic-") && req.cookies.has("token")) {
    try {
      const {verifyToken}=await import("../auth");
      const user=await verifyToken(req.cookies.get("token")!.value);
      if (user?.id===process.env.ST4B_OWNER) {
        if (!localSession(req,user.id)) throw Error("Local session required");
        const {prisma}=await import("../prisma");
        const rows=await prisma.$queryRaw<{receipt:string; records:unknown}[]>`
          SELECT receipt,records FROM "LocalCheckImport" WHERE owner=${user.id}`;
        if (rows.length) {
          imported=true;
          reason=rows[0].receipt===receipt ? financialQuestion(snapshot, rows[0].records) : clarify;
        }
      }
    } catch {
      imported=true;
      reason=clarify;
    }
  }
  return {snapshot:reason ? limited(snapshot,reason) : snapshot, reason, imported};
}
