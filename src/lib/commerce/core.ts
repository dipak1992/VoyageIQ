import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export type Tx = Prisma.TransactionClient;
export class Conflict extends Error {
  constructor(
    message: string,
    readonly status = 409,
  ) {
    super(message);
  }
}

export function failure(error: unknown) {
  if (error instanceof Conflict) {
    return NextResponse.json(
      { error: error.message, upgradeRequired: error.status === 403 },
      { status: error.status },
    );
  }
  return NextResponse.json(
    { error: "Could not confirm this operation. Retry the same request or check your saved trips." },
    { status: 500 },
  );
}

// Short critical section shared by checkout, fulfillment and trip commits.
// Never hold the account row while contacting an external provider.
export function withAccount<T>(userId: string, run: (tx: Tx) => Promise<T>) {
  return prisma.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (!rows.length) throw new Conflict("Account unavailable", 404);
      return run(tx);
    },
    { timeout: 15000, maxWait: 15000, isolationLevel: "ReadCommitted" },
  );
}
