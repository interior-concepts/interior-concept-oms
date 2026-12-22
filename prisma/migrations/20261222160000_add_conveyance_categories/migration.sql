DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ConveyanceCategory') THEN
    CREATE TYPE "ConveyanceCategory" AS ENUM ('TRAVEL', 'FOOD', 'MOBILE_BILL');
  END IF;
END $$;

ALTER TABLE "ConveyanceRequest"
ADD COLUMN IF NOT EXISTS "category" "ConveyanceCategory" NOT NULL DEFAULT 'TRAVEL';

CREATE INDEX IF NOT EXISTS "ConveyanceRequest_category_createdAt_idx"
ON "ConveyanceRequest"("category", "createdAt");

ALTER TABLE "ConveyanceBill"
ADD COLUMN IF NOT EXISTS "mealTime" TEXT,
ADD COLUMN IF NOT EXISTS "snacks" TEXT,
ADD COLUMN IF NOT EXISTS "phoneNumber" TEXT,
ADD COLUMN IF NOT EXISTS "mobileType" TEXT;
