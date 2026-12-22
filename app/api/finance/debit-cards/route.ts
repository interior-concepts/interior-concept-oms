import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { requireDatabaseRoles } from "@/lib/authz"
import { TransactionType, VirtualDebitCardTxType } from "@/generated/prisma/client"

export const runtime = "nodejs"
export const preferredRegion = "sin1"
export const dynamic = "force-dynamic"

const ALLOWED_DEPTS = ["ADMIN", "ACCOUNTS", "FINANCE"]

export async function GET() {
  try {
    const authz = await requireDatabaseRoles([])
    if (!authz.ok) return authz.response
    const isAuthorized = authz.actor.userDepartments.some((d) => ALLOWED_DEPTS.includes(d))
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const cards = await prisma.virtualDebitCard.findMany({
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            clerkUserId: true,
            userDepartments: {
              select: { department: { select: { id: true, name: true } } },
            },
          },
        },
        _count: {
          select: { transactions: true },
        },
      },
    })

    return NextResponse.json({ success: true, data: cards })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const authz = await requireDatabaseRoles([])
    if (!authz.ok) return authz.response
    const isAuthorized = authz.actor.userDepartments.some((d) => ALLOWED_DEPTS.includes(d))
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const body = await req.json()
    const userId = typeof body?.userId === "string" ? body.userId.trim() : ""
    const cardName = typeof body?.cardName === "string" ? body.cardName.trim() : ""
    const notes = typeof body?.notes === "string" ? body.notes.trim() || null : null
    const initialLoadAmount =
      body?.initialLoadAmount !== undefined && body?.initialLoadAmount !== ""
        ? Number(body.initialLoadAmount)
        : 0
    const financeAccountId =
      typeof body?.financeAccountId === "string" ? body.financeAccountId.trim() : ""
    const loadDate = body?.date ? new Date(body.date) : new Date()

    if (!userId) {
      return NextResponse.json({ success: false, error: "userId is required" }, { status: 400 })
    }
    if (Number.isNaN(initialLoadAmount) || initialLoadAmount < 0) {
      return NextResponse.json(
        { success: false, error: "initialLoadAmount must be 0 or greater" },
        { status: 400 }
      )
    }
    if (initialLoadAmount > 0 && !financeAccountId) {
      return NextResponse.json(
        { success: false, error: "Please select a Finance Account to load funds from" },
        { status: 400 }
      )
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true },
    })
    if (!targetUser) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 })
    }

    const resolvedCardName = cardName || `${targetUser.fullName} Card`

    const created = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.virtualDebitCard.count()
      const cardNumber = `VDC-${String(existingCount + 1).padStart(4, "0")}-${Math.floor(
        100 + Math.random() * 900
      )}`

      const card = await tx.virtualDebitCard.create({
        data: {
          cardNumber,
          cardName: resolvedCardName,
          userId,
          notes,
          balance: initialLoadAmount,
          totalLoaded: initialLoadAmount,
        },
      })

      if (initialLoadAmount > 0) {
        const createdTx = await tx.transaction.create({
          data: {
            type: TransactionType.OUTFLOW,
            category: "VIRTUAL_DEBIT_CARD_LOAD",
            categoryLabel: "Virtual Debit Card Load",
            particular: `Card Load – ${targetUser.fullName} (${resolvedCardName})`,
            amount: initialLoadAmount,
            date: loadDate,
            financeAccountId,
            recordedById: authz.actor.id,
          },
        })

        const voucherNo = `v-${String(createdTx.serialNo).padStart(6, "0")}`
        await tx.transaction.update({
          where: { id: createdTx.id },
          data: { voucherNo },
        })

        await tx.virtualDebitCardTransaction.create({
          data: {
            cardId: card.id,
            type: VirtualDebitCardTxType.LOAD,
            amount: initialLoadAmount,
            date: loadDate,
            particular: `Initial Card Load (${resolvedCardName})`,
            financeAccountId,
            transactionId: createdTx.id,
            recordedById: authz.actor.id,
          },
        })
      }

      return tx.virtualDebitCard.findUniqueOrThrow({
        where: { id: card.id },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              clerkUserId: true,
              userDepartments: {
                select: { department: { select: { id: true, name: true } } },
              },
            },
          },
          _count: { select: { transactions: true } },
        },
      })
    })

    return NextResponse.json({ success: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
