import type { CommercialPurchase } from "@/generated/prisma/client";
import type { Tx } from "./core";

// Server-only. Read from a consistent snapshot. No links or balances are inferred or changed.
export async function reconcile(tx: Tx, userId: string) {
  const account = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      tripCredits: true,
      stripeSubscriptionId: true,
      orders: { select: { id: true, subscriptionId: true, status: true, createdAt: true } },
      purchases: { include: { series: { select: { id: true, userId: true, revokedAt: true } } } },
      operations: { select: { seriesId: true, benefit: true, resultId: true, action: true } },
      trips: { select: { id: true, seriesId: true } },
    },
  });
  const purchases = account.purchases;
  const refs = purchases.flatMap((p) => [p.id, ...(p.paymentId ? [p.paymentId] : [])]);
  const events = await tx.commerceEvent.findMany({
    where: { reference: { in: refs } },
    select: { reference: true, status: true, kind: true, reason: true },
    orderBy: { occurredAt: "asc" },
  });
  const linked = purchases.reduce((sum, p) => sum + p.remaining, 0);
  const ids = new Set(account.trips.map((t) => t.id));
  const grants = new Set(purchases.flatMap((p) => p.series.map((s) => s.id)));
  const revoked = (id: string) => Number(events.find(event =>
    event.reference === id && event.status === "UNUSED_REVOKED")?.reason ?? 0);
  return {
    linkedRemaining: linked,
    unallocatedOrDiscrepancy: account.tripCredits - linked,
    purchases: purchases.map((p) => ({
      reference: p.id,
      product: p.product,
      credits: p.credits,
      remaining: p.remaining,
      revokedUnused: revoked(p.id),
      series: p.series.map((s) => s.id),
      mismatch:
        p.credits - p.remaining - revoked(p.id) !== p.series.length ||
        p.series.some(
          (s) =>
            s.userId !== userId ||
            !account.operations.some((op) => op.seriesId === s.id && op.benefit === "credit"),
        ),
      receipts: events.filter((e) => e.reference === p.id || e.reference === p.paymentId),
    })),
    ambiguousTrips: account.trips.filter((t) => !t.seriesId).map((t) => t.id),
    unlinkedCreditsUsed: account.operations.filter(
      (op) => op.benefit === "credit" && !grants.has(op.seriesId),
    ).length,
    deletedOrMissingResults: account.operations.filter((op) => !ids.has(op.resultId)).length,
    unmatchedSubscription:
      !!account.stripeSubscriptionId &&
      !account.orders.some((o) => o.subscriptionId === account.stripeSubscriptionId),
    incompleteOrders: account.orders.filter(
      (o) => o.status === "OPEN" || (o.status === "FULFILLED" && !purchases.some((p) => p.orderId === o.id)),
    ),
    // Same product, price and amount may be legitimate repeat purchases. Never merge on this evidence.
    repeatCandidates: purchases
      .filter((p, i) =>
        purchases
          .slice(0, i)
          .some(
            (q) =>
              p.priceId === q.priceId &&
              p.product === q.product &&
              p.amount === q.amount &&
              p.currency === q.currency,
          ),
      )
      .map((p) => p.id),
  };
}

// One fact per committed purchase row, never emitted by a redirect or webhook delivery.
// The consumer must checkpoint transaction IDs privately and honor consent before export.
export function purchaseFact(row: Pick<CommercialPurchase, "product" | "credits" | "amount" | "currency">) {
  return {
    event: "purchase_fulfilled",
    product: row.product,
    credits: row.credits,
    amountMinor: row.amount,
    currency: row.currency,
  };
}
