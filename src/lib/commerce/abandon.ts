import type Stripe from "stripe";
import type { CheckoutOrder } from "@/generated/prisma/client";
import { ref } from "./catalog";
import { Conflict } from "./core";

const pending = () => new Conflict("Payment may be in progress. Check your account before trying again.");

export async function boundSession(stripe: Stripe, order: CheckoutOrder) {
  if (!order.sessionId || !order.customerId || order.subscriptionId) throw pending();
  const session = await stripe.checkout.sessions.retrieve(order.sessionId, { expand: ["payment_intent"] });
  if (session.id !== order.sessionId || ref(session.customer) !== order.customerId ||
      session.metadata?.orderId !== order.id || session.metadata.userId !== order.userId ||
      session.metadata.priceType !== order.product) throw pending();
  return session;
}

// A declined attempt can be retried in the same Checkout. It is eligible
// for expiration, but it does not release the order slot by itself.
export function unpaid(session: Stripe.Checkout.Session) {
  const intent = session.payment_intent;
  if (session.payment_status !== "unpaid" || session.subscription) return false;
  if (intent == null) return true;
  if (typeof intent === "string" || !intent.id || intent.amount_received || intent.amount_capturable ||
      (intent.customer && ref(intent.customer) !== ref(session.customer)) ||
      (intent.metadata?.orderId && intent.metadata.orderId !== session.metadata?.orderId) ||
      (intent.livemode != null && intent.livemode !== session.livemode)) return false;
  return intent.status === "canceled" || intent.status === "requires_payment_method";
}

// A redirect to /pricing?canceled=true is not evidence of cancellation.
// Never hold a database lock across either provider round trip.
export async function expireUnpaid(stripe: Stripe, order: CheckoutOrder, session: Stripe.Checkout.Session) {
  if (!unpaid(session)) throw pending();
  if (session.status === "open") {
    try {
      await stripe.checkout.sessions.expire(session.id, {}, { idempotencyKey: "expire-" + order.id });
    } catch {
      // Expiration may have succeeded despite losing the response, or payment won the race.
    }
    session = await boundSession(stripe, order);
  }
  if (session.status !== "expired" || !unpaid(session)) throw pending();
}
