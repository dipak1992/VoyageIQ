import { environment } from "@/lib/environment";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { hasActivePremiumAccess } from "@/lib/entitlements";
import { Conflict, failure, withAccount } from "@/lib/commerce/core";
import { boundSession, expireUnpaid, unpaid } from "@/lib/commerce/abandon";
import { creditReview } from "@/lib/trip-limits";
import { configured, introEligible, verifyPrice } from "@/lib/commerce/catalog";

async function identity(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  return token ? verifyToken(token) : null;
}

export async function GET(req: NextRequest) {
  const user = await identity(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("order");
  const order = id
    ? await prisma.checkoutOrder.findFirst({
        where: { id, userId: user.id },
        select: { status: true, product: true },
      })
    : null;
  return NextResponse.json(
    { order, introEligible: await introEligible(prisma, user.id) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: NextRequest) {
  const user = await identity(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const env=environment();
    if (env.staging || (env.production && (!env.provider || process.env.SNAP_GENERATE==="off"))) throw new Conflict("Payments are disabled. No checkout started.", 503);
    const { priceType, shown } = await req.json().catch(() => ({}));
    const stripe = getStripe();
    const userId = user.id;
    const base = new URL(environment().origin).origin;
    const balance = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { tripCredits: true } });
    if (balance.tripCredits < 0) throw new Conflict(creditReview);
    const pending = await prisma.checkoutOrder.findUnique({ where: { activeSlot: userId } });
    const active = pending?.sessionId ? await boundSession(stripe, pending) : null;
    if (pending && active?.status === "complete") return NextResponse.json({ order: pending.id });
    if (priceType==="premium_trip") {
      if (pending?.product==="premium_trip") return NextResponse.json({order:pending.id});
      throw new Conflict("This offer has ended. Existing purchases are unchanged.",410);
    }
    const item = configured(priceType);
    // The integrated UI binds its selection to what was shown. Older clients
    // still use the original priceType contract, with the same server checks.
    const price = verifyPrice(priceType, await stripe.prices.retrieve(item.price));
    if (shown !== undefined && (shown?.amount !== price.unitAmount || shown.currency !== "USD" ||
        shown.every !== (item.interval ?? "once") || shown.trips !== (item.interval ? null : item.credits)))
      throw new Conflict("Price changed. Review the current price before continuing.");
    // Recheck a stale single-trip link against the verified alternatives before creating an order.
    if ((priceType==="first_trip" || priceType==="per_trip") && await introEligible(prisma,userId)) {
      const alternate = priceType==="per_trip"?"first_trip":"per_trip";
      let other;
      try { other=verifyPrice(alternate,await stripe.prices.retrieve(configured(alternate).price)); }
      catch { /* As in the catalog, unavailable products are never offered. */ }
      if (other && other.unitAmount<price.unitAmount)
        throw new Conflict("A lower price is available. Review your planning options.");
    }
    let closing = null;
    if (pending && active) {
      if (
        pending.product === priceType &&
        pending.priceId === item.price &&
        pending.unitAmount === price.unitAmount && pending.currency === price.currency &&
        pending.providerProduct === price.providerProduct &&
        active.status === "open" &&
        active.url
      ) {
        if (!unpaid(active)) return NextResponse.json({ order: pending.id });
        if (priceType === "first_trip" && !(await introEligible(prisma, userId)))
          throw new Conflict("First-trip eligibility changed. Review your account.", 403);
        return NextResponse.json({ url: active.url, orderId: pending.id });
      } else {
        closing = { pending, active };
      }
    }
    if (closing) {
      if (priceType === "first_trip" && !(await introEligible(prisma, userId)))
        throw new Conflict("First-trip eligibility could not be confirmed.", 403);
      await expireUnpaid(stripe, closing.pending, closing.active);
    }
    const order = await withAccount(userId, async (tx) => {
      if (closing) {
        const previous = await tx.checkoutOrder.findUniqueOrThrow({ where: { id: closing.pending.id } });
        if (previous.status === "OPEN" && previous.activeSlot === userId && previous.sessionId === closing.active.id) {
          await tx.checkoutOrder.update({
            where: { id: previous.id, status: "OPEN", activeSlot: userId },
            data: { status: "EXPIRED", activeSlot: null },
          });
        } else if (previous.status !== "EXPIRED") {
          throw new Conflict("Checkout changed. Check your account before paying again.");
        }
      }
      const prior = await tx.checkoutOrder.findUnique({ where: { activeSlot: userId } });
      if (prior) {
        if (prior.product !== priceType || prior.priceId !== price.priceId || prior.status !== "OPEN" ||
            prior.unitAmount !== price.unitAmount || prior.currency !== price.currency ||
            prior.providerProduct !== price.providerProduct)
          throw new Conflict("A checkout is already in progress. Check your account first.");
        return prior;
      }
      const account = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (item.interval && (hasActivePremiumAccess(account) || account.stripeSubscriptionId))
        throw new Conflict("Review your existing subscription in billing.");
      if (priceType === "first_trip" && !(await introEligible(tx, userId)))
        throw new Conflict("First-trip eligibility could not be confirmed.", 403);
      return tx.checkoutOrder.create({
        data: {
          userId,
          activeSlot: userId,
          product: priceType,
          customerId: account.stripeCustomerId,
          ...price,
        },
      });
    });
    // Do not reissue an ambiguous create after Stripe's idempotency window.
    if (Date.now() - order.createdAt.getTime() >= 24 * 3600000)
      throw new Conflict("Checkout needs reconciliation.");
    let customer = order.customerId;
    if (!customer) {
      const account = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, name: true },
      });
      const created = await stripe.customers.create(
        { email: account.email, name: account.name ?? undefined, metadata: { userId } },
        { idempotencyKey: "customer-" + order.id },
      );
      customer = created.id;
      await withAccount(userId, async (tx) => {
        const current = await tx.user.findUniqueOrThrow({ where: { id: userId } });
        if (current.stripeCustomerId && current.stripeCustomerId !== created.id)
          throw new Conflict("Customer changed");
        await tx.user.update({ where: { id: userId }, data: { stripeCustomerId: created.id } });
        await tx.checkoutOrder.update({ where: { id: order.id }, data: { customerId: created.id } });
      });
    }
    const metadata = { userId, priceType, orderId: order.id };
    const session = await stripe.checkout.sessions.create(
      {
        customer,
        mode: item.interval ? "subscription" : "payment",
        line_items: [{ price: order.priceId, quantity: 1 }],
        metadata,
        ...(item.interval ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
        success_url: `${base}/pricing?order=${order.id}`,
        cancel_url: `${base}/pricing?canceled=true`,
      },
      { idempotencyKey: "checkout-" + order.id },
    );
    await prisma.checkoutOrder.update({ where: { id: order.id }, data: { sessionId: session.id } });
    if (!session.url) throw new Conflict("No checkout link is available. Please retry.");
    return NextResponse.json({ url: session.url, orderId: order.id });
  } catch (e) {
    return e instanceof Conflict
      ? failure(e)
      : NextResponse.json(
          { error: "Could not confirm checkout. Retry to resume the same session." },
          { status: 503 },
        );
  }
}
