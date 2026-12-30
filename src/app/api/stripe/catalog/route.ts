import type Stripe from "stripe";
import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { environment } from "@/lib/environment";
import { rateLimit } from "@/lib/rate-limit";
import { checkTripAccess, creditReview } from "@/lib/trip-limits";
import { boundSession, unpaid } from "@/lib/commerce/abandon";
import { displayPrice, introEligible, offers, product, ref } from "@/lib/commerce/catalog";
import type { AccessView, CommercialView, ProductKey } from "@/experience/contracts";
import type { CheckoutOrder } from "@/generated/prisma/client";

const headers = { "Cache-Control": "private, no-store" };
const date = (seconds: number) => new Date(seconds * 1000).toLocaleDateString("en-US", {
  month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
});

async function subscription(stripe: Stripe, id: string, customer: string): Promise<AccessView> {
  const sub = await stripe.subscriptions.retrieve(id);
  const line = sub.items.data[0];
  if (sub.id !== id || ref(sub.customer) !== customer || sub.status !== "active" ||
      sub.items.has_more || sub.items.data.length !== 1 || line?.quantity !== 1 ||
      !line.current_period_end || line.current_period_end * 1000 <= Date.now())
    throw Error("Subscription unverified");
  const key = line.price.recurring?.interval === "year" ? "pro_yearly" : "pro_monthly";
  const price = displayPrice(key, line.price);
  if (sub.cancel_at_period_end || sub.cancel_at)
    return { kind: "subscription", product: key, ends: date(sub.cancel_at || line.current_period_end) };
  if (sub.pause_collection || sub.schedule || sub.pending_update || sub.discounts?.length || line.discounts?.length)
    return { kind: "subscription", product: key };
  return { kind: "subscription", product: key, price, renews: date(line.current_period_end) };
}

// A return URL or OPEN order alone never proves cancellation or a card decline.
async function pending(stripe: Stripe | undefined, order: CheckoutOrder, canceled: boolean) {
  if (!stripe || !order.sessionId) return "unverified";
  try {
    const session = await boundSession(stripe, order);
    if (!unpaid(session)) return "pending";
    if (session.status === "expired") return "canceled";
    if (session.status !== "open") return "pending";
    const intent = session.payment_intent;
    if (intent && typeof intent !== "string" && intent.status === "requires_payment_method" &&
        intent.last_payment_error?.code === "card_declined") return "declined";
    return canceled ? "canceled" : undefined;
  } catch {
    return "unverified";
  }
}

async function catalog(req: NextRequest): Promise<CommercialView> {
  const token = req.cookies.get("token")?.value;
  const user = token ? await verifyToken(token) : null;
  if (token && !user) throw Error("Session unavailable");
  const env = environment();
  const orderId = req.nextUrl.searchParams.get("order");
  const canceled = req.nextUrl.searchParams.get("canceled") === "true";
  const stripe = env.payment && !env.staging ? getStripe() : undefined;
  const data: CommercialView = {
    disabled: !stripe || (env.production && (!env.provider || process.env.SNAP_GENERATE==="off")), paused: false, manage: false,
    prices: { state: "unavailable" },
  };
  let intro = false;
  let hasPlan = false;
  if (user) {
    const userId = user.id;
    const [account, access, order, active] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: userId }, select: { stripeCustomerId: true, stripeSubscriptionId: true },
      }),
      checkTripAccess(userId),
      orderId ? prisma.checkoutOrder.findFirst({
        where: { id: orderId, userId }, select: { status: true, product: true },
      }) : null,
      prisma.checkoutOrder.findFirst({ where: { userId, activeSlot: userId } }),
    ]);
    data.manage = !!(stripe && account.stripeCustomerId);
    hasPlan = !!account.stripeSubscriptionId || access.isPremium;
    if (access.tripCredits < 0) {
      data.review = creditReview;
      data.paused = true;
    } else {
      data.credits = access.tripCredits;
      if (access.isPremium) {
        data.access = { kind: "subscription" };
        if (stripe && account.stripeSubscriptionId && account.stripeCustomerId)
          data.access = await subscription(stripe, account.stripeSubscriptionId, account.stripeCustomerId)
            .catch(() => ({ kind: "subscription" as const }));
      } else {
        data.access = { kind: "free", used: access.tripsUsed, limit: access.tripsLimit! };
      }
    }
    if (orderId) {
      data.status = order?.status === "FULFILLED" ? "confirmed" :
        order?.status === "EXPIRED" ? "canceled" : order?.status === "FAILED" ? "failed" :
        order?.status === "OPEN" ? "pending" : "unverified";
      if (data.status === "pending" && order) {
        product(order.product);
        data.pendingProduct = order.product as ProductKey;
      }
    }
    if (active) {
      const state = await pending(stripe, active, canceled);
      if (active.product==="premium_trip" && !active.sessionId)
        data.review ??= "An earlier purchase needs review. Check billing or contact support before paying again.";
      if (!orderId || state === "pending" || state === "unverified" ||
          (state && active.id === orderId && order?.status === "OPEN"))
        data.status = state;
      if (active.product==="premium_trip" && !state) {
        data.review ??= "This earlier offer ended. Check billing before choosing another trip. Previous purchases are unchanged.";
        if (active.id===orderId) delete data.status;
      }
      if (data.status !== "pending") delete data.pendingProduct;
    }
    if (stripe && !data.paused) intro = await introEligible(prisma, userId);
  } else if (orderId) data.status = "unverified";
  if (data.status === "pending" || data.status === "unverified") data.paused = true;
  if (stripe && !data.disabled && !data.review) data.prices = await offers(stripe, intro, hasPlan);
  return data;
}

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!rateLimit("catalog:" + ip, 60, 60000).success)
    return NextResponse.json({ error: "Please try again shortly." }, { status: 429, headers });
  try {
    return NextResponse.json(await catalog(req), { headers });
  } catch {
    return NextResponse.json({ error: "Could not verify your planning options." }, { status: 503, headers });
  }
}
