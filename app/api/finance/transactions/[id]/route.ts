import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { auth } from "@clerk/nextjs/server"
import { assertDateNotLocked, WeekLockedError } from "@/lib/finance-week-lock"
import { recalculateAdvanceAccount } from "@/lib/advance-service"
import { recalculateVirtualDebitCard } from "@/lib/debit-cards"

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

async function isInterAccountTransferTx(id: string) {
  const existing = await prisma.transaction.findUnique({
    where: { id },
    select: {
      category: true,
      transferOutflow: { select: { id: true } },
      transferInflow: { select: { id: true } },
    },
  })
  return Boolean(
    existing &&
      (existing.category === "INTER_ACCOUNT_TRANSFER" ||
        existing.transferOutflow ||
        existing.transferInflow)
  )
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    if (!id) {
      return NextResponse.json({ success: false, error: "Missing transaction ID" }, { status: 400 })
    }

    if (await isInterAccountTransferTx(id)) {
      return NextResponse.json(
        { success: false, error: "Inter-account transfer entries cannot be edited individually. Delete and recreate the transfer in Inter-Account Transfers." },
        { status: 400 }
      )
    }

    const body = await request.json()
    const { type, category, particular, amount, financeAccountId, leadId, date, agreementId } = body

    const currentTx = await prisma.transaction.findUnique({
      where: { id },
      select: { date: true },
    })
    if (!currentTx) {
      return NextResponse.json({ success: false, error: "Transaction not found" }, { status: 404 })
    }
    await assertDateNotLocked(currentTx.date)

    const updateData: Record<string, any> = {}
    if (type !== undefined) updateData.type = type
    if (category !== undefined) updateData.category = category
    if (particular !== undefined) updateData.particular = particular
    if (amount !== undefined) updateData.amount = amount
    if (financeAccountId !== undefined) updateData.financeAccountId = financeAccountId
    if (leadId !== undefined) updateData.leadId = leadId || null
    if (date !== undefined) {
      const nextDate = new Date(date)
      await assertDateNotLocked(nextDate)
      updateData.date = nextDate
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const updatedTx = await tx.transaction.update({
        where: { id },
        data: updateData,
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
          financeAccount: true,
          recordedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
          vendorPayment: {
            select: {
              id: true,
              agreementId: true,
            },
          },
          virtualDebitCardTx: {
            select: {
              id: true,
              cardId: true,
            },
          },
          advanceTransaction: {
            select: {
              id: true,
              advanceAccountId: true,
            },
          },
          conveyanceRequest: {
            select: {
              id: true,
            },
          },
        },
      })

      if (updatedTx.vendorPayment) {
        const vpUpdate: Record<string, any> = {}
        if (amount !== undefined) vpUpdate.amount = amount
        if (date !== undefined) vpUpdate.paymentDate = new Date(date)
        if (agreementId && typeof agreementId === "string") {
          vpUpdate.agreementId = agreementId
        }
        if (Object.keys(vpUpdate).length > 0) {
          await tx.vendorPayment.update({
            where: { id: updatedTx.vendorPayment.id },
            data: vpUpdate,
          })
        }
      }

      if (updatedTx.virtualDebitCardTx) {
        const cardTxUpdate: Record<string, any> = {}
        if (amount !== undefined) cardTxUpdate.amount = amount
        if (date !== undefined) cardTxUpdate.date = new Date(date)
        if (particular !== undefined) cardTxUpdate.particular = particular
        if (Object.keys(cardTxUpdate).length > 0) {
          await tx.virtualDebitCardTransaction.update({
            where: { id: updatedTx.virtualDebitCardTx.id },
            data: cardTxUpdate,
          })
          const card = await recalculateVirtualDebitCard(tx, updatedTx.virtualDebitCardTx.cardId)
          if (card.balance < 0) {
            throw new Error("Insufficient card balance for this updated amount.")
          }
        }
      }

      if (updatedTx.advanceTransaction) {
        const advUpdate: Record<string, any> = {}
        if (amount !== undefined) advUpdate.amount = amount
        if (date !== undefined) advUpdate.date = new Date(date)
        if (Object.keys(advUpdate).length > 0) {
          await tx.advanceTransaction.update({
            where: { id: updatedTx.advanceTransaction.id },
            data: advUpdate,
          })
          const advAcc = await recalculateAdvanceAccount(tx, updatedTx.advanceTransaction.advanceAccountId)
          if (advAcc.balance < 0) {
            throw new Error("Advance balance cannot be negative.")
          }
        }
      }

      if (updatedTx.conveyanceRequest) {
        const convUpdate: Record<string, any> = {}
        if (amount !== undefined) {
          convUpdate.amount = amount
          convUpdate.approvedAmount = amount
        }
        if (financeAccountId !== undefined) {
          convUpdate.financeAccountId = financeAccountId
        }
        if (Object.keys(convUpdate).length > 0) {
          await tx.conveyanceRequest.update({
            where: { id: updatedTx.conveyanceRequest.id },
            data: convUpdate,
          })
        }
        if (amount !== undefined || date !== undefined || particular !== undefined) {
          await tx.conveyanceBill.updateMany({
            where: { requestId: updatedTx.conveyanceRequest.id },
            data: {
              ...(amount !== undefined ? { amount } : {}),
              ...(date !== undefined ? { date: new Date(date) } : {}),
              ...(particular !== undefined ? { purpose: particular } : {}),
            },
          })
        }
      }

      return updatedTx
    })

    return NextResponse.json({ success: true, data: transaction })
  } catch (error: unknown) {
    console.error(`[PATCH /api/finance/transactions/[id]] failed`, error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    if (!id) {
      return NextResponse.json({ success: false, error: "Missing transaction ID" }, { status: 400 })
    }

    if (await isInterAccountTransferTx(id)) {
      return NextResponse.json(
        { success: false, error: "Inter-account transfer entries must be deleted from Inter-Account Transfers so both accounts stay in sync." },
        { status: 400 }
      )
    }

    await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findUnique({
        where: { id },
        include: {
          vendorPayment: { select: { id: true, milestoneId: true } },
          virtualDebitCardTx: { select: { id: true, cardId: true } },
          advanceTransaction: { select: { id: true, advanceAccountId: true } },
          conveyanceRequest: { select: { id: true } },
        },
      })

      if (!existing) {
        throw new Error("Transaction not found")
      }

      await assertDateNotLocked(existing.date)

      if (existing.advanceTransaction) {
        await tx.advanceTransaction.delete({
          where: { id: existing.advanceTransaction.id },
        })
      }

      if (existing.conveyanceRequest) {
        await tx.conveyanceRequest.delete({
          where: { id: existing.conveyanceRequest.id },
        })
      }

      await tx.transaction.delete({
        where: { id },
      })

      // Recalculate Virtual Debit Card balance if this was a card load/return
      if (existing.virtualDebitCardTx) {
        const card = await recalculateVirtualDebitCard(tx, existing.virtualDebitCardTx.cardId)
        if (card.balance < 0) {
          throw new Error(
            "Cannot delete this card load because part of the loaded balance has already been spent or returned."
          )
        }
      }

      // Recalculate Advance Account balance if this was an advance entry
      if (existing.advanceTransaction) {
        const adv = await recalculateAdvanceAccount(tx, existing.advanceTransaction.advanceAccountId)
        if (adv.balance < 0) {
          throw new Error(
            "Cannot delete this advance entry because total returned would exceed total given."
          )
        }
      }

      // Re-check vendor milestone status if this was a vendor payment
      if (existing.vendorPayment?.milestoneId) {
        const remainingPayments = await tx.vendorPayment.aggregate({
          where: { milestoneId: existing.vendorPayment.milestoneId },
          _sum: { amount: true },
        })
        const milestone = await tx.vendorPaymentMilestone.findUnique({
          where: { id: existing.vendorPayment.milestoneId },
        })
        if (milestone && milestone.isPaid && (remainingPayments._sum.amount ?? 0) < milestone.amount) {
          await tx.vendorPaymentMilestone.update({
            where: { id: milestone.id },
            data: { isPaid: false, paidAt: null },
          })
        }
      }
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error(`[DELETE /api/finance/transactions/[id]] failed`, error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
