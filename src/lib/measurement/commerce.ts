import type { Tx } from "@/lib/commerce/core";
import { products } from "./contract";

// Execute only on an isolated, consistent, read-only snapshot. No export of row identifiers.
// A purchase cohort is selected by fulfillment time, with later refund evidence through cutoff.
export async function commerceSummary(tx: Tx, from: Date, to: Date, cutoff: Date) {
  if (!(from < to && to <= cutoff)) throw Error("Invalid measurement window");
  const purchases = await tx.commercialPurchase.findMany({
    where: { createdAt: { gte: from, lt: to } },
    select: {
      id: true,
      userId: true,
      paymentId: true,
      product: true,
      amount: true,
      currency: true,
      credits: true,
      series: { select: { id: true } },
    },
  });
  const refs = purchases.flatMap((p) => (p.paymentId ? [p.id, p.paymentId] : [p.id]));
  const changes = await tx.commerceEvent.findMany({
    where: { status: "REVERSAL_REVIEW", reference: { in: refs }, recordedAt: { lt: cutoff } },
    orderBy: [{ occurredAt: "asc" }, { recordedAt: "asc" }],
    select: { objectId: true, reference: true, reason: true, kind: true, currency: true, amount: true },
  });
  const review = await tx.commerceEvent.count({
    where: { status: { in: ["REVIEW", "REVERSAL_REVIEW"] }, recordedAt: { gte: from, lt: cutoff } },
  });
  const operations = await tx.tripOperation.findMany({
    where: {
      createdAt: { lt: cutoff },
      seriesId: { in: purchases.flatMap((p) => p.series.map((s) => s.id)) },
    },
    select: { seriesId: true, benefit: true, action: true },
  });
  const totals = new Map<
    string,
    {
      product: string;
      currency: string;
      purchases: number;
      grossMinor: number;
      refunds: number;
      refundedMinor: number;
      affectedPurchases: number;
      unresolved: number;
      grantedCredits: number;
      generated: number;
      includedChanges: number;
    }
  >();
  let invalid = 0;
  for (const p of purchases) {
    if (!products.some((key) => key === p.product) || p.currency !== "usd") {
      invalid++;
      continue;
    }
    const total = totals.get(p.product) ?? {
      product: p.product,
      currency: p.currency,
      purchases: 0,
      grossMinor: 0,
      refunds: 0,
      refundedMinor: 0,
      affectedPurchases: 0,
      unresolved: 0,
      grantedCredits: 0,
      generated: 0,
      includedChanges: 0,
    };
    total.purchases++;
    total.grossMinor += p.amount;
    total.grantedCredits += p.credits;
    const linked = operations.filter((op) => p.series.some((s) => s.id === op.seriesId));
    total.generated += linked.filter((op) => op.action === "generate" && op.benefit === "credit").length;
    total.includedChanges += linked.filter((op) => op.benefit === "included").length;
    const events = changes.filter(
      (e) => e.reference === p.id || (!!p.paymentId && e.reference === p.paymentId),
    );
    const refunds = new Map<string, (typeof changes)[number]>();
    let unresolved = false,
      cumulative = 0;
    for (const e of events) {
      if (e.kind === "charge.refunded") cumulative = Math.max(cumulative, e.amount ?? 0);
      else if (e.kind.startsWith("refund.") || e.kind.startsWith("charge.refund.")) {
        const old = refunds.get(e.objectId);
        if (old?.reason === "succeeded") {
          if (e.reason === "succeeded" && (e.amount !== old.amount || e.currency !== old.currency))
            unresolved = true;
        } else refunds.set(e.objectId, e);
      } else unresolved = true;
    }
    let sum = 0,
      count = 0;
    for (const e of refunds.values()) {
      if (["failed", "canceled"].includes(e.reason ?? "")) continue;
      if (e.reason !== "succeeded" || e.currency !== p.currency || !e.amount || e.amount < 0) {
        unresolved = true;
        continue;
      }
      sum += e.amount;
      count++;
    }
    if (sum > p.amount) {
      unresolved = true;
      sum = 0;
      count = 0;
    }
    if (cumulative > sum) unresolved = true;
    if (unresolved) total.unresolved++;
    total.refunds += count;
    total.refundedMinor += sum;
    if (sum) total.affectedPurchases++;
    totals.set(p.product, total);
  }
  return {
    uniquePayers: new Set(purchases.map((p) => p.userId)).size,
    reviewNotices: review,
    invalid,
    products: [...totals.values()].map((row) => ({
      ...row,
      lessConfirmedRefundsMinor: row.unresolved ? null : row.grossMinor - row.refundedMinor,
    })),
    // Fees, disputes, tax, missing events and settlement coverage require provider reconciliation.
    netCollectedMinor: null,
  };
}
