-- CreateEnum
CREATE TYPE "TripStatus" AS ENUM ('GENERATING', 'GENERATED', 'FAILED', 'SAVED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "avatarUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "defaultBudget" INTEGER,
    "defaultCurrency" TEXT NOT NULL DEFAULT 'USD',
    "preferredPace" TEXT,
    "travelerType" TEXT,
    "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Trip" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "status" "TripStatus" NOT NULL DEFAULT 'GENERATED',
    "version" INTEGER NOT NULL DEFAULT 1,
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Trip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripInput" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "budget" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "days" INTEGER NOT NULL,
    "travelerType" TEXT NOT NULL,
    "travelers" INTEGER NOT NULL DEFAULT 1,
    "interests" TEXT[],
    "travelPace" TEXT NOT NULL,
    "season" TEXT NOT NULL,
    "departureCity" TEXT NOT NULL,
    "departureCountry" TEXT,
    "flexibility" TEXT NOT NULL DEFAULT 'moderate',
    "dietaryNeeds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "accessibility" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TripInput_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripDestination" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "destinationSlug" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "daysAllocated" INTEGER NOT NULL,
    "tripFitScore" DOUBLE PRECISION NOT NULL,
    "budgetFitScore" DOUBLE PRECISION NOT NULL,
    "travelEaseScore" DOUBLE PRECISION NOT NULL,
    "interestMatchScore" DOUBLE PRECISION NOT NULL,
    "groupCompatScore" DOUBLE PRECISION NOT NULL,
    "confidenceScore" DOUBLE PRECISION NOT NULL,
    "estimatedTotalMin" INTEGER NOT NULL,
    "estimatedTotalReal" INTEGER NOT NULL,
    "estimatedTotalPrem" INTEGER NOT NULL,
    "explanation" TEXT NOT NULL,
    "whyThisDestination" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TripDestination_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItineraryDay" (
    "id" TEXT NOT NULL,
    "tripDestinationId" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "date" TEXT,
    "theme" TEXT NOT NULL,
    "summary" TEXT NOT NULL,

    CONSTRAINT "ItineraryDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItineraryItem" (
    "id" TEXT NOT NULL,
    "itineraryDayId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "timeSlot" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT,
    "estimatedCost" INTEGER NOT NULL DEFAULT 0,
    "duration" INTEGER NOT NULL,
    "bookingUrl" TEXT,
    "tip" TEXT,

    CONSTRAINT "ItineraryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripBudgetItem" (
    "id" TEXT NOT NULL,
    "tripDestinationId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "amountMin" INTEGER NOT NULL,
    "amountRealistic" INTEGER NOT NULL,
    "amountPremium" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "perDay" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,

    CONSTRAINT "TripBudgetItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripAccommodation" (
    "id" TEXT NOT NULL,
    "tripDestinationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "pricePerNight" INTEGER NOT NULL,
    "rating" DOUBLE PRECISION,
    "neighborhood" TEXT,
    "whyRecommended" TEXT NOT NULL,
    "bookingUrl" TEXT,

    CONSTRAINT "TripAccommodation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripRestaurant" (
    "id" TEXT NOT NULL,
    "tripDestinationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cuisine" TEXT NOT NULL,
    "priceLevel" INTEGER NOT NULL,
    "meal" TEXT NOT NULL,
    "whyRecommended" TEXT NOT NULL,
    "neighborhood" TEXT,

    CONSTRAINT "TripRestaurant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Destination" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "continent" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "timezone" TEXT,
    "currency" TEXT,
    "language" TEXT,
    "description" TEXT,
    "costIndex" INTEGER NOT NULL DEFAULT 3,
    "safetyIndex" INTEGER NOT NULL DEFAULT 3,
    "infrastructureIdx" INTEGER NOT NULL DEFAULT 3,
    "bestMonths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "peakMonths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "imageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Destination_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedTrip" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "title" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedTrip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiCache" (
    "id" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "pipelineStep" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "modelUsed" TEXT NOT NULL,
    "tokensUsed" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "event" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");

-- CreateIndex
CREATE INDEX "Trip_userId_idx" ON "Trip"("userId");

-- CreateIndex
CREATE INDEX "Trip_parentId_idx" ON "Trip"("parentId");

-- CreateIndex
CREATE INDEX "Trip_createdAt_idx" ON "Trip"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TripInput_tripId_key" ON "TripInput"("tripId");

-- CreateIndex
CREATE INDEX "TripDestination_tripId_idx" ON "TripDestination"("tripId");

-- CreateIndex
CREATE UNIQUE INDEX "TripDestination_tripId_destinationSlug_key" ON "TripDestination"("tripId", "destinationSlug");

-- CreateIndex
CREATE INDEX "ItineraryDay_tripDestinationId_idx" ON "ItineraryDay"("tripDestinationId");

-- CreateIndex
CREATE UNIQUE INDEX "ItineraryDay_tripDestinationId_dayNumber_key" ON "ItineraryDay"("tripDestinationId", "dayNumber");

-- CreateIndex
CREATE INDEX "ItineraryItem_itineraryDayId_idx" ON "ItineraryItem"("itineraryDayId");

-- CreateIndex
CREATE INDEX "TripBudgetItem_tripDestinationId_idx" ON "TripBudgetItem"("tripDestinationId");

-- CreateIndex
CREATE INDEX "TripAccommodation_tripDestinationId_idx" ON "TripAccommodation"("tripDestinationId");

-- CreateIndex
CREATE INDEX "TripRestaurant_tripDestinationId_idx" ON "TripRestaurant"("tripDestinationId");

-- CreateIndex
CREATE UNIQUE INDEX "Destination_slug_key" ON "Destination"("slug");

-- CreateIndex
CREATE INDEX "Destination_country_idx" ON "Destination"("country");

-- CreateIndex
CREATE INDEX "Destination_continent_idx" ON "Destination"("continent");

-- CreateIndex
CREATE INDEX "Destination_costIndex_idx" ON "Destination"("costIndex");

-- CreateIndex
CREATE INDEX "SavedTrip_userId_idx" ON "SavedTrip"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedTrip_userId_tripId_key" ON "SavedTrip"("userId", "tripId");

-- CreateIndex
CREATE UNIQUE INDEX "AiCache_inputHash_key" ON "AiCache"("inputHash");

-- CreateIndex
CREATE INDEX "AiCache_inputHash_pipelineStep_idx" ON "AiCache"("inputHash", "pipelineStep");

-- CreateIndex
CREATE INDEX "AiCache_expiresAt_idx" ON "AiCache"("expiresAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_event_idx" ON "AnalyticsEvent"("event");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_userId_idx" ON "AnalyticsEvent"("userId");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_createdAt_idx" ON "AnalyticsEvent"("createdAt");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Trip" ADD CONSTRAINT "Trip_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Trip" ADD CONSTRAINT "Trip_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Trip"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripInput" ADD CONSTRAINT "TripInput_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripDestination" ADD CONSTRAINT "TripDestination_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripDestination" ADD CONSTRAINT "TripDestination_destinationSlug_fkey" FOREIGN KEY ("destinationSlug") REFERENCES "Destination"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItineraryDay" ADD CONSTRAINT "ItineraryDay_tripDestinationId_fkey" FOREIGN KEY ("tripDestinationId") REFERENCES "TripDestination"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItineraryItem" ADD CONSTRAINT "ItineraryItem_itineraryDayId_fkey" FOREIGN KEY ("itineraryDayId") REFERENCES "ItineraryDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripBudgetItem" ADD CONSTRAINT "TripBudgetItem_tripDestinationId_fkey" FOREIGN KEY ("tripDestinationId") REFERENCES "TripDestination"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripAccommodation" ADD CONSTRAINT "TripAccommodation_tripDestinationId_fkey" FOREIGN KEY ("tripDestinationId") REFERENCES "TripDestination"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TripRestaurant" ADD CONSTRAINT "TripRestaurant_tripDestinationId_fkey" FOREIGN KEY ("tripDestinationId") REFERENCES "TripDestination"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedTrip" ADD CONSTRAINT "SavedTrip_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedTrip" ADD CONSTRAINT "SavedTrip_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
