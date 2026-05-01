import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import type Stripe from "stripe";
import { getPostHogClient } from "@/lib/posthog-server";
import { sendCheckoutConfirmationEmail, notifyAdminCheckout } from "@/lib/email";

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
      const amountPaid = session.amount_total ? session.amount_total / 100 : 0;

      // Fetch user for email
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true },
      });

      if (priceType === "per_trip" || priceType === "first_trip" || priceType === "trip_pack" || priceType === "premium_trip") {
        const creditIncrement = priceType === "trip_pack" ? 3 : 1;
        await prisma.user.update({
          where: { id: userId },
          data: { tripCredits: { increment: creditIncrement } },
        });
        posthog.capture({ distinctId: userId, event: "trip_credit_purchased", properties: { amount: amountPaid, currency: session.currency, priceType, credits: creditIncrement } });
        if (user) {
          sendCheckoutConfirmationEmail(user.email, user.name || "Traveler", "per_trip", amountPaid);
          notifyAdminCheckout(user.email, user.name || "Traveler", priceType === "first_trip" ? "First Trip Credit" : priceType === "trip_pack" ? "3 Trip Pack" : priceType === "premium_trip" ? "Premium Trip" : "Per Trip Credit", amountPaid);
        }
      } else if (priceType === "pro_monthly" || priceType === "pro_yearly") {
        const subId = session.subscription as string;
        const subscription = subId ? await stripe.subscriptions.retrieve(subId).catch(() => null) : null;
        const subscriptionWithPeriod = subscription as (Stripe.Subscription & { current_period_end?: number }) | null;
        const periodEnd = subscriptionWithPeriod?.current_period_end
          ? new Date(subscriptionWithPeriod.current_period_end * 1000)
          : null;
        await prisma.user.update({
          where: { id: userId },
          data: {
            plan: "pro",
            isPremium: true,
            stripeSubscriptionId: subId,
            stripeCustomerId: typeof session.customer === "string" ? session.customer : undefined,
            planExpiresAt: periodEnd,
          },
        });
        posthog.capture({ distinctId: userId, event: "subscription_activated", properties: { plan: priceType, amount: amountPaid, currency: session.currency } });
        if (user) {
          sendCheckoutConfirmationEmail(user.email, user.name || "Traveler", priceType as "pro_monthly" | "pro_yearly", amountPaid);
          notifyAdminCheckout(user.email, user.name || "Traveler", priceType, amountPaid);
        }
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

      if (sub.status === "active" || sub.status === "trialing") {
        const subscriptionWithPeriod = sub as Stripe.Subscription & { current_period_end?: number };
        const periodEnd = subscriptionWithPeriod.current_period_end
          ? new Date(subscriptionWithPeriod.current_period_end * 1000)
          : null;
        await prisma.user.update({
          where: { id: user.id },
          data: { plan: "pro", isPremium: true, planExpiresAt: periodEnd },
        });
      } else if (sub.status === "canceled" || sub.status === "unpaid" || sub.status === "incomplete_expired") {
        await prisma.user.update({
          where: { id: user.id },
          data: { plan: "free", isPremium: false, planExpiresAt: null, stripeSubscriptionId: null },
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
