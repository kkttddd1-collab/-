ALTER TABLE "Household" ADD COLUMN "plusUntil" TIMESTAMP(3);
CREATE TABLE "FamilyExpense" (
 "id" TEXT PRIMARY KEY, "householdId" TEXT NOT NULL REFERENCES "Household"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "amount" INTEGER NOT NULL CHECK ("amount" > 0),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "FamilyExpense_householdId_createdAt_idx" ON "FamilyExpense"("householdId","createdAt");