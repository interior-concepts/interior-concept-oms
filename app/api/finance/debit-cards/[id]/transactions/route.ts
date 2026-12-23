import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { requireDatabaseRoles } from "@/lib/authz"
import { TransactionType, VirtualDebitCardTxType } from "@/generated/prisma/client"
import { DEFAULT_CATEGORY_LABELS } from "@/lib/finance-categories"

export const runtime = "nodejs"
export const preferredRegion = "sin1"
export const dynamic = "force-dynamic"

const ALLOWED_DEPTS = ["ADMIN", "ACCOUNTS", "FINANCE"]

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const authz = await requireDatabaseRoles([])
    if (!authz.ok) return authz.response
    const isAuthorized = authz.actor.userDepartments.some((d) => ALLOWED_DEPTS.includes(d))
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const { id: cardId } = await params
    const body = await req.json()
    const txType = body?.type as VirtualDebitCardTxType
    const amount = Number(body?.amount)
    const date = body?.date ? new Date(body.date) : new Date()
    const particularInput = typeof body?.particular === "string" ? body.particular.trim() : ""
    const financeAccountId =
      typeof body?.financeAccountId === "string" ? body.financeAccountId.trim() : ""
    const leadId = typeof body?.leadId === "string" && body.leadId !== "none" ? body.leadId : null
    const category = typeof body?.category === "string" ? body.category.trim() : null
    const categoryLabelInput =
      typeof body?.categoryLabel === "string" ? body.categoryLabel.trim() : null
    const receiptUrl = typeof body?.receiptUrl === "string" ? body.receiptUrl.trim() || null : null

    if (!["LOAD", "EXPENSE", "RETURN"].includes(txType)) {
      return NextResponse.json({ success: false, error: "Invalid transaction type" }, { status: 400 })
    }
    if (Number.isNaN(amount) || amount <= 0) {
      return NextResponse.json({ success: false, error: "Amount must be > 0" }, { status: 400 })
    }

    const card = await prisma.virtualDebitCard.findUnique({
      where: { id: cardId },
      include: {
        user: { select: { id: true, fullName: true } },
      },
    })
    if (!card) {
      return NextResponse.json({ success: false, error: "Card not found" }, { status: 404 })
    }
    if (!card.isActive && txType !== "RETURN") {
      return NextResponse.json(
        { success: false, error: "This Virtual Debit Card is disabled" },
        { status: 400 }
      )
    }

    if ((txType === "LOAD" || txType === "RETURN") && !financeAccountId) {
      return NextResponse.json(
        { success: false, error: "Please select a Finance Account (Cash / Bank)" },
        { status: 400 }
      )
    }

    if ((txType === "EXPENSE" || txType === "RETURN") && card.balance < amount) {
      return NextResponse.json(
        {
          success: false,
          error: `Insufficient card balance. Available: ${card.balance.toLocaleString()} BDT`,
        },
        { status: 400 }
      )
    }

    if (txType === "EXPENSE" && !particularInput) {
      return NextResponse.json(
        { success: false, error: "Particulars / description is required for expenses" },
        { status: 400 }
      )
    }

    let resolvedCategoryLabel = categoryLabelInput
    if (txType === "EXPENSE" && category && !resolvedCategoryLabel) {
      const dbCat = await prisma.financeCategory.findUnique({
        where: { key: category },
        select: { label: true },
      })
      resolvedCategoryLabel = dbCat?.label ?? DEFAULT_CATEGORY_LABELS[category] ?? category
    }

    const result = await prisma.$transaction(async (tx) => {
      let linkedTransactionId: string | null = null

      if (txType === "LOAD") {
        // Counts as an OUTFLOW on the Finance page & Total Outflow
        const createdTx = await tx.transaction.create({
          data: {
            type: TransactionType.OUTFLOW,
            category: "VIRTUAL_DEBIT_CARD_LOAD",
            categoryLabel: "Virtual Debit Card Load",
            particular: particularInput
              ? `Card Load – ${card.user.fullName} (${card.cardName}): ${particularInput}`
              : `Card Load – ${card.user.fullName} (${card.cardName})`,
            amount,
            date,
            financeAccountId,
            recordedById: authz.actor.id,
            imageUrl: receiptUrl,
          },
        })
        const voucherNo = `v-${String(createdTx.serialNo).padStart(6, "0")}`
        await tx.transaction.update({
          where: { id: createdTx.id },
          data: { voucherNo },
        })
        linkedTransactionId = createdTx.id
      } else if (txType === "EXPENSE") {
        // Logs expense on Finance & Project Reports without deducting Cash/Bank (financeAccountId: null)
        const createdTx = await tx.transaction.create({
          data: {
            type: TransactionType.OUTFLOW,
            category: category || "OTHERS",
            categoryLabel: resolvedCategoryLabel || "Others",
            particular: particularInput,
            amount,
            date,
            leadId,
            financeAccountId: null,
            recordedById: authz.actor.id,
            imageUrl: receiptUrl,
          },
        })
        const voucherNo = `v-${String(createdTx.serialNo).padStart(6, "0")}`
        await tx.transaction.update({
          where: { id: createdTx.id },
          data: { voucherNo },
        })
        linkedTransactionId = createdTx.id
      } else if (txType === "RETURN") {
        const createdTx = await tx.transaction.create({
          data: {
            type: TransactionType.INFLOW,
            category: "VIRTUAL_DEBIT_CARD_RETURN",
            categoryLabel: "Virtual Debit Card Return",
            particular: particularInput
              ? `Card Return – ${card.user.fullName} (${card.cardName}): ${particularInput}`
              : `Card Return – ${card.user.fullName} (${card.cardName})`,
            amount,
            date,
            financeAccountId,
            recordedById: authz.actor.id,
            imageUrl: receiptUrl,
          },
        })
        const voucherNo = `v-${String(createdTx.serialNo).padStart(6, "0")}`
        await tx.transaction.update({
          where: { id: createdTx.id },
          data: { voucherNo },
        })
        linkedTransactionId = createdTx.id
      }

      const cardTx = await tx.virtualDebitCardTransaction.create({
        data: {
          cardId,
          type: txType,
          amount,
          date,
          particular:
            particularInput ||
            (txType === "LOAD"
              ? `Card Load (${card.cardName})`
              : `Balance Returned (${card.cardName})`),
          category: txType === "EXPENSE" ? category || "OTHERS" : null,
          categoryLabel: txType === "EXPENSE" ? resolvedCategoryLabel || "Others" : null,
          leadId: txType === "EXPENSE" ? leadId : null,
          financeAccountId: txType === "EXPENSE" ? null : financeAccountId,
          transactionId: linkedTransactionId,
          receiptUrl,
          recordedById: authz.actor.id,
        },
        include: {
          lead: { select: { id: true, name: true } },
          financeAccount: { select: { id: true, name: true } },
          recordedBy: { select: { id: true, fullName: true } },
          transaction: { select: { id: true, voucherNo: true } },
        },
      })

      await tx.virtualDebitCard.update({
        where: { id: cardId },
        data:
          txType === "LOAD"
            ? { balance: { increment: amount }, totalLoaded: { increment: amount } }
            : txType === "EXPENSE"
            ? { balance: { decrement: amount }, totalSpent: { increment: amount } }
            : { balance: { decrement: amount }, totalReturned: { increment: amount } },
      })

      return cardTx
    })

    return NextResponse.json({ success: true, data: result }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
