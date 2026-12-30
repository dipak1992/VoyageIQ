import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { fulfill } from "@/lib/commerce/fulfill";

export async function POST(req: NextRequest) {
  const secret = environment().webhook;
  const signature = req.headers.get("stripe-signature");
  if (!secret) return new NextResponse(null, { status: 503 });
  if (!signature) return new NextResponse(null, { status: 400 });
  let event;
  try {
    event = getStripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  try {
    if (event.livemode !== environment().production) return new NextResponse(null, { status: 400 });
    await fulfill(getStripe(), event);
    return NextResponse.json({ received: true });
  } catch {
    // Unknown outcome: let Stripe retry. Never log a payload or a provider error.
    return new NextResponse(null, { status: 500 });
  }
}
