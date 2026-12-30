import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Conflict, failure } from "@/lib/commerce/core";
import { rateLimit } from "@/lib/rate-limit";
import { capabilities } from "@/lib/companion/capabilities";
import { disruptions } from "@/lib/companion/contracts";
import { workspace } from "@/lib/companion/workspace";
import { confirm, undoOffer } from "@/lib/companion/changes";
import { propose } from "@/lib/companion/fix";
import { environment } from "@/lib/environment";

const id = z.string().min(1).max(150);
const request = z.strictObject({
  tripId: id,
  date: z.iso.date(),
  trigger: z.enum(disruptions),
  itemId: id.optional(),
  detail: z.string().trim().min(1).max(240).optional(),
  delayMinutes: z.number().int().min(0).max(720).optional(),
});
const approval = z.strictObject({
  tripId: id,
  token: z.string().regex(/^[a-f0-9]{64}$/),
  expires: z.number().int().positive(),
});
const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("open"), tripId: id, date: z.iso.date().optional() }),
  z.strictObject({ action: z.literal("preview"), request }),
  z.strictObject({
    action: z.literal("apply"),
    request,
    variant: z.enum(["indoor", "later", "open_time"]),
    approval,
    confirm: z.literal(true),
  }),
  z.strictObject({ action: z.literal("undo"), approval, confirm: z.literal(true) }),
]);
const headers = { "Cache-Control": "private, no-store" };
export function GET() {
  return NextResponse.json(capabilities(), { headers });
}
export async function POST(req: NextRequest) {
  try {
    const user = await verifyToken(req.cookies.get("token")?.value ?? "");
    if (!user) throw new Conflict("Sign in again.", 401);
    if (
      req.headers.get("origin") !== environment().origin ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      throw new Conflict("Invalid request origin.", 403);
    if (!rateLimit("companion:" + user.id, 240, 3600000).success) throw new Conflict("Try again later.", 429);
    const parsed = command.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new Conflict("Check the requested action.", 400);
    const now = new Date(),
      cmd = parsed.data,
      caps = capabilities();
    if (cmd.action === "open") {
      const w = await workspace(prisma, user.id, cmd.tripId, now, cmd.date);
      w.view.undo = await undoOffer(prisma, user.id, w);
      return NextResponse.json({ ...w.view, today: caps.today ? w.view.today : undefined }, { headers });
    }
    if (!caps.fix && cmd.action !== "undo") throw new Conflict("Day changes unavailable.", 503);
    if (cmd.action === "preview") {
      const w = await workspace(prisma, user.id, cmd.request.tripId, now, cmd.request.date);
      return NextResponse.json(propose(w, cmd.request, now).proposal, { headers });
    }
    return NextResponse.json(await confirm(user.id, cmd, req.signal), { headers });
  } catch (error) {
    const result = failure(error);
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  }
}
