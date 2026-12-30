import { plan } from "@/lib/commerce/plan";
import type { NextRequest } from "next/server";

export const maxDuration = 60;

export function POST(req: NextRequest) {
  return plan(req, "regenerate");
}
