import { environment } from "@/lib/environment";
import Stripe from "stripe";

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeInstance) {
    if (!environment().payment) {
      throw new Error("STRIPE_SECRET_KEY is not set");
    }
    stripeInstance = new Stripe(environment().payment, {
      ...(environment().local ? { host: "127.0.0.1", port: 3880, protocol: "http" as const } : {}),
      apiVersion: "2025-04-30.basil",
    });
  }
  return stripeInstance;
}

// Price IDs — set these in Vercel env vars
export const PRODUCT_IDS = environment().productIds;
export const PRICES = environment().prices;

export const FREE_TRIPS_PER_MONTH = 1;
