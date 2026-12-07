-- Цены по городам: системные цены привязываются к городу (cityId), собственные цены пользователя остаются общими (cityId = '').

-- DropIndex
DROP INDEX "StorePrice_storeId_packageId_userId_key";

-- AlterTable
ALTER TABLE "StorePrice" ADD COLUMN "cityId" TEXT NOT NULL DEFAULT '';

-- CreateIndex
CREATE INDEX "StorePrice_cityId_idx" ON "StorePrice"("cityId");

-- CreateIndex
CREATE UNIQUE INDEX "StorePrice_storeId_packageId_userId_cityId_key" ON "StorePrice"("storeId", "packageId", "userId", "cityId");
