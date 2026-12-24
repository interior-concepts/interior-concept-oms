import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { auth } from "@clerk/nextjs/server"
import { TransactionType, VirtualDebitCardTxType } from "@/generated/prisma/client"
import { DEFAULT_CATEGORY_LABELS } from "@/lib/finance-categories"
import { recalculateVirtualDebitCard } from "@/lib/debit-cards"
import { assertDateNotLocked, WeekLockedError } from "@/lib/finance-week-lock"

export const runtime = "nodejs"
export const preferredRegion = "sin1"
export const dynamic = "force-dynamic"

// Helper to get local DB user from Clerk auth
async function getDbUser() {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return null
  return prisma.user.findUnique({
    where: { clerkUserId },
    select: { id: true },
  })
}

export async function GET(request: NextRequest) {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const leadId = searchParams.get("leadId") || undefined
    const type = searchParams.get("type") as TransactionType | null
    const category = searchParams.get("category")
    const account = searchParams.get("account")
    const financeAccountId = searchParams.get("financeAccountId")
    const startDateStr = searchParams.get("startDate")
    const endDateStr = searchParams.get("endDate")

    // Build the where clause for filtering transactions
    const where: Record<string, unknown> = {}
    if (leadId === "__unallocated__") {
      where.leadId = null
    } else if (leadId) {
      where.leadId = leadId
    }
    if (type) where.type = type
    const parsedCategories = category
      ? category
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean)
      : []
    if (parsedCategories.length === 1) {
      where.category = parsedCategories[0]
    } else if (parsedCategories.length > 1) {
      where.category = { in: parsedCategories }
    } else {
      where.category = { not: "INTER_ACCOUNT_TRANSFER" }
    }
    if (financeAccountId) where.financeAccountId = financeAccountId

    let dateFilter: Record<string, Date> | undefined
    if (startDateStr || endDateStr) {
      dateFilter = {}
      if (startDateStr) dateFilter.gte = new Date(startDateStr)
      if (endDateStr) {
        // Set to end of day
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)
        dateFilter.lte = end
      }
      where.date = dateFilter
    }

    const shouldIncludeTransfers = !leadId && !type && !category
    const transferWhere: Record<string, unknown> = {}
    if (dateFilter) transferWhere.date = dateFilter
    if (financeAccountId) {
      transferWhere.OR = [
        { fromAccountId: financeAccountId },
        { toAccountId: financeAccountId },
      ]
    }

    // Run queries in parallel: filtered transactions + inter-account transfers + aggregate totals (all-time for balance)
    const [transactions, transfers, aggregates] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          lead: {
            select: {
              id: true,
              name: true,
              stage: true,
            },
          },
          recordedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
          collectedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
          visit: {
            select: {
              id: true,
              scheduledAt: true,
              visitFee: true,
            },
          },
          vendorPayment: {
            select: {
              id: true,
              agreementId: true,
              agreement: {
                select: {
                  id: true,
                  vendorId: true,
                  leadId: true,
                  vendor: {
                    select: {
                      id: true,
                      vendorName: true,
                      vendorType: true,
                    },
                  },
                },
              },
            },
          },
          virtualDebitCardTx: {
            select: {
              id: true,
              type: true,
              cardId: true,
              card: {
                select: {
                  id: true,
                  cardName: true,
                  cardNumber: true,
                  user: {
                    select: {
                      id: true,
                      fullName: true,
                    },
                  },
                },
              },
            },
          },
          advanceTransaction: {
            select: {
              id: true,
              type: true,
              user: { select: { id: true, fullName: true } },
              staffMember: { select: { id: true, name: true } },
            },
          },
          conveyanceRequest: {
            select: {
              id: true,
              category: true,
              requester: { select: { id: true, fullName: true } },
            },
          },
          financeAccount: true,
        },
        orderBy: [
          { date: "desc" },
          { serialNo: "desc" },
        ],
        // Allow full date-range view without silently cutting off older rows in the month
        take: startDateStr || endDateStr ? 5000 : 1000,
      }),
      shouldIncludeTransfers
        ? prisma.interAccountTransfer.findMany({
            where: transferWhere,
            include: {
              fromAccount: { select: { id: true, name: true } },
              toAccount: { select: { id: true, name: true } },
              recordedBy: { select: { id: true, fullName: true } },
            },
            orderBy: [
              { date: "desc" },
              { createdAt: "desc" },
            ],
            take: 500,
          })
        : Promise.resolve([]),
      // Single aggregation query for all-time balance (no filters applied here)
      prisma.transaction.groupBy({
        by: ["type", "financeAccountId"],
        _sum: {
          amount: true,
        },
      }),
    ])

    // Compute balances from aggregate
    let totalCashIn = 0
    let totalBankIn = 0
    let totalCashOut = 0
    let totalBankOut = 0

    // To properly map balances to "cash" vs "bank", we need to know the account type.
    // We will just fetch all accounts first to classify them.
    const allAccounts = await prisma.financeAccount.findMany()
    const accountTypeMap = new Map(allAccounts.map(a => [a.id, a.name.toUpperCase().includes('BANK') ? 'BANK' : 'CASH']))

    for (const group of aggregates) {
      if (!group.financeAccountId) continue
      const sum = group._sum.amount ?? 0
      const accType = accountTypeMap.get(group.financeAccountId) ?? 'CASH'
      if (group.type === "INFLOW") {
        if (accType === "CASH") totalCashIn += sum
        else totalBankIn += sum
      } else {
        if (accType === "CASH") totalCashOut += sum
        else totalBankOut += sum
      }
    }

    return NextResponse.json({
      success: true,
      data: transactions,
      transfers,
      balances: {
        cash: totalCashIn - totalCashOut,
        bank: totalBankIn - totalBankOut,
        total: (totalCashIn - totalCashOut) + (totalBankIn - totalBankOut),
      },
    })
  } catch (error: unknown) {
    console.error("[GET /api/finance/transactions] failed", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json() as {
      type: string
      category: string
      categoryLabel?: string
      particular: string
      amount: number
      financeAccountId?: string | null
      debitCardId?: string | null
      leadId?: string
      visitId?: string
      collectedById?: string
      date?: string
      imageUrl?: string
    }
    const { type, category, categoryLabel, particular, amount, financeAccountId, debitCardId, leadId, visitId, collectedById, date, imageUrl } = body

    if (!type || !category || !particular || typeof amount !== "number" || (!financeAccountId && !debitCardId)) {
      return NextResponse.json(
        { success: false, error: "Missing required fields (type, category, particular, amount, financeAccountId or debitCardId)" },
        { status: 400 }
      )
    }

    if (debitCardId && type !== "OUTFLOW") {
      return NextResponse.json(
        { success: false, error: "Virtual Debit Cards can only be used for Outflow (Expense) transactions." },
        { status: 400 }
      )
    }

    // If visitId is provided but no leadId, auto-fill leadId from the visit
    let resolvedLeadId = leadId || null
    if (visitId && !resolvedLeadId) {
      const visit = await prisma.visit.findUnique({
        where: { id: visitId },
        select: { leadId: true },
      })
      if (visit) resolvedLeadId = visit.leadId
    }

    let resolvedCategoryLabel = categoryLabel?.trim() || null
    if (!resolvedCategoryLabel) {
      const dbCat = await prisma.financeCategory.findUnique({
        where: { key: category },
        select: { label: true },
      })
      resolvedCategoryLabel = dbCat?.label ?? DEFAULT_CATEGORY_LABELS[category] ?? category
    }

    const txDate = date ? new Date(date) : new Date()
    await assertDateNotLocked(txDate)

    const updatedTransaction = await prisma.$transaction(async (tx) => {
      if (debitCardId) {
        const card = await tx.virtualDebitCard.findUnique({
          where: { id: debitCardId },
          select: { id: true, isActive: true, balance: true, cardName: true },
        })
        if (!card) {
          throw new Error("Virtual Debit Card not found")
        }
        if (!card.isActive) {
          throw new Error("This Virtual Debit Card is disabled")
        }
        if (card.balance < amount) {
          throw new Error(`Insufficient card balance. Available: ${card.balance.toLocaleString()} BDT`)
        }
      }

      const transaction = await tx.transaction.create({
        data: {
          type: type as any,
          category,
          categoryLabel: resolvedCategoryLabel,
          particular,
          amount,
          financeAccountId: debitCardId ? null : financeAccountId || null,
          leadId: resolvedLeadId,
          visitId: visitId || null,
          collectedById: collectedById || null,
          recordedById: user.id,
          date: txDate,
          imageUrl: imageUrl || null,
        }
      })

      const generatedVoucherNo = `v-${String(transaction.serialNo).padStart(6, '0')}`

      const updated = await tx.transaction.update({
        where: { id: transaction.id },
        data: { voucherNo: generatedVoucherNo },
        include: {
          lead: {
            select: {
              id: true,
              name: true,
            },
          },
          collectedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      })

      if (debitCardId) {
        await tx.virtualDebitCardTransaction.create({
          data: {
            cardId: debitCardId,
            type: VirtualDebitCardTxType.EXPENSE,
            amount,
            date: txDate,
            particular,
            category,
            categoryLabel: resolvedCategoryLabel,
            leadId: resolvedLeadId,
            transactionId: updated.id,
            receiptUrl: imageUrl || null,
            recordedById: user.id,
          },
        })
        await recalculateVirtualDebitCard(tx, debitCardId)
      }

      return updated
    })

    return NextResponse.json({ success: true, data: updatedTransaction }, { status: 201 })
  } catch (error: unknown) {
    console.error("[POST /api/finance/transactions] failed", error)
    if (error instanceof WeekLockedError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 423 })
    }
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json() as { id: string; imageUrl: string }
    const { id, imageUrl } = body

    if (!id || !imageUrl) {
      return NextResponse.json({ success: false, error: "Missing id or imageUrl" }, { status: 400 })
    }

    const transaction = await prisma.transaction.update({
      where: { id },
      data: { imageUrl },
    })

    return NextResponse.json({ success: true, data: transaction })
  } catch (error: unknown) {
    console.error("[PATCH /api/finance/transactions] failed", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
