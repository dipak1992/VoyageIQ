import type Stripe from "stripe";
import type { CheckoutOrder } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { withAccount, type Tx } from "./core";
import { lockPayment, refundedAmount, revokeUnused } from "./refunds";
import { product, ref, configured } from "./catalog";
import { unpaid } from "./abandon";

type Evidence = {
  id: string;
  kind: string;
  objectId: string;
  occurredAt: Date;
  reference?: string;
  amount?: number;
  currency?: string;
};
type Purchase = {
  id: string;
  sessionId?: string;
  paymentId?: string;
  amount: number;
  currency: string;
  product: string;
  priceId: string;
  credits: number;
  orderId?: string;
};

function record(tx: Tx, event: Evidence, status: string, reason?: string) {
  return tx.commerceEvent.create({ data: { ...event, status, reason } });
}

async function commit(
  userId: string,
  event: Evidence,
  purchase: Purchase,
  order?: CheckoutOrder,
  subscription?: { id: string; version: number; through: Date },
) {
  return withAccount(userId, async (tx) => {
    if (await tx.commerceEvent.findUnique({ where: { id: event.id } })) return;
    const u = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    const previous = await tx.commercialPurchase.findFirst({
      where: {
        OR: [
          { id: purchase.id },
          ...(purchase.sessionId ? [{ sessionId: purchase.sessionId }] : []),
          ...(purchase.paymentId ? [{ paymentId: purchase.paymentId }] : []),
        ],
      },
    });
    if (previous) {
      const same =
        previous.userId === userId &&
        previous.id === purchase.id &&
        previous.orderId === (purchase.orderId ?? null);
      return record(tx, event, same ? "DUPLICATE" : "REVIEW", same ? undefined : "conflicting transaction");
    }
    if (
      order &&
      (order.customerId !== u.stripeCustomerId ||
        (order.subscriptionId && order.subscriptionId !== subscription?.id))
    )
      return record(tx, event, "REVIEW", "account changed");
    if (u.tripCredits < 0) return record(tx, event, "REVIEW", "legacy credit balance");
    if (purchase.paymentId) await lockPayment(tx, purchase.paymentId);
    const prior = await tx.commerceEvent.findMany({
      where: {
        status: "REVERSAL_REVIEW",
        reference: { in: [purchase.id, ...(purchase.paymentId ? [purchase.paymentId] : [])] },
      },
    });
    if (prior.length) {
      const refunded = refundedAmount(prior, purchase.currency);
      if (subscription || refunded === null || refunded > purchase.amount)
        return record(tx, event, "REVIEW", "prior reversal");
    }
    if (subscription) {
      if (subscription.version !== u.billingVersion) throw Error("Refresh subscription");
      if (
        (u.stripeSubscriptionId && u.stripeSubscriptionId !== subscription.id) ||
        (!u.stripeSubscriptionId && (u.isPremium || u.plan === "pro"))
      )
        return record(tx, event, "REVIEW", "overlapping membership");
      await tx.user.update({
        where: { id: userId },
        data: {
          stripeSubscriptionId: subscription.id,
          plan: "pro",
          isPremium: true,
          billingVersion: { increment: 1 },
          planExpiresAt:
            u.planExpiresAt && u.planExpiresAt > subscription.through
              ? u.planExpiresAt
              : subscription.through,
        },
      });
    } else {
      await tx.user.update({ where: { id: userId }, data: { tripCredits: { increment: purchase.credits } } });
    }
    await tx.commercialPurchase.create({ data: { ...purchase, userId, remaining: purchase.credits } });
    if (order)
      await tx.checkoutOrder.update({
        where: { id: order.id },
        data: { status: "FULFILLED", activeSlot: null, subscriptionId: subscription?.id },
      });
    if (prior.length && purchase.paymentId) await revokeUnused(tx, purchase.paymentId, userId);
    return record(tx, event, "FULFILLED");
  });
}

async function checkout(stripe: Stripe, event: Evidence, live: boolean) {
  const session = await stripe.checkout.sessions.retrieve(event.objectId, {
    expand: ["line_items", "payment_intent"],
  });
  const meta = session.metadata;
  const order = meta?.orderId ? await prisma.checkoutOrder.findUnique({ where: { id: meta.orderId } }) : null;
  if (
    !order ||
    !meta ||
    session.id !== event.objectId ||
    session.livemode !== live ||
    meta.userId !== order.userId ||
    meta.priceType !== order.product ||
    !order.customerId ||
    ref(session.customer) !== order.customerId
  )
    return record(prisma, event, "REVIEW", "unlinked checkout");
  if (!order.sessionId) throw Error("Awaiting session binding");
  if (order.sessionId !== session.id) return record(prisma, event, "REVIEW", "session mismatch");
  if (session.status === "expired" ||
      (session.status === "complete" && event.kind === "checkout.session.async_payment_failed" && session.payment_status === "unpaid")) {
    if (!unpaid(session)) return record(prisma, event, "REVIEW", "conflicting payment state");
    const status = session.status === "expired" ? "EXPIRED" : "FAILED";
    return withAccount(order.userId, async (tx) => {
      await tx.checkoutOrder.updateMany({
        where: { id: order.id, status: "OPEN" },
        data: { status, activeSlot: null },
      });
      return record(tx, event, status);
    });
  }
  if (session.status !== "complete" || session.payment_status !== "paid")
    return record(prisma, event, "PENDING");
  const item = product(order.product);
  const line = session.line_items?.data[0];
  const details = session.total_details;
  // Only fixed, undiscounted, single-unit offers are enabled by this checkout.
  if (
    session.mode !== (item.interval ? "subscription" : "payment") ||
    !line ||
    session.line_items?.has_more ||
    session.line_items?.data.length !== 1 ||
    line.quantity !== 1 ||
    line.price?.id !== order.priceId ||
    ref(line.price.product) !== order.providerProduct ||
    line.price.unit_amount !== order.unitAmount ||
    line.price.currency !== order.currency ||
    session.currency !== order.currency ||
    session.amount_subtotal !== order.unitAmount ||
    !session.amount_total ||
    line.amount_total !== session.amount_total ||
    !details ||
    details.amount_discount ||
    details.amount_shipping ||
    ![order.unitAmount, order.unitAmount + details.amount_tax].includes(session.amount_total)
  )
    return record(prisma, event, "REVIEW", "price mismatch");
  if (item.interval) {
    const invoice = ref(session.invoice);
    const sub = ref(session.subscription);
    if (!invoice || !sub) return record(prisma, event, "REVIEW", "missing subscription invoice");
    return paidInvoice(stripe, event, live, invoice, sub, order);
  }
  const pi = session.payment_intent;
  if (
    !pi ||
    typeof pi === "string" ||
    pi.status !== "succeeded" ||
    pi.livemode !== live ||
    pi.amount_received !== session.amount_total ||
    pi.currency !== order.currency ||
    ref(pi.customer) !== order.customerId ||
    pi.metadata.orderId !== order.id
  )
    return record(prisma, event, "REVIEW", "payment mismatch");
  event.reference = pi.id;
  return commit(
    order.userId,
    event,
    {
      id: pi.id,
      paymentId: pi.id,
      sessionId: session.id,
      amount: pi.amount_received,
      currency: pi.currency,
      product: order.product,
      priceId: order.priceId,
      credits: item.credits,
      orderId: order.id,
    },
    order,
  );
}

async function paidInvoice(
  stripe: Stripe,
  event: Evidence,
  live: boolean,
  id: string,
  expectedSub?: string,
  expectedOrder?: CheckoutOrder,
) {
  const invoice = await stripe.invoices.retrieve(id, { expand: ["payments"] });
  const customerId = ref(invoice.customer);
  const subId = ref(invoice.parent?.subscription_details?.subscription);
  const user = customerId ? await prisma.user.findUnique({ where: { stripeCustomerId: customerId } }) : null;
  if (
    !subId ||
    !user ||
    invoice.id !== id ||
    invoice.livemode !== live ||
    (expectedSub && subId !== expectedSub)
  )
    return record(prisma, event, "REVIEW", "invoice association");
  const sub = await stripe.subscriptions.retrieve(subId);
  const order = sub.metadata.orderId
    ? await prisma.checkoutOrder.findUnique({ where: { id: sub.metadata.orderId } })
    : null;
  const plan = sub.items.data[0];
  const line = invoice.lines.data[0];
  const price = plan?.price;
  if (
    (expectedOrder && order?.id !== expectedOrder.id) ||
    sub.id !== subId ||
    sub.livemode !== live ||
    ref(sub.customer) !== customerId ||
    !plan ||
    sub.items.has_more ||
    sub.items.data.length !== 1 ||
    plan.quantity !== 1 ||
    !price ||
    !line ||
    invoice.lines.data.length !== 1 ||
    invoice.lines.has_more ||
    line.quantity !== 1 ||
    ref(line.pricing?.price_details?.price) !== price.id ||
    invoice.currency !== "usd" ||
    invoice.status !== "paid" ||
    invoice.amount_paid <= 0 ||
    invoice.amount_paid !== invoice.total ||
    invoice.subtotal !== price.unit_amount ||
    invoice.total_discount_amounts?.length ||
    !["active", "trialing"].includes(sub.status)
  )
    return record(prisma, event, "REVIEW", "subscription terms");
  const key = order?.product ?? (price.recurring?.interval === "year" ? "pro_yearly" : "pro_monthly");
  if (
    !product(key).interval ||
    product(key).interval !== price.recurring?.interval ||
    (order
      ? order.customerId !== customerId ||
        order.userId !== user.id ||
        order.priceId !== price.id ||
        order.providerProduct !== ref(price.product) ||
        order.unitAmount !== price.unit_amount ||
        sub.metadata.userId !== user.id ||
        sub.metadata.priceType !== key
      : user.stripeSubscriptionId !== subId || configured(key).price !== price.id)
  )
    return record(prisma, event, "REVIEW", "unlinked subscription");
  if (order && !order.subscriptionId && invoice.billing_reason !== "subscription_create")
    return record(prisma, event, "REVIEW", "unlinked recurring payment");
  const initial = invoice.billing_reason === "subscription_create";
  if (order && !order.sessionId) throw Error("Awaiting checkout");
  if (order && !expectedOrder && initial) {
    const session = await stripe.checkout.sessions.retrieve(order.sessionId!);
    if (
      ref(session.subscription) !== subId ||
      ref(session.invoice) !== id ||
      session.payment_status !== "paid" ||
      session.status !== "complete" ||
      session.mode !== "subscription" ||
      session.metadata?.orderId !== order.id ||
      session.amount_total !== invoice.amount_paid ||
      session.currency !== invoice.currency ||
      session.metadata.userId !== user.id ||
      session.metadata.priceType !== key ||
      ref(session.customer) !== customerId ||
      session.livemode !== live
    )
      return record(prisma, event, "REVIEW", "invoice checkout");
  }
  const paymentId = ref(invoice.payments?.data.find((p) => p.status === "paid")?.payment.payment_intent);
  event.reference = id;
  return commit(
    user.id,
    event,
    {
      id,
      paymentId,
      sessionId: initial ? (order?.sessionId ?? undefined) : undefined,
      amount: invoice.amount_paid,
      currency: invoice.currency,
      product: key,
      priceId: price.id,
      credits: 0,
      orderId: order?.id,
    },
    order ?? undefined,
    {
      id: subId,
      version: user.billingVersion,
      through: new Date(Math.min(plan.current_period_end, line.period.end) * 1000),
    },
  );
}

async function lifecycle(stripe: Stripe, event: Evidence, live: boolean) {
  const user = await prisma.user.findFirst({ where: { stripeSubscriptionId: event.objectId } });
  if (!user) return record(prisma, event, "UNLINKED");
  const sub = await stripe.subscriptions.retrieve(event.objectId);
  if (sub.livemode !== live || sub.id !== event.objectId || ref(sub.customer) !== user.stripeCustomerId)
    return record(prisma, event, "REVIEW", "subscription identity");
  return withAccount(user.id, async (tx) => {
    if (user.tripCredits < 0) return record(tx, event, "REVIEW", "legacy credit balance");
    // Only a paid invoice extends access. A failed retry does not remove paid time.
    if (["canceled", "incomplete_expired", "unpaid"].includes(sub.status)) {
      await tx.user.update({
        where: { id: user.id, billingVersion: user.billingVersion, stripeSubscriptionId: sub.id },
        data: {
          stripeSubscriptionId: null,
          billingVersion: { increment: 1 },
          ...(user.plan === "pro" ? { plan: "free", isPremium: false, planExpiresAt: null } : {}),
        },
      });
    }
    return record(tx, event, "OBSERVED", sub.status);
  });
}

export async function fulfill(stripe: Stripe, signed: Stripe.Event) {
  if (await prisma.commerceEvent.findUnique({ where: { id: signed.id } })) return;
  const obj = signed.data.object;
  if (!("id" in obj) || !obj.id) return;
  const event: Evidence = {
    id: signed.id,
    kind: signed.type,
    objectId: obj.id,
    occurredAt: new Date(signed.created * 1000),
  };
  try {
    if (event.kind.startsWith("checkout.session.")) return await checkout(stripe, event, signed.livemode);
    if (event.kind === "invoice.paid" || event.kind === "invoice.payment_succeeded")
      return await paidInvoice(stripe, event, signed.livemode, obj.id);
    if (event.kind === "invoice.payment_failed")
      return await record(prisma, { ...event, reference: obj.id }, "FAILED");
    if (["customer.subscription.updated", "customer.subscription.deleted"].includes(event.kind))
      return await lifecycle(stripe, event, signed.livemode);
    if (
      event.kind === "charge.refunded" ||
      /^(charge\.dispute\.|refund\.|charge\.refund\.)/.test(event.kind)
    ) {
      const change = obj as Stripe.Charge | Stripe.Refund | Stripe.Dispute;
      const paymentId = ref(change.payment_intent);
      const evidence = {
        ...event, reference: paymentId,
        amount: "amount_refunded" in change ? change.amount_refunded : change.amount,
        currency: change.currency,
      };
      if (!paymentId || ("livemode" in change && change.livemode !== signed.livemode))
        return record(prisma, evidence, "REVIEW", "unverified reversal");
      const purchase = await prisma.commercialPurchase.findUnique({ where: { paymentId } });
      if (!purchase) {
        return await prisma.$transaction(async tx => {
          await lockPayment(tx, paymentId);
          // A purchase committed between reads. Let the provider retry under the account lock.
          if (await tx.commercialPurchase.findUnique({ where: { paymentId } })) throw Error("Retry settlement");
          return record(tx, evidence, "REVERSAL_REVIEW", change.status ?? undefined);
        });
      }
      return await withAccount(purchase.userId, async tx => {
        await record(tx, evidence, "REVERSAL_REVIEW", change.status ?? undefined);
        if (event.kind.startsWith("refund.") || event.kind.startsWith("charge.refund."))
          await revokeUnused(tx, paymentId, purchase.userId);
      });
    }
  } catch (e) {
    if (await prisma.commerceEvent.findUnique({ where: { id: signed.id } })) return;
    throw e;
  }
}
