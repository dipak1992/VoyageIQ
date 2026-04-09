import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import type Stripe from "stripe";
import { getPostHogClient } from "@/lib/posthog-server";

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const priceType = session.metadata?.priceType;

      if (!userId) break;

      const posthog = getPostHogClient();
      if (priceType === "per_trip") {
        // Add 1 trip credit
        await prisma.user.update({
          where: { id: userId },
          data: { tripCredits: { increment: 1 } },
        });
        posthog.capture({ distinctId: userId, event: "trip_credit_purchased", properties: { amount: session.amount_total ? session.amount_total / 100 : 4.99, currency: session.currency } });
      } else if (priceType === "pro_monthly" || priceType === "pro_yearly") {
        // Activate Pro
        const subId = session.subscription as string;
        await prisma.user.update({
          where: { id: userId },
          data: {
            plan: "pro",
            isPremium: true,
            stripeSubscriptionId: subId,
          },
        });
        posthog.capture({ distinctId: userId, event: "subscription_activated", properties: { plan: priceType, amount: session.amount_total ? session.amount_total / 100 : null, currency: session.currency } });
      }
      break;
    }

    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      const customerId = sub.customer as string;

      const user = await prisma.user.findUnique({
        where: { stripeCustomerId: customerId },
      });
      if (!user) break;

      if (sub.status === "active") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const periodEnd = (sub as any).current_period_end
          ? new Date((sub as any).current_period_end * 1000)
          : null;
        await prisma.user.update({
          where: { id: user.id },
          data: { plan: "pro", isPremium: true, planExpiresAt: periodEnd },
        });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const customerId = sub.customer as string;

      const user = await prisma.user.findUnique({
        where: { stripeCustomerId: customerId },
      });
      if (!user) break;

      await prisma.user.update({
        where: { id: user.id },
        data: {
          plan: "free",
          isPremium: false,
          stripeSubscriptionId: null,
          planExpiresAt: null,
        },
      });
      getPostHogClient().capture({ distinctId: user.id, event: "subscription_canceled" });
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;

      const user = await prisma.user.findUnique({
        where: { stripeCustomerId: customerId },
      });
      if (!user) break;

      // Don't immediately downgrade — Stripe retries
      console.warn(`Payment failed for user ${user.id}`);
      break;
    }
  }

  return NextResponse.json({ received: true });
}
