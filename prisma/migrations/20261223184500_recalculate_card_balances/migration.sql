-- Recalculate VirtualDebitCard cached totals from actual VirtualDebitCardTransaction rows
-- so any card whose linked Transaction was previously deleted from Finance is brought back in sync.
DO $$
BEGIN
  IF to_regclass('"VirtualDebitCard"') IS NULL OR to_regclass('"VirtualDebitCardTransaction"') IS NULL THEN
    RETURN;
  END IF;

  UPDATE "VirtualDebitCard" c
  SET
    "totalLoaded" = COALESCE(agg.loaded, 0),
    "totalSpent" = COALESCE(agg.spent, 0),
    "totalReturned" = COALESCE(agg.returned, 0),
    "balance" = COALESCE(agg.loaded, 0) - COALESCE(agg.spent, 0) - COALESCE(agg.returned, 0)
  FROM (
    SELECT
      card."id" AS card_id,
      SUM(CASE WHEN t."type"::text = 'LOAD' THEN t."amount" ELSE 0 END) AS loaded,
      SUM(CASE WHEN t."type"::text = 'EXPENSE' THEN t."amount" ELSE 0 END) AS spent,
      SUM(CASE WHEN t."type"::text = 'RETURN' THEN t."amount" ELSE 0 END) AS returned
    FROM "VirtualDebitCard" card
    LEFT JOIN "VirtualDebitCardTransaction" t ON t."cardId" = card."id"
    GROUP BY card."id"
  ) agg
  WHERE c."id" = agg.card_id;
END $$;
