import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { requireDatabaseRoles } from "@/lib/authz"

export const runtime = "nodejs"
export const preferredRegion = "sin1"
export const dynamic = "force-dynamic"

const ALLOWED_DEPTS = ["ADMIN", "ACCOUNTS", "FINANCE"]

type RouteParams = { params: Promise<{ txId: string }> }

export async function DELETE(_req: NextRequest, { params }: RouteParams) {
  try {
    const authz = await requireDatabaseRoles([])
    if (!authz.ok) return authz.response
    const isAuthorized = authz.actor.userDepartments.some((d) => ALLOWED_DEPTS.includes(d))
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const { txId } = await params
    const cardTx = await prisma.virtualDebitCardTransaction.findUnique({
      where: { id: txId },
      include: { card: true },
    })

    if (!cardTx) {
      return NextResponse.json({ success: false, error: "Card transaction not found" }, { status: 404 })
    }

    if (cardTx.type === "LOAD" && cardTx.card.balance < cardTx.amount) {
      return NextResponse.json(
        {
          success: false,
          error: "Cannot delete this load because part of the loaded balance has already been spent.",
        },
        { status: 400 }
      )
    }

    await prisma.$transaction(async (tx) => {
      await tx.virtualDebitCardTransaction.delete({ where: { id: txId } })

      if (cardTx.transactionId) {
        await tx.transaction.delete({ where: { id: cardTx.transactionId } })
      }

      await tx.virtualDebitCard.update({
        where: { id: cardTx.cardId },
        data:
          cardTx.type === "LOAD"
            ? { balance: { decrement: cardTx.amount }, totalLoaded: { decrement: cardTx.amount } }
            : cardTx.type === "EXPENSE"
            ? { balance: { increment: cardTx.amount }, totalSpent: { decrement: cardTx.amount } }
            : { balance: { increment: cardTx.amount }, totalReturned: { decrement: cardTx.amount } },
      })
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
