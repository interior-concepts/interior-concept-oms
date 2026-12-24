import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAccountsOrAdmin } from '@/lib/advance-service'
import {
  dhakaDateKeyToStart,
  getBusinessWeekBounds,
} from '@/lib/finance-week-lock'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const body = await request.json()
    const { weekStartKey, actualClosing, notes } = body as {
      weekStartKey?: string
      actualClosing?: number | string | null
      notes?: string
    }

    if (!weekStartKey || !/^\d{4}-\d{2}-\d{2}$/.test(weekStartKey)) {
      return NextResponse.json(
        { success: false, error: 'Valid weekStartKey (YYYY-MM-DD) is required' },
        { status: 400 },
      )
    }

    const bounds = getBusinessWeekBounds(dhakaDateKeyToStart(weekStartKey))

    const [allAccounts, priorGroups, weekTransactions] = await Promise.all([
      prisma.financeAccount.findMany({ orderBy: { name: 'asc' } }),
      prisma.transaction.groupBy({
        by: ['financeAccountId', 'type'],
        where: { date: { lt: bounds.weekStart } },
        _sum: { amount: true },
      }),
      prisma.transaction.findMany({
        where: {
          date: { gte: bounds.weekStart, lte: bounds.weekEnd },
        },
        select: {
          financeAccountId: true,
          type: true,
          category: true,
          amount: true,
        },
      }),
    ])

    const accountMap = new Map<
      string,
      {
        accountId: string
        accountName: string
        openingBalance: number
        inflow: number
        outflow: number
        closingBalance: number
      }
    >()

    for (const acc of allAccounts) {
      accountMap.set(acc.id, {
        accountId: acc.id,
        accountName: acc.name,
        openingBalance: 0,
        inflow: 0,
        outflow: 0,
        closingBalance: 0,
      })
    }

    let openingBalance = 0
    for (const g of priorGroups) {
      const sum = g._sum.amount ?? 0
      const delta = g.type === 'INFLOW' ? sum : -sum
      openingBalance += delta
      if (g.financeAccountId) {
        const entry = accountMap.get(g.financeAccountId)
        if (entry) {
          entry.openingBalance += delta
          entry.closingBalance += delta
        }
      }
    }

    let totalInflow = 0
    let totalOutflow = 0

    for (const tx of weekTransactions) {
      const isTransfer = tx.category === 'INTER_ACCOUNT_TRANSFER'
      if (tx.type === 'INFLOW') {
        if (!isTransfer) totalInflow += tx.amount
        if (tx.financeAccountId) {
          const entry = accountMap.get(tx.financeAccountId)
          if (entry) {
            entry.inflow += tx.amount
            entry.closingBalance += tx.amount
          }
        }
      } else {
        if (!isTransfer) totalOutflow += tx.amount
        if (tx.financeAccountId) {
          const entry = accountMap.get(tx.financeAccountId)
          if (entry) {
            entry.outflow += tx.amount
            entry.closingBalance -= tx.amount
          }
        }
      }
    }

    const closingBalance = openingBalance + totalInflow - totalOutflow
    const parsedActual =
      actualClosing !== undefined && actualClosing !== null && actualClosing !== ''
        ? Number(actualClosing)
        : null

    if (parsedActual !== null && !Number.isFinite(parsedActual)) {
      return NextResponse.json(
        { success: false, error: 'Actual closing balance must be a valid number' },
        { status: 400 },
      )
    }

    const variance = parsedActual !== null ? parsedActual - closingBalance : null
    const accountSnapshots = Array.from(accountMap.values())

    const saved = await prisma.financeWeeklyClose.upsert({
      where: { weekStart: bounds.weekStart },
      create: {
        weekStart: bounds.weekStart,
        weekEnd: bounds.weekEnd,
        weekLabel: bounds.weekLabel,
        openingBalance,
        totalInflow,
        totalOutflow,
        closingBalance,
        actualClosing: parsedActual,
        variance,
        accountSnapshots,
        notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
        isLocked: true,
        closedById: authResult.actor.id,
        closedAt: new Date(),
      },
      update: {
        weekEnd: bounds.weekEnd,
        weekLabel: bounds.weekLabel,
        openingBalance,
        totalInflow,
        totalOutflow,
        closingBalance,
        actualClosing: parsedActual,
        variance,
        accountSnapshots,
        notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
        isLocked: true,
        closedById: authResult.actor.id,
        closedAt: new Date(),
        reopenedById: null,
        reopenedAt: null,
      },
      include: {
        closedBy: { select: { id: true, fullName: true } },
      },
    })

    return NextResponse.json({ success: true, data: saved })
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to close weekly period'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const isAdmin = authResult.actor.departments.includes('ADMIN')
    if (!isAdmin) {
      return NextResponse.json(
        { success: false, error: 'Only Admin can re-open a locked week' },
        { status: 403 },
      )
    }

    const body = await request.json()
    const { id, action } = body as { id?: string; action?: 'REOPEN' | 'RELOCK' }
    if (!id || (action !== 'REOPEN' && action !== 'RELOCK')) {
      return NextResponse.json(
        { success: false, error: 'id and action (REOPEN or RELOCK) are required' },
        { status: 400 },
      )
    }

    const updated = await prisma.financeWeeklyClose.update({
      where: { id },
      data:
        action === 'REOPEN'
          ? {
              isLocked: false,
              reopenedById: authResult.actor.id,
              reopenedAt: new Date(),
            }
          : {
              isLocked: true,
              reopenedById: null,
              reopenedAt: null,
            },
      include: {
        closedBy: { select: { id: true, fullName: true } },
      },
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to update weekly lock'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
