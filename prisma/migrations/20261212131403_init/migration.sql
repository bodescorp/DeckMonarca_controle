-- CreateTable
CREATE TABLE "Card" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "namePt" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "frameType" TEXT NOT NULL,
    "desc" TEXT NOT NULL,
    "descPt" TEXT NOT NULL,
    "atk" INTEGER,
    "def" INTEGER,
    "level" INTEGER,
    "attribute" TEXT,
    "race" TEXT,
    "archetype" TEXT,
    "banTcg" TEXT,
    "ygoprodeckUrl" TEXT,
    "imagePath" TEXT NOT NULL,
    "pricesJson" JSONB,
    "syncedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryItem" (
    "cardId" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,

    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("cardId")
);

-- CreateTable
CREATE TABLE "DeckVersion" (
    "id" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "tag" TEXT,
    "format" TEXT,
    "plan" TEXT NOT NULL,
    "notes" JSONB NOT NULL,
    "recommended" BOOLEAN NOT NULL DEFAULT false,
    "extraNote" TEXT,

    CONSTRAINT "DeckVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeckSlot" (
    "id" SERIAL NOT NULL,
    "versionId" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "cardId" INTEGER NOT NULL,
    "namePt" TEXT NOT NULL,
    "role" TEXT,
    "sort" INTEGER NOT NULL,

    CONSTRAINT "DeckSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SidePlan" (
    "id" SERIAL NOT NULL,
    "versionId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "out" JSONB NOT NULL,
    "inn" JSONB NOT NULL,

    CONSTRAINT "SidePlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeckGuide" (
    "id" SERIAL NOT NULL,
    "versionId" TEXT NOT NULL,
    "namePt" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,

    CONSTRAINT "DeckGuide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Combo" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "scenario" TEXT,
    "scenarios" JSONB,
    "steps" JSONB NOT NULL,
    "notes" TEXT,
    "sort" INTEGER NOT NULL,

    CONSTRAINT "Combo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComboCard" (
    "id" SERIAL NOT NULL,
    "comboId" TEXT NOT NULL,
    "cardId" INTEGER NOT NULL,
    "qty" INTEGER,
    "roleInCombo" TEXT,
    "namePt" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,

    CONSTRAINT "ComboCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopItem" (
    "id" SERIAL NOT NULL,
    "cardId" INTEGER NOT NULL,
    "want" INTEGER NOT NULL,
    "have" INTEGER NOT NULL,
    "need" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,
    "priority" INTEGER NOT NULL,
    "groupName" TEXT,
    "why" TEXT NOT NULL,
    "noGoodSub" BOOLEAN NOT NULL DEFAULT false,
    "banned" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL,

    CONSTRAINT "ShopItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopSubstitute" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "cardId" INTEGER NOT NULL,
    "have" INTEGER NOT NULL,
    "owned" BOOLEAN NOT NULL,
    "note" TEXT,
    "sort" INTEGER NOT NULL,

    CONSTRAINT "ShopSubstitute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncState" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "databaseVersion" TEXT,
    "lastSyncedAt" TIMESTAMP(3),

    CONSTRAINT "SyncState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppMeta" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "brand" TEXT NOT NULL,
    "inventoryNote" TEXT NOT NULL,
    "recommendedVersionId" TEXT NOT NULL,

    CONSTRAINT "AppMeta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Card_name_idx" ON "Card"("name");

-- CreateIndex
CREATE INDEX "Card_namePt_idx" ON "Card"("namePt");

-- CreateIndex
CREATE INDEX "DeckSlot_versionId_section_sort_idx" ON "DeckSlot"("versionId", "section", "sort");

-- CreateIndex
CREATE UNIQUE INDEX "SidePlan_versionId_kind_key" ON "SidePlan"("versionId", "kind");

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeckSlot" ADD CONSTRAINT "DeckSlot_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "DeckVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeckSlot" ADD CONSTRAINT "DeckSlot_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SidePlan" ADD CONSTRAINT "SidePlan_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "DeckVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeckGuide" ADD CONSTRAINT "DeckGuide_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "DeckVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComboCard" ADD CONSTRAINT "ComboCard_comboId_fkey" FOREIGN KEY ("comboId") REFERENCES "Combo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComboCard" ADD CONSTRAINT "ComboCard_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopItem" ADD CONSTRAINT "ShopItem_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopSubstitute" ADD CONSTRAINT "ShopSubstitute_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "ShopItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopSubstitute" ADD CONSTRAINT "ShopSubstitute_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
