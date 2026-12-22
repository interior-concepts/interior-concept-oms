DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'VirtualDebitCardTxType') THEN
    CREATE TYPE "VirtualDebitCardTxType" AS ENUM ('LOAD', 'EXPENSE', 'RETURN');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "VirtualDebitCard" (
  "id" TEXT NOT NULL,
  "cardNumber" TEXT NOT NULL,
  "cardName" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "totalLoaded" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "totalSpent" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "totalReturned" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VirtualDebitCard_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "VirtualDebitCardTransaction" (
  "id" TEXT NOT NULL,
  "cardId" TEXT NOT NULL,
  "type" "VirtualDebitCardTxType" NOT NULL,
  "amount" DOUBLE PRECISION NOT NULL,
  "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "particular" TEXT NOT NULL,
  "category" TEXT,
  "categoryLabel" TEXT,
  "leadId" TEXT,
  "financeAccountId" TEXT,
  "transactionId" TEXT,
  "receiptUrl" TEXT,
  "recordedById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VirtualDebitCardTransaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "VirtualDebitCard_cardNumber_key" ON "VirtualDebitCard"("cardNumber");
CREATE INDEX IF NOT EXISTS "VirtualDebitCard_userId_idx" ON "VirtualDebitCard"("userId");
CREATE INDEX IF NOT EXISTS "VirtualDebitCard_isActive_idx" ON "VirtualDebitCard"("isActive");

CREATE UNIQUE INDEX IF NOT EXISTS "VirtualDebitCardTransaction_transactionId_key" ON "VirtualDebitCardTransaction"("transactionId");
CREATE INDEX IF NOT EXISTS "VirtualDebitCardTransaction_cardId_idx" ON "VirtualDebitCardTransaction"("cardId");
CREATE INDEX IF NOT EXISTS "VirtualDebitCardTransaction_type_idx" ON "VirtualDebitCardTransaction"("type");
CREATE INDEX IF NOT EXISTS "VirtualDebitCardTransaction_date_idx" ON "VirtualDebitCardTransaction"("date");
CREATE INDEX IF NOT EXISTS "VirtualDebitCardTransaction_leadId_idx" ON "VirtualDebitCardTransaction"("leadId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VirtualDebitCard_userId_fkey') THEN
    ALTER TABLE "VirtualDebitCard"
      ADD CONSTRAINT "VirtualDebitCard_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VirtualDebitCardTransaction_cardId_fkey') THEN
    ALTER TABLE "VirtualDebitCardTransaction"
      ADD CONSTRAINT "VirtualDebitCardTransaction_cardId_fkey"
      FOREIGN KEY ("cardId") REFERENCES "VirtualDebitCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VirtualDebitCardTransaction_leadId_fkey') THEN
    ALTER TABLE "VirtualDebitCardTransaction"
      ADD CONSTRAINT "VirtualDebitCardTransaction_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VirtualDebitCardTransaction_financeAccountId_fkey') THEN
    ALTER TABLE "VirtualDebitCardTransaction"
      ADD CONSTRAINT "VirtualDebitCardTransaction_financeAccountId_fkey"
      FOREIGN KEY ("financeAccountId") REFERENCES "FinanceAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VirtualDebitCardTransaction_transactionId_fkey') THEN
    ALTER TABLE "VirtualDebitCardTransaction"
      ADD CONSTRAINT "VirtualDebitCardTransaction_transactionId_fkey"
      FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VirtualDebitCardTransaction_recordedById_fkey') THEN
    ALTER TABLE "VirtualDebitCardTransaction"
      ADD CONSTRAINT "VirtualDebitCardTransaction_recordedById_fkey"
      FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
