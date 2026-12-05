-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "categoryLabel" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "FinanceCategory" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "isPredefined" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinanceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "FinanceCategory_key_key" ON "FinanceCategory"("key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "FinanceCategory_type_isActive_idx" ON "FinanceCategory"("type", "isActive");

-- Seed predefined categories (idempotent)
INSERT INTO "FinanceCategory" ("id", "key", "label", "type", "isPredefined", "isActive", "sortOrder", "createdAt", "updatedAt")
VALUES
  ('cat_out_vendor_payment', 'VENDOR_PAYMENT', 'Vendor Payment', 'OUTFLOW', true, true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_office_rent', 'OFFICE_RENT', 'Office Rent', 'OUTFLOW', true, true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_salary', 'SALARY', 'Staff Salary', 'OUTFLOW', true, true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_salary_advance', 'SALARY_ADVANCE', 'Salary Advance', 'OUTFLOW', true, true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_bonus', 'BONUS', 'Bonus', 'OUTFLOW', true, true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_electricity_bill', 'ELECTRICITY_BILL', 'Electricity Bill', 'OUTFLOW', true, true, 6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_water_bill', 'WATER_BILL', 'Water Bill', 'OUTFLOW', true, true, 7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_internet_bill', 'INTERNET_BILL', 'Internet Bill', 'OUTFLOW', true, true, 8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_food_allowance', 'FOOD_ALLOWANCE', 'Food Allowance', 'OUTFLOW', true, true, 9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_client_entertainment', 'CLIENT_ENTERTAINMENT', 'Client Food & Entertainment', 'OUTFLOW', true, true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_promotion', 'PROMOTION', 'Marketing & Promotion', 'OUTFLOW', true, true, 11, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_mobile_recharge', 'MOBILE_RECHARGE', 'Mobile Recharge', 'OUTFLOW', true, true, 12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_octane_fuel', 'OCTANE_FUEL', 'Octane & Fuel', 'OUTFLOW', true, true, 13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_donation', 'DONATION', 'Donation', 'OUTFLOW', true, true, 14, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_board_material', 'BOARD_MATERIAL', 'Board Material (Site/Factory)', 'OUTFLOW', true, true, 15, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_pasting_bill', 'PASTING_BILL', 'Pasting Bill', 'OUTFLOW', true, true, 16, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_faring', 'FARING', 'Faring', 'OUTFLOW', true, true, 17, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_hpl', 'HPL', 'HPL', 'OUTFLOW', true, true, 18, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_liner', 'LINER', 'Liner', 'OUTFLOW', true, true, 19, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_luber', 'LUBER', 'Luber', 'OUTFLOW', true, true, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_acrylic', 'ACRYLIC', 'Acrylic', 'OUTFLOW', true, true, 21, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_hardware', 'HARDWARE', 'Hardware', 'OUTFLOW', true, true, 22, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_electric_item', 'ELECTRIC_ITEM', 'Electric Items', 'OUTFLOW', true, true, 23, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_lighting', 'LIGHTING', 'Lighting', 'OUTFLOW', true, true, 24, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_glass', 'GLASS', 'Glass', 'OUTFLOW', true, true, 25, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_transport_cost', 'TRANSPORT_COST', 'Transport & Labor Cost', 'OUTFLOW', true, true, 26, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_site_expense', 'SITE_EXPENSE', 'Site Expense', 'OUTFLOW', true, true, 27, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_factory_payment', 'FACTORY_PAYMENT', 'Factory Payment', 'OUTFLOW', true, true, 28, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_carpenter_payment', 'CARPENTER_PAYMENT', 'Carpenter Payment', 'OUTFLOW', true, true, 29, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_paint_materials', 'PAINT_MATERIALS', 'Paint Materials', 'OUTFLOW', true, true, 30, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_paint_payment', 'PAINT_PAYMENT', 'Paint Payment', 'OUTFLOW', true, true, 31, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_ceiling_payment', 'CEILING_PAYMENT', 'Ceiling Payment', 'OUTFLOW', true, true, 32, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_door', 'DOOR', 'Door Purchase', 'OUTFLOW', true, true, 33, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_plumber_payment', 'PLUMBER_PAYMENT', 'Plumber Payment', 'OUTFLOW', true, true, 34, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_tiles_purchase', 'TILES_PURCHASE', 'Tiles Purchase', 'OUTFLOW', true, true, 35, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_folding_door', 'FOLDING_DOOR', 'Folding Door', 'OUTFLOW', true, true, 36, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_glass_profile', 'GLASS_PROFILE', 'Glass Profile', 'OUTFLOW', true, true, 37, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_civil_work', 'CIVIL_WORK', 'Civil Work', 'OUTFLOW', true, true, 38, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_out_others', 'OTHERS', 'Other Expenses', 'OUTFLOW', true, true, 39, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_in_site_visit_payment', 'SITE_VISIT_PAYMENT', 'Site Visit Fee', 'INFLOW', true, true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_in_client_payment', 'CLIENT_PAYMENT', 'Client Payment', 'INFLOW', true, true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_in_project_advance', 'PROJECT_ADVANCE', 'Project Advance', 'INFLOW', true, true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_in_design_fee', 'DESIGN_FEE', 'Design Fee', 'INFLOW', true, true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_in_consultancy_fee', 'CONSULTANCY_FEE', 'Consultancy Fee', 'INFLOW', true, true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_in_bank_interest', 'BANK_INTEREST', 'Bank Interest', 'INFLOW', true, true, 6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('cat_in_other_income', 'OTHER_INCOME', 'Other Income', 'INFLOW', true, true, 7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- Backfill historical Transaction.categoryLabel from seeded categories
UPDATE "Transaction" AS t
SET "categoryLabel" = fc."label"
FROM "FinanceCategory" AS fc
WHERE t."category" = fc."key"
  AND t."categoryLabel" IS NULL;

-- Backfill system/special category labels on historical transactions
UPDATE "Transaction"
SET "categoryLabel" = CASE "category"
  WHEN 'STAFF_ADVANCE' THEN 'Staff Advance'
  WHEN 'ADVANCE_RETURN' THEN 'Advance Return'
  WHEN 'INTER_ACCOUNT_TRANSFER' THEN 'Inter-Account Transfer'
  WHEN 'OPENING_BALANCE' THEN 'Opening Balance'
  WHEN 'UTILITIES' THEN 'Utilities'
  WHEN 'MARKETING' THEN 'Marketing / Ads'
  WHEN 'SITE_VISIT' THEN 'Site Visit Expenses'
  WHEN 'CONVEYANCE' THEN 'Conveyance'
  ELSE "categoryLabel"
END
WHERE "categoryLabel" IS NULL;
