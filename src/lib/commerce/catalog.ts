import { PRICES, PRODUCT_IDS } from "@/lib/stripe";
import type Stripe from "stripe";
import type { PriceList, PriceView, ProductKey } from "@/experience/contracts";
import { Conflict, type Tx } from "./core";
import { hasActivePremiumAccess } from "@/lib/entitlements";

const catalog = {
  per_trip: { price: PRICES.PER_TRIP, credits: 1, interval: null },
  first_trip: { price: PRICES.FIRST_TRIP, credits: 1, interval: null },
  premium_trip: { price: PRICES.PREMIUM_TRIP, credits: 1, interval: null },
  trip_pack: { price: PRICES.TRIP_PACK, credits: 3, interval: null },
  pro_monthly: { price: PRICES.PRO_MONTHLY, credits: 0, interval: "month" },
  pro_yearly: { price: PRICES.PRO_YEARLY, credits: 0, interval: "year" },
} as const;

export function product(key: unknown) {
  if (typeof key !== "string" || !Object.hasOwn(catalog, key)) throw new Conflict("Invalid product", 400);
  return catalog[key as keyof typeof catalog];
}

export function configured(key: string) {
  const item = product(key);
  if (!item.price || Object.values(catalog).filter((p) => p.price === item.price).length !== 1) {
    throw new Conflict("This price is unavailable. No checkout started.", 503);
  }
  return item;
}

export function ref(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id;
}

export function verifyPrice(key: string, price: Stripe.Price) {
  const item = configured(key);
  if (
    !price.active ||
    (PRODUCT_IDS && ref(price.product) !== PRODUCT_IDS[key.toUpperCase()]) ||
    price.id !== item.price ||
    price.currency !== "usd" ||
    !price.unit_amount ||
    price.unit_amount <= 0 ||
    !Number.isSafeInteger(price.unit_amount) ||
    !ref(price.product) ||
    price.billing_scheme !== "per_unit" ||
    price.transform_quantity ||
    (item.interval
      ? price.recurring?.interval !== item.interval ||
        price.recurring.interval_count !== 1 ||
        price.recurring.usage_type !== "licensed"
      : !!price.recurring)
  ) {
    throw new Conflict("Price details need verification. No checkout started.", 503);
  }
  return {
    providerProduct: ref(price.product)!,
    priceId: price.id,
    unitAmount: price.unit_amount,
    currency: price.currency,
  };
}

/** The same catalog and verification are used on both sides of selection. */
export function displayPrice(key: ProductKey, price: Stripe.Price): PriceView {
  const approved = verifyPrice(key, price);
  const item = product(key);
  return {
    amount: approved.unitAmount, currency: "USD", every: item.interval ?? "once",
    trips: item.interval ? null : item.credits,
  };
}

export async function offers(stripe: Stripe, intro: boolean, hasPlan: boolean): Promise<PriceList> {
  const items: Partial<Record<ProductKey, PriceView>> = {};
  await Promise.all((Object.keys(catalog) as ProductKey[]).map(async key => {
    // Premium remains valid for receipts, pending sessions and historical webhooks only.
    if (key === "premium_trip" || (!intro && key==="first_trip") || (hasPlan && product(key).interval)) return;
    try {
      const price = await stripe.prices.retrieve(configured(key).price);
      items[key] = displayPrice(key, price);
    } catch {
      // A failed or inconsistent price excludes that product alone.
    }
  }));
  if (items.per_trip && items.first_trip) {
    if(items.first_trip.amount<=items.per_trip.amount) delete items.per_trip;
    else delete items.first_trip;
  }
  return Object.keys(items).length ? { state: "ready", items } : { state: "unavailable" };
}

export async function introEligible(tx: Tx, userId: string) {
  const u = await tx.user.findUnique({
    where: { id: userId },
    select: {
      plan: true,
      isPremium: true,
      monthlyTripsUsed: true,
      tripCredits: true,
      stripeSubscriptionId: true,
      stripeCustomerId: true,
      // A saved guest check (including corrections and Undo) is not a plan.
      _count: { select: {
        trips: { where: { OR: [
          { seriesId: null }, { NOT: { seriesId: { startsWith: "check-" } } },
        ] } },
        purchases: true,
        operations: { where: { NOT: {
          seriesId: { startsWith: "check-" }, benefit: { in: ["check", "correction", "history"] },
        } } },
      } },
    },
  });
  if (
    !u ||
    u.plan !== "free" ||
    u.tripCredits ||
    u.monthlyTripsUsed ||
    u.stripeSubscriptionId ||
    hasActivePremiumAccess(u) ||
    Object.values(u._count).some(Boolean)
  )
    return false;
  // A legacy provider customer with no local history needs reconciliation.
  return (
    !u.stripeCustomerId ||
    !!(await tx.checkoutOrder.findFirst({
      where: {
        userId,
        customerId: u.stripeCustomerId,
        product: "first_trip",
        status: { in: ["OPEN", "EXPIRED", "FAILED"] },
      },
      select: { id: true },
    }))
  );
}
