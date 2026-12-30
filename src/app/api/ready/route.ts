import { requiredEnvironment } from "@/lib/environment";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  let check = "configuration";
  try {
    const env = requiredEnvironment();
    check = "database";
    const [row] = await prisma.$queryRaw<{ compatible: boolean; identity: string }[]>`
      SELECT current_database()::text AS identity,
        (to_regclass('public."TripOperation"') IS NOT NULL
          AND to_regclass('public."CheckoutOrder_activeSlot_key"') IS NOT NULL
          AND to_regclass('public."CommercialPurchase"') IS NOT NULL
          AND EXISTS (SELECT FROM information_schema.columns WHERE table_schema='public' AND table_name='Trip' AND column_name='decisionSnapshot')
          AND EXISTS (SELECT FROM pg_constraint WHERE conname='nonnegative_trip_credits'
            AND conrelid=to_regclass('public."User"'))) AS compatible`;
    check = "schema";
    if (!row?.compatible || row.identity !== new URL(env.database).pathname.slice(1)) throw Error();
    return Response.json({ ok: true }, { headers });
  } catch {
    console.warn(JSON.stringify({ event: "readiness_failed", check }));
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
