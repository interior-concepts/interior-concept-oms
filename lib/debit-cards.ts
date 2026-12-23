import { Prisma, VirtualDebitCardTxType } from "@/generated/prisma/client"

export async function recalculateVirtualDebitCard(
  tx: Prisma.TransactionClient,
  cardId: string
) {
  const rows = await tx.virtualDebitCardTransaction.findMany({
    where: { cardId },
    select: { type: true, amount: true },
  })

  let totalLoaded = 0
  let totalSpent = 0
  let totalReturned = 0

  for (const row of rows) {
    if (row.type === VirtualDebitCardTxType.LOAD) totalLoaded += row.amount
    else if (row.type === VirtualDebitCardTxType.EXPENSE) totalSpent += row.amount
    else if (row.type === VirtualDebitCardTxType.RETURN) totalReturned += row.amount
  }

  const balance = Math.round((totalLoaded - totalSpent - totalReturned + Number.EPSILON) * 100) / 100

  return tx.virtualDebitCard.update({
    where: { id: cardId },
    data: {
      totalLoaded: Math.round((totalLoaded + Number.EPSILON) * 100) / 100,
      totalSpent: Math.round((totalSpent + Number.EPSILON) * 100) / 100,
      totalReturned: Math.round((totalReturned + Number.EPSILON) * 100) / 100,
      balance,
    },
  })
}
