import Stripe from "stripe";

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeInstance) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error("STRIPE_SECRET_KEY is not set");
    }
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2025-04-30.basil",
    });
  }
  return stripeInstance;
}

// Price IDs — set these in Vercel env vars
export const PRICES = {
  PRO_MONTHLY: process.env.STRIPE_PRICE_PRO_MONTHLY || "",
  PRO_YEARLY: process.env.STRIPE_PRICE_PRO_YEARLY || "",
  PER_TRIP: process.env.STRIPE_PRICE_PER_TRIP || "",
  FIRST_TRIP: process.env.STRIPE_PRICE_FIRST_TRIP || "",
  TRIP_PACK: process.env.STRIPE_PRICE_TRIP_PACK || "",
  PREMIUM_TRIP: process.env.STRIPE_PRICE_PREMIUM_TRIP || "",
};

export const FREE_TRIPS_PER_MONTH = 1;
