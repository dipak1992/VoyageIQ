import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

// Bind Save to the reviewed fixture set so a switch or a changed manifest requires a recheck.
export function previewReceipt(receipt: string) {
  return (
    "preview." +
    createHash("sha256")
      .update(receipt)
      .update(process.env.ST4BC_ROUTE==="on" ? "routing-on" : "routing-off")
      .update(process.env.ST4B_SYNTHETIC_FACTS ?? "")
      .digest("hex")
  );
}

export const prefix = "check-st4b-";
export const protectedId = (id: unknown): id is `check-st4b-${string}` =>
  typeof id === "string" && id.startsWith(prefix);

// Only the private local harness can authorize a process. The secret is random per run,
// HttpOnly, same-site and installed out of band, never accepted in a URL or body.
export function mode(req: NextRequest, owner?: string) {
  const m = process.env.ST4B_MODE;
  if (m !== "PREVIEW" && m !== "SHADOW") return "OFF";
  return localSession(req,owner) ? m : "OFF";
}
export function localSession(req:NextRequest, owner?:string) {
  const env = process.env,
    origin = env.LOCAL_APP_ORIGIN;
  if (
    env.SNAPTRIP_ENV !== "local" ||
    env.VERCEL ||
    env.VERCEL_ENV ||
    env.LOCAL_AI_MODE !== "off" ||
    env.LOCAL_OPENAI_API_KEY ||
    env.LOCAL_STRIPE_SECRET_KEY ||
    env.LOCAL_RESEND_API_KEY ||
    env.ST4B_LOCAL !== "synthetic-only" ||
    !origin ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) ||
    req.headers.get("host") !== origin.slice(7) ||
    (req.headers.get("origin") && req.headers.get("origin") !== origin) ||
    (owner && owner !== env.ST4B_OWNER) ||
    !env.ST4B_OWNER?.startsWith("synthetic-")
  )
    return false;
  const token = req.cookies.get("st4b_session")?.value;
  const hash = env.ST4B_SESSION_SHA256;
  if (
    !token ||
    !hash ||
    !/^[a-f0-9]{64}$/.test(hash) ||
    !/^[a-f0-9]{64}$/.test(token) ||
    !timingSafeEqual(createHash("sha256").update(token).digest(), Buffer.from(hash, "hex"))
  )
    return false;
  return true;
}
