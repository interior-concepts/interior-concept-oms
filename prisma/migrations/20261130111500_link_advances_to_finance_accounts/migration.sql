-- AlterTable
ALTER TABLE "AdvanceTransaction"
ADD COLUMN "financeAccountId" TEXT,
ADD COLUMN "financeTransactionId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "AdvanceTransaction_financeTransactionId_key" ON "AdvanceTransaction"("financeTransactionId");

-- CreateIndex
CREATE INDEX "AdvanceTransaction_financeAccountId_idx" ON "AdvanceTransaction"("financeAccountId");

-- AddForeignKey
ALTER TABLE "AdvanceTransaction" ADD CONSTRAINT "AdvanceTransaction_financeAccountId_fkey" FOREIGN KEY ("financeAccountId") REFERENCES "FinanceAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvanceTransaction" ADD CONSTRAINT "AdvanceTransaction_financeTransactionId_fkey" FOREIGN KEY ("financeTransactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
