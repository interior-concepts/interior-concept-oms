-- CreateTable
CREATE TABLE IF NOT EXISTS "InterAccountTransfer" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "amount" DOUBLE PRECISION NOT NULL,
    "fromAccountId" TEXT NOT NULL,
    "toAccountId" TEXT NOT NULL,
    "particular" TEXT NOT NULL,
    "voucherNo" TEXT,
    "note" TEXT,
    "imageUrl" TEXT,
    "outflowTransactionId" TEXT NOT NULL,
    "inflowTransactionId" TEXT NOT NULL,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterAccountTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "InterAccountTransfer_voucherNo_key" ON "InterAccountTransfer"("voucherNo");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "InterAccountTransfer_outflowTransactionId_key" ON "InterAccountTransfer"("outflowTransactionId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "InterAccountTransfer_inflowTransactionId_key" ON "InterAccountTransfer"("inflowTransactionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InterAccountTransfer_date_idx" ON "InterAccountTransfer"("date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InterAccountTransfer_fromAccountId_idx" ON "InterAccountTransfer"("fromAccountId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InterAccountTransfer_toAccountId_idx" ON "InterAccountTransfer"("toAccountId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InterAccountTransfer_recordedById_idx" ON "InterAccountTransfer"("recordedById");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InterAccountTransfer_fromAccountId_fkey') THEN
    ALTER TABLE "InterAccountTransfer" ADD CONSTRAINT "InterAccountTransfer_fromAccountId_fkey" FOREIGN KEY ("fromAccountId") REFERENCES "FinanceAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InterAccountTransfer_toAccountId_fkey') THEN
    ALTER TABLE "InterAccountTransfer" ADD CONSTRAINT "InterAccountTransfer_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "FinanceAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InterAccountTransfer_outflowTransactionId_fkey') THEN
    ALTER TABLE "InterAccountTransfer" ADD CONSTRAINT "InterAccountTransfer_outflowTransactionId_fkey" FOREIGN KEY ("outflowTransactionId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InterAccountTransfer_inflowTransactionId_fkey') THEN
    ALTER TABLE "InterAccountTransfer" ADD CONSTRAINT "InterAccountTransfer_inflowTransactionId_fkey" FOREIGN KEY ("inflowTransactionId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InterAccountTransfer_recordedById_fkey') THEN
    ALTER TABLE "InterAccountTransfer" ADD CONSTRAINT "InterAccountTransfer_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
