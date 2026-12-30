import type { Tx } from "./core";

// Serialize a refund arriving just before its purchase becomes visible. Hold the
// payment lock only during the local ledger transaction, never across provider I/O.
export async function lockPayment(tx: Tx, paymentId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${paymentId}, 0))`;
}

type Notice = {
  kind: string;
  reason: string | null;
  objectId: string;
  amount: number | null;
  currency: string | null;
};

// Distinct successful refund objects, never webhook counts. A cumulative charge
// supports reconciliation but is not itself a refund object.
export function refundedAmount(notices: Notice[], currency: string) {
  const successful = new Map<string, number>();
  const unresolved = new Set<string>();
  let cumulative = 0;
  for (const notice of notices) {
    if (notice.currency !== currency || !notice.amount || notice.amount < 0) return null;
    if (notice.kind === "charge.refunded") {
      cumulative = Math.max(cumulative, notice.amount);
      continue;
    }
    if (!["refund.created", "refund.updated", "charge.refund.updated"].includes(notice.kind)) return null;
    if (notice.reason !== "succeeded") {
      unresolved.add(notice.objectId);
      continue;
    }
    const old = successful.get(notice.objectId);
    if (old && old !== notice.amount) return null;
    successful.set(notice.objectId, notice.amount);
  }
  const sum = [...successful.values()].reduce((total, value) => total + value, 0);
  if (cumulative > sum || [...unresolved].some(id => !successful.has(id))) return null;
  return sum;
}

// Caller holds the account lock shared with credit consumption. Preserve existing
// itinerary grants and any promotional or legacy balance without a purchase link.
export async function revokeUnused(tx: Tx, paymentId: string, userId: string) {
  const purchase = await tx.commercialPurchase.findUnique({
    where: { paymentId },
    include: { order: true, series: { select: { userId: true } } },
  });
  if (!purchase || purchase.userId !== userId || purchase.id !== paymentId ||
      !purchase.remaining || purchase.credits - purchase.remaining !== purchase.series.length ||
      purchase.series.some(series => series.userId !== userId)) return;
  const order = purchase.order;
  if (!order || order.status !== "FULFILLED" || order.userId !== userId || !order.sessionId ||
      order.sessionId !== purchase.sessionId || order.product !== purchase.product ||
      order.priceId !== purchase.priceId || order.currency !== purchase.currency) return;
  const notices = await tx.commerceEvent.findMany({
    where: { reference: paymentId, status: "REVERSAL_REVIEW" },
  });
  if (refundedAmount(notices, purchase.currency) !== purchase.amount) return;
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  const linked = await tx.commercialPurchase.aggregate({
    where: { userId }, _sum: { remaining: true },
  });
  if (!order.customerId || user.stripeCustomerId !== order.customerId ||
      user.tripCredits < (linked._sum.remaining ?? 0)) return;

  await tx.commercialPurchase.update({
    where: { id: purchase.id, remaining: purchase.remaining }, data: { remaining: 0 },
  });
  await tx.user.update({
    where: { id: userId, tripCredits: { gte: purchase.remaining } },
    data: { tripCredits: { decrement: purchase.remaining } },
  });
  await tx.commerceEvent.create({
    data: {
      id: "unused-refund-" + paymentId, objectId: paymentId, reference: paymentId,
      status: "UNUSED_REVOKED", kind: "benefit.refunded", occurredAt: new Date(),
      reason: String(purchase.remaining),
    },
  });
}
