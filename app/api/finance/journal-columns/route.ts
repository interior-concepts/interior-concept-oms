import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { auth } from "@clerk/nextjs/server"

export const runtime = "nodejs"
export const preferredRegion = "sin1"
export const dynamic = "force-dynamic"

const VALID_COLUMNS = new Set([
  "sl",
  "voucher",
  "date",
  "particulars",
  "project",
  "category",
  "account",
  "user",
  "recorder",
  "receipt",
  "inflow",
  "outflow",
])

async function getDbUser() {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return null
  return prisma.user.findUnique({
    where: { clerkUserId },
    select: { id: true, financeJournalColumns: true },
  })
}

export async function GET() {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    return NextResponse.json({
      success: true,
      columns: user.financeJournalColumns,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const rawColumns: unknown = body?.columns
    if (!Array.isArray(rawColumns)) {
      return NextResponse.json({ success: false, error: "columns must be an array" }, { status: 400 })
    }

    const cleaned = Array.from(
      new Set(
        rawColumns.filter((c): c is string => typeof c === "string" && VALID_COLUMNS.has(c))
      )
    )

    if (cleaned.length === 0) {
      return NextResponse.json(
        { success: false, error: "At least one column must be selected" },
        { status: 400 }
      )
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { financeJournalColumns: cleaned },
      select: { financeJournalColumns: true },
    })

    return NextResponse.json({
      success: true,
      columns: updated.financeJournalColumns,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { financeJournalColumns: [] },
    })

    return NextResponse.json({ success: true, columns: [] })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
