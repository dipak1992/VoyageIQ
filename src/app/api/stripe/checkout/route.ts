import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe, PRICES } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { priceType, successPath, cancelPath } = await req.json(); // "pro_monthly" | "pro_yearly" | "per_trip" | "first_trip" | "trip_pack" | "premium_trip"
  const stripe = getStripe();

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // Get or create Stripe customer
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { stripeCustomerId: true, email: true, name: true },
  });

  let customerId = dbUser?.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: dbUser?.email || user.email,
      name: dbUser?.name || user.name,
      metadata: { userId: user.id },
    });
    customerId = customer.id;
    await prisma.user.update({
      where: { id: user.id },
      data: { stripeCustomerId: customerId },
    });
  }

  let priceId: string;
  let mode: "subscription" | "payment";

  switch (priceType) {
    case "pro_monthly":
      priceId = PRICES.PRO_MONTHLY;
      mode = "subscription";
      break;
    case "pro_yearly":
      priceId = PRICES.PRO_YEARLY;
      mode = "subscription";
      break;
    case "per_trip":
      priceId = PRICES.PER_TRIP;
      mode = "payment";
      break;
    case "first_trip":
      priceId = PRICES.FIRST_TRIP || PRICES.PER_TRIP;
      mode = "payment";
      break;
    case "trip_pack":
      priceId = PRICES.TRIP_PACK || PRICES.PER_TRIP;
      mode = "payment";
      break;
    case "premium_trip":
      priceId = PRICES.PREMIUM_TRIP || PRICES.PER_TRIP;
      mode = "payment";
      break;
    default:
      return NextResponse.json({ error: "Invalid price type" }, { status: 400 });
  }

  if (!priceId) {
    return NextResponse.json({ error: "Price not configured" }, { status: 500 });
  }

  const normalizePath = (value: unknown, fallback: string) => {
    if (typeof value !== "string") return fallback;
    if (!value.startsWith("/") || value.startsWith("//")) return fallback;
    return value;
  };
  const successReturnPath = normalizePath(successPath, "/dashboard");
  const cancelReturnPath = normalizePath(cancelPath, `/pricing?canceled=true&checkout=${priceType}`);
  const successSeparator = successReturnPath.includes("?") ? "&" : "?";
  const cancelSeparator = cancelReturnPath.includes("?") ? "&" : "?";

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${appUrl}${successReturnPath}${successSeparator}success=true&purchase=${priceType}`,
    cancel_url: `${appUrl}${cancelReturnPath}${cancelSeparator}canceled=true`,
    metadata: { userId: user.id, priceType },
  });

  return NextResponse.json({ url: session.url });
}
