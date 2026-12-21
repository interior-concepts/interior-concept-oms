-- Idempotent backfill: ensure every VendorPayment has a linked OUTFLOW Transaction
-- with proper leadId, financeAccountId, category, and voucherNo.
DO $$
DECLARE
  v_user_id TEXT;
  v_cash_account_id TEXT;
  v_bank_account_id TEXT;
  v_default_account_id TEXT;
  rec RECORD;
  v_cat TEXT;
  v_cat_label TEXT;
  v_acc_id TEXT;
  v_tx_id TEXT;
  v_serial INTEGER;
BEGIN
  IF to_regclass('"VendorPayment"') IS NULL
     OR to_regclass('"VendorAgreement"') IS NULL
     OR to_regclass('"Vendor"') IS NULL
     OR to_regclass('"Transaction"') IS NULL
     OR to_regclass('"User"') IS NULL THEN
    RETURN;
  END IF;

  SELECT "id" INTO v_user_id
  FROM "User"
  WHERE "isActive" = true
  ORDER BY "createdAt" ASC
  LIMIT 1;

  IF v_user_id IS NULL THEN
    SELECT "id" INTO v_user_id
    FROM "User"
    ORDER BY "createdAt" ASC
    LIMIT 1;
  END IF;

  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  IF to_regclass('"FinanceAccount"') IS NOT NULL THEN
    SELECT "id" INTO v_cash_account_id
    FROM "FinanceAccount"
    WHERE "isActive" = true AND UPPER("name") LIKE '%CASH%'
    ORDER BY "createdAt" ASC
    LIMIT 1;

    SELECT "id" INTO v_bank_account_id
    FROM "FinanceAccount"
    WHERE "isActive" = true AND UPPER("name") LIKE '%BANK%'
    ORDER BY "createdAt" ASC
    LIMIT 1;

    SELECT "id" INTO v_default_account_id
    FROM "FinanceAccount"
    WHERE "isActive" = true
    ORDER BY "createdAt" ASC
    LIMIT 1;
  END IF;

  -- 1. Backfill missing Transaction rows for any unlinked VendorPayment
  FOR rec IN
    SELECT
      vp."id" AS vp_id,
      vp."amount",
      vp."paymentDate",
      vp."paymentMethod"::text AS payment_method,
      va."leadId" AS lead_id,
      v."vendorName" AS vendor_name,
      v."vendorType"::text AS vendor_type
    FROM "VendorPayment" vp
    JOIN "VendorAgreement" va ON va."id" = vp."agreementId"
    JOIN "Vendor" v ON v."id" = va."vendorId"
    LEFT JOIN "Transaction" t ON t."id" = vp."transactionId"
    WHERE vp."transactionId" IS NULL OR t."id" IS NULL
  LOOP
    v_cat := CASE rec.vendor_type
      WHEN 'SUPPLIER' THEN 'BOARD_MATERIAL'
      WHEN 'CONTRACTOR' THEN 'CIVIL_WORK'
      WHEN 'PAINTER' THEN 'PAINT_PAYMENT'
      WHEN 'CARPENTER' THEN 'CARPENTER_PAYMENT'
      ELSE 'OTHERS'
    END;

    v_cat_label := CASE v_cat
      WHEN 'BOARD_MATERIAL' THEN 'Board & Material'
      WHEN 'CIVIL_WORK' THEN 'Civil Work'
      WHEN 'PAINT_PAYMENT' THEN 'Paint Payment'
      WHEN 'CARPENTER_PAYMENT' THEN 'Carpenter Payment'
      ELSE 'Others'
    END;

    IF rec.payment_method IN ('BANK_TRANSFER', 'CHEQUE') THEN
      v_acc_id := COALESCE(v_bank_account_id, v_default_account_id);
    ELSE
      v_acc_id := COALESCE(v_cash_account_id, v_default_account_id);
    END IF;

    v_tx_id := 'vp_tx_' || rec.vp_id;

    INSERT INTO "Transaction" (
      "id",
      "date",
      "type",
      "particular",
      "amount",
      "recordedById",
      "leadId",
      "category",
      "categoryLabel",
      "financeAccountId"
    )
    VALUES (
      v_tx_id,
      rec."paymentDate",
      'OUTFLOW'::"TransactionType",
      'Vendor Payment – ' || rec.vendor_name || ' (' || replace(rec.vendor_type, '_', ' ') || ')',
      rec."amount",
      v_user_id,
      rec.lead_id,
      v_cat,
      v_cat_label,
      v_acc_id
    )
    ON CONFLICT ("id") DO NOTHING;

    SELECT "serialNo" INTO v_serial FROM "Transaction" WHERE "id" = v_tx_id;
    IF v_serial IS NOT NULL THEN
      UPDATE "Transaction"
      SET "voucherNo" = 'v-' || lpad(v_serial::text, 6, '0')
      WHERE "id" = v_tx_id AND "voucherNo" IS NULL;
    END IF;

    UPDATE "VendorPayment"
    SET "transactionId" = v_tx_id
    WHERE "id" = rec.vp_id;
  END LOOP;

  -- 2. Backfill missing financeAccountId on existing vendor payment Transactions
  IF v_default_account_id IS NOT NULL THEN
    UPDATE "Transaction" t
    SET "financeAccountId" = CASE
      WHEN vp."paymentMethod"::text IN ('BANK_TRANSFER', 'CHEQUE')
        THEN COALESCE(v_bank_account_id, v_default_account_id)
      ELSE COALESCE(v_cash_account_id, v_default_account_id)
    END
    FROM "VendorPayment" vp
    WHERE vp."transactionId" = t."id"
      AND t."financeAccountId" IS NULL;
  END IF;

  -- 3. Backfill missing voucherNo on any existing Transaction
  UPDATE "Transaction"
  SET "voucherNo" = 'v-' || lpad("serialNo"::text, 6, '0')
  WHERE "voucherNo" IS NULL AND "serialNo" IS NOT NULL;
END $$;
