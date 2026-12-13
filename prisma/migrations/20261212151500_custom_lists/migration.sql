-- CreateTable
CREATE TABLE "CustomList" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "baseId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomSlot" (
    "id" SERIAL NOT NULL,
    "listId" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "cardId" INTEGER NOT NULL,
    "sort" INTEGER NOT NULL,

    CONSTRAINT "CustomSlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomSlot_listId_section_sort_idx" ON "CustomSlot"("listId", "section", "sort");

-- AddForeignKey
ALTER TABLE "CustomSlot" ADD CONSTRAINT "CustomSlot_listId_fkey" FOREIGN KEY ("listId") REFERENCES "CustomList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomSlot" ADD CONSTRAINT "CustomSlot_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
