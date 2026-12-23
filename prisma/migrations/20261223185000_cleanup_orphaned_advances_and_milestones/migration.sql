-- 1. Remove orphaned AdvanceTransaction rows whose linked Finance Transaction was deleted earlier,
--    then recalculate all AdvanceAccount balances from remaining AdvanceTransaction rows.
DO $$
BEGIN
  IF to_regclass('"AdvanceTransaction"') IS NOT NULL AND to_regclass('"AdvanceAccount"') IS NOT NULL THEN
    DELETE FROM "AdvanceTransaction"
    WHERE "financeAccountId" IS NOT NULL
      AND "financeTransactionId" IS NULL;

    UPDATE "AdvanceAccount" a
    SET
      "totalGiven" = COALESCE(agg.given, 0),
      "totalReturned" = COALESCE(agg.returned, 0),
      "balance" = COALESCE(agg.given, 0) - COALESCE(agg.returned, 0)
    FROM (
      SELECT
        acc."id" AS account_id,
        SUM(CASE WHEN t."type"::text = 'GIVEN' THEN t."amount" ELSE 0 END) AS given,
        SUM(CASE WHEN t."type"::text = 'RETURNED' THEN t."amount" ELSE 0 END) AS returned
      FROM "AdvanceAccount" acc
      LEFT JOIN "AdvanceTransaction" t ON t."advanceAccountId" = acc."id"
      GROUP BY acc."id"
    ) agg
    WHERE a."id" = agg.account_id;
  END IF;
END $$;

-- 2. Recalculate VendorPaymentMilestone.isPaid from remaining VendorPayment rows.
DO $$
BEGIN
  IF to_regclass('"VendorPaymentMilestone"') IS NOT NULL AND to_regclass('"VendorPayment"') IS NOT NULL THEN
    UPDATE "VendorPaymentMilestone" m
    SET
      "isPaid" = COALESCE(agg.paid, 0) >= m."amount",
      "paidAt" = CASE
        WHEN COALESCE(agg.paid, 0) >= m."amount" THEN COALESCE(m."paidAt", NOW())
        ELSE NULL
      END
    FROM (
      SELECT
        ms."id" AS milestone_id,
        SUM(vp."amount") AS paid
      FROM "VendorPaymentMilestone" ms
      LEFT JOIN "VendorPayment" vp ON vp."milestoneId" = ms."id"
      GROUP BY ms."id"
    ) agg
    WHERE m."id" = agg.milestone_id;
  END IF;
END $$;
