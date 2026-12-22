import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { requireDatabaseRoles } from "@/lib/authz"

export const runtime = "nodejs"
export const preferredRegion = "sin1"
export const dynamic = "force-dynamic"

const ALLOWED_DEPTS = ["ADMIN", "ACCOUNTS", "FINANCE"]

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: RouteParams) {
  try {
    const authz = await requireDatabaseRoles([])
    if (!authz.ok) return authz.response
    const isAuthorized = authz.actor.userDepartments.some((d) => ALLOWED_DEPTS.includes(d))
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const card = await prisma.virtualDebitCard.findUnique({
      where: { id },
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
        transactions: {
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          include: {
            lead: { select: { id: true, name: true } },
            financeAccount: { select: { id: true, name: true } },
            recordedBy: { select: { id: true, fullName: true } },
            transaction: { select: { id: true, voucherNo: true } },
          },
        },
      },
    })

    if (!card) {
      return NextResponse.json({ success: false, error: "Card not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: card })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  try {
    const authz = await requireDatabaseRoles([])
    if (!authz.ok) return authz.response
    const isAuthorized = authz.actor.userDepartments.some((d) => ALLOWED_DEPTS.includes(d))
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const body = await req.json()
    const updateData: Record<string, unknown> = {}
    if (typeof body?.cardName === "string" && body.cardName.trim()) {
      updateData.cardName = body.cardName.trim()
    }
    if (typeof body?.isActive === "boolean") {
      updateData.isActive = body.isActive
    }
    if (body?.notes !== undefined) {
      updateData.notes = typeof body.notes === "string" ? body.notes.trim() || null : null
    }

    const updated = await prisma.virtualDebitCard.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteParams) {
  try {
    const authz = await requireDatabaseRoles([])
    if (!authz.ok) return authz.response
    const isAuthorized = authz.actor.userDepartments.some((d) => ALLOWED_DEPTS.includes(d))
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const txCount = await prisma.virtualDebitCardTransaction.count({ where: { cardId: id } })
    if (txCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Cannot delete a card that has transactions. Disable it instead.",
        },
        { status: 400 }
      )
    }

    await prisma.virtualDebitCard.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
