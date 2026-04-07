ALTER TABLE "Trip" ADD COLUMN "shareId" TEXT;
CREATE UNIQUE INDEX "Trip_shareId_key" ON "Trip"("shareId");
