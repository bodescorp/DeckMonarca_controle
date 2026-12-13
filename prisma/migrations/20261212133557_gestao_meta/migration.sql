-- CreateTable
CREATE TABLE "MetaDeck" (
    "id" TEXT NOT NULL,
    "deckNum" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "tournamentName" TEXT,
    "placement" TEXT,
    "playerName" TEXT,
    "submitDate" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "mainIds" JSONB NOT NULL,
    "extraIds" JSONB NOT NULL,
    "sideIds" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MetaDeck_pkey" PRIMARY KEY ("id")
);
