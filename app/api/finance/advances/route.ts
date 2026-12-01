import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { AdvanceTransactionType, TransactionType } from '@/generated/prisma/client'
import {
  generateAdvanceVoucherNo,
  recalculateAdvanceAccount,
  requireAccountsOrAdmin,
} from '@/lib/advance-service'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'
export const dynamic = 'force-dynamic'

function buildFinanceParticular(
  type: AdvanceTransactionType,
  userName: string,
  purpose: string,
) {
  return type === 'GIVEN'
    ? `Advance given to ${userName}: ${purpose}`
    : `Advance returned by ${userName}: ${purpose}`
}

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId') || undefined
    const typeParam = searchParams.get('type') as AdvanceTransactionType | null
    const startDateStr = searchParams.get('startDate')
    const endDateStr = searchParams.get('endDate')
    const search = searchParams.get('search')?.trim() || ''

    const txWhere: Record<string, unknown> = {}
    if (userId) txWhere.staffMemberId = userId
    if (typeParam && (typeParam === 'GIVEN' || typeParam === 'RETURNED')) {
      txWhere.type = typeParam
    }

    if (startDateStr || endDateStr) {
      const dateFilter: Record<string, Date> = {}
      if (startDateStr) dateFilter.gte = new Date(startDateStr)
      if (endDateStr) {
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)
        dateFilter.lte = end
      }
      txWhere.date = dateFilter
    }

    if (search) {
      txWhere.OR = [
        { purpose: { contains: search, mode: 'insensitive' } },
        { note: { contains: search, mode: 'insensitive' } },
        { voucherNo: { contains: search, mode: 'insensitive' } },
        { paymentMethod: { contains: search, mode: 'insensitive' } },
        { financeAccount: { name: { contains: search, mode: 'insensitive' } } },
        { staffMember: { name: { contains: search, mode: 'insensitive' } } },
      ]
    }

    const [rawAccounts, rawTransactions, staffMembers, rawFinanceAccounts, txGroups] =
      await Promise.all([
        prisma.advanceAccount.findMany({
          include: {
            staffMember: { select: { id: true, name: true } },
            user: { select: { id: true, fullName: true, email: true, phone: true } },
          },
          orderBy: [{ balance: 'desc' }, { updatedAt: 'desc' }],
        }),
        prisma.advanceTransaction.findMany({
          where: txWhere,
          include: {
            staffMember: { select: { id: true, name: true } },
            user: { select: { id: true, fullName: true, email: true, phone: true } },
            recordedBy: {
              select: {
                id: true,
                fullName: true,
              },
            },
            financeAccount: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
          take: 500,
        }),
        prisma.advanceStaffMember.findMany({ orderBy: { name: 'asc' } }),
        prisma.financeAccount.findMany({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
        }),
        prisma.transaction.groupBy({
          by: ['financeAccountId', 'type'],
          where: { financeAccountId: { not: null } },
          _sum: { amount: true },
        }),
      ])

    const balanceMap = new Map<string, number>()
    for (const g of txGroups) {
      if (!g.financeAccountId) continue
      const current = balanceMap.get(g.financeAccountId) ?? 0
      const amt = g._sum.amount ?? 0
      balanceMap.set(
        g.financeAccountId,
        g.type === 'INFLOW' ? current + amt : current - amt,
      )
    }

    const financeAccounts = rawFinanceAccounts.map((acc) => ({
      id: acc.id,
      name: acc.name,
      balance: balanceMap.get(acc.id) ?? 0,
    }))

    const accounts = rawAccounts.map((account) => ({
      ...account,
      userId: account.staffMemberId || account.userId || '',
      user: {
        id: account.staffMember?.id || account.user?.id || '',
        fullName: account.staffMember?.name || account.user?.fullName || 'Unknown staff',
        email: account.user?.email || '',
        phone: account.user?.phone || '',
      },
    }))
    const transactions = rawTransactions.map((transaction) => ({
      ...transaction,
      userId: transaction.staffMemberId || transaction.userId || '',
      user: {
        id: transaction.staffMember?.id || transaction.user?.id || '',
        fullName: transaction.staffMember?.name || transaction.user?.fullName || 'Unknown staff',
        email: transaction.user?.email || '',
        phone: transaction.user?.phone || '',
      },
    }))
    const users = staffMembers.map((staff) => ({
      id: staff.id,
      fullName: staff.name,
      email: '',
      phone: '',
      userDepartments: [],
    }))

    let totalOutstanding = 0
    let totalGiven = 0
    let totalReturned = 0
    let activeHoldersCount = 0

    for (const acc of accounts) {
      totalOutstanding += acc.balance
      totalGiven += acc.totalGiven
      totalReturned += acc.totalReturned
      if (acc.balance > 0) activeHoldersCount += 1
    }

    return NextResponse.json({
      success: true,
      data: {
        accounts,
        transactions,
        users,
        financeAccounts,
        summary: {
          totalOutstanding,
          totalGiven,
          totalReturned,
          activeHoldersCount,
        },
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load advances'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const body = await request.json()
    const {
      staffMemberId,
      type,
      amount,
      date,
      financeAccountId,
      purpose,
      note,
    } = body

    if (!staffMemberId || typeof staffMemberId !== 'string') {
      return NextResponse.json(
        { success: false, error: 'User is required' },
        { status: 400 },
      )
    }

    if (type !== 'GIVEN' && type !== 'RETURNED') {
      return NextResponse.json(
        { success: false, error: 'Type must be GIVEN or RETURNED' },
        { status: 400 },
      )
    }

    if (!financeAccountId || typeof financeAccountId !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Account (Cash / Bank / etc.) is required' },
        { status: 400 },
      )
    }

    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Amount must be greater than 0' },
        { status: 400 },
      )
    }

    const trimmedPurpose = typeof purpose === 'string' ? purpose.trim() : ''
    if (!trimmedPurpose) {
      return NextResponse.json(
        { success: false, error: 'Purpose / particulars is required' },
        { status: 400 },
      )
    }

    const [targetStaff, financeAccount] = await Promise.all([
      prisma.advanceStaffMember.findUnique({
        where: { id: staffMemberId },
        select: { id: true, name: true },
      }),
      prisma.financeAccount.findUnique({
        where: { id: financeAccountId },
        select: { id: true, name: true, isActive: true },
      }),
    ])

    if (!targetStaff) {
      return NextResponse.json(
        { success: false, error: 'Selected user was not found' },
        { status: 404 },
      )
    }

    if (!financeAccount || !financeAccount.isActive) {
      return NextResponse.json(
        { success: false, error: 'Selected finance account was not found or is inactive' },
        { status: 404 },
      )
    }

    const txDate = date ? new Date(date) : new Date()
    if (Number.isNaN(txDate.getTime())) {
      return NextResponse.json(
        { success: false, error: 'Invalid date' },
        { status: 400 },
      )
    }

    const result = await prisma.$transaction(async (tx) => {
      const account = await tx.advanceAccount.upsert({
        where: { staffMemberId },
        create: {
          staffMemberId,
          totalGiven: 0,
          totalReturned: 0,
          balance: 0,
        },
        update: {},
      })

      if (type === 'RETURNED' && parsedAmount > account.balance) {
        throw new Error(
          `Return amount (${parsedAmount.toLocaleString()}) exceeds ${targetStaff.name}'s current due balance (${account.balance.toLocaleString()})`,
        )
      }

      const voucherNo = await generateAdvanceVoucherNo(tx)

      const financeTxType: TransactionType =
        type === 'GIVEN' ? 'OUTFLOW' : 'INFLOW'
      const financeCategory =
        type === 'GIVEN' ? 'STAFF_ADVANCE' : 'ADVANCE_RETURN'

      const financeTx = await tx.transaction.create({
        data: {
          date: txDate,
          type: financeTxType,
          particular: buildFinanceParticular(type, targetStaff.name, trimmedPurpose),
          amount: parsedAmount,
          recordedById: authResult.actor.id,
          category: financeCategory,
          voucherNo,
          financeAccountId: financeAccount.id,
        },
      })

      const createdTx = await tx.advanceTransaction.create({
        data: {
          advanceAccountId: account.id,
          staffMemberId,
          type,
          amount: parsedAmount,
          date: txDate,
          paymentMethod: financeAccount.name,
          financeAccountId: financeAccount.id,
          financeTransactionId: financeTx.id,
          purpose: trimmedPurpose,
          voucherNo,
          note: typeof note === 'string' && note.trim() ? note.trim() : null,
          recordedById: authResult.actor.id,
        },
        include: {
          staffMember: { select: { id: true, name: true } },
          user: { select: { id: true, fullName: true, email: true, phone: true } },
          recordedBy: {
            select: { id: true, fullName: true },
          },
          financeAccount: {
            select: { id: true, name: true },
          },
        },
      })

      const updatedAccount = await recalculateAdvanceAccount(tx, account.id)

      return { createdTx, updatedAccount }
    })

    return NextResponse.json(
      {
        success: true,
        data: {
          ...result.createdTx,
          userId: result.createdTx.staffMemberId,
          user: {
            id: result.createdTx.staffMember?.id || '',
            fullName: result.createdTx.staffMember?.name || '',
            email: '',
            phone: '',
          },
        },
        account: result.updatedAccount,
      },
      { status: 201 },
    )
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to record advance'
    const status = message.includes('exceeds') ? 400 : 500
    return NextResponse.json({ success: false, error: message }, { status })
  }
}
