ALTER TABLE "ConveyanceRequest"
ADD COLUMN IF NOT EXISTS "financeAccountId" TEXT,
ADD COLUMN IF NOT EXISTS "transactionId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "ConveyanceRequest_transactionId_key"
ON "ConveyanceRequest"("transactionId");

CREATE INDEX IF NOT EXISTS "ConveyanceRequest_financeAccountId_idx"
ON "ConveyanceRequest"("financeAccountId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ConveyanceRequest_financeAccountId_fkey') THEN
    ALTER TABLE "ConveyanceRequest"
      ADD CONSTRAINT "ConveyanceRequest_financeAccountId_fkey"
      FOREIGN KEY ("financeAccountId") REFERENCES "FinanceAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ConveyanceRequest_transactionId_fkey') THEN
    ALTER TABLE "ConveyanceRequest"
      ADD CONSTRAINT "ConveyanceRequest_transactionId_fkey"
      FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
