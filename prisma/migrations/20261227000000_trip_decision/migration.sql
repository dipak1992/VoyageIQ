ALTER TABLE "Trip" ADD COLUMN "decisionSnapshot" JSONB,
    ADD COLUMN "decisionStale" BOOLEAN NOT NULL DEFAULT false;
