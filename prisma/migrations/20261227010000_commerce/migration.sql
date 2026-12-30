-- AlterTable
ALTER TABLE "User" ADD COLUMN     "billingVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Trip" ADD COLUMN     "seriesId" TEXT;

-- CreateTable
CREATE TABLE "CheckoutOrder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activeSlot" TEXT,
    "product" TEXT NOT NULL,
    "priceId" TEXT NOT NULL,
    "providerProduct" TEXT NOT NULL,
    "unitAmount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "customerId" TEXT,
    "sessionId" TEXT,
    "subscriptionId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CheckoutOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommercialPurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orderId" TEXT,
    "sessionId" TEXT,
    "paymentId" TEXT,
    "product" TEXT NOT NULL,
    "priceId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "remaining" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommercialPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommerceEvent" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "objectId" TEXT NOT NULL,
    "reference" TEXT,
    "status" TEXT NOT NULL,
    "reason" TEXT,
    "amount" INTEGER,
    "currency" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommerceEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripSeries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "headId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL DEFAULT 1,
    "grantSource" TEXT,
    "purchaseId" TEXT,
    "grantedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "TripSeries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripOperation" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "benefit" TEXT NOT NULL,
    "seriesId" TEXT NOT NULL,
    "resultId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TripOperation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CheckoutOrder_activeSlot_key" ON "CheckoutOrder"("activeSlot");

-- CreateIndex
CREATE UNIQUE INDEX "CheckoutOrder_sessionId_key" ON "CheckoutOrder"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "CheckoutOrder_subscriptionId_key" ON "CheckoutOrder"("subscriptionId");

-- CreateIndex
CREATE INDEX "CheckoutOrder_userId_createdAt_idx" ON "CheckoutOrder"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialPurchase_sessionId_key" ON "CommercialPurchase"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "CommercialPurchase_paymentId_key" ON "CommercialPurchase"("paymentId");

-- CreateIndex
CREATE INDEX "CommercialPurchase_userId_createdAt_idx" ON "CommercialPurchase"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CommerceEvent_reference_occurredAt_idx" ON "CommerceEvent"("reference", "occurredAt");

-- CreateIndex
CREATE INDEX "CommerceEvent_status_recordedAt_idx" ON "CommerceEvent"("status", "recordedAt");

-- CreateIndex
CREATE INDEX "TripSeries_userId_idx" ON "TripSeries"("userId");

-- CreateIndex
CREATE INDEX "TripSeries_purchaseId_idx" ON "TripSeries"("purchaseId");

-- CreateIndex
CREATE INDEX "TripOperation_userId_createdAt_idx" ON "TripOperation"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "TripOperation_seriesId_idx" ON "TripOperation"("seriesId");

-- CreateIndex
CREATE INDEX "Trip_seriesId_idx" ON "Trip"("seriesId");

-- AddForeignKey
ALTER TABLE "Trip" ADD CONSTRAINT "Trip_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "TripSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckoutOrder" ADD CONSTRAINT "CheckoutOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialPurchase" ADD CONSTRAINT "CommercialPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialPurchase" ADD CONSTRAINT "CommercialPurchase_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "CheckoutOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripSeries" ADD CONSTRAINT "TripSeries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripSeries" ADD CONSTRAINT "TripSeries_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "CommercialPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripOperation" ADD CONSTRAINT "TripOperation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CommercialPurchase" ADD CONSTRAINT "purchase_amounts"
    CHECK ("amount" >= 0 AND "credits" IN (0, 1, 3) AND "remaining" BETWEEN 0 AND "credits");
-- Do not silently change historical balances. Audit and validate separately.
ALTER TABLE "User" ADD CONSTRAINT "nonnegative_trip_credits" CHECK ("tripCredits" >= 0) NOT VALID;
