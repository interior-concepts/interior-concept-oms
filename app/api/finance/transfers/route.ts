import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { TransactionType } from '@/generated/prisma/client'
import { requireAccountsOrAdmin } from '@/lib/advance-service'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'
export const dynamic = 'force-dynamic'

export const INTER_ACCOUNT_TRANSFER_CATEGORY = 'INTER_ACCOUNT_TRANSFER'

async function getAccountBalances(db: Pick<typeof prisma, 'transaction'>) {
  const groups = await db.transaction.groupBy({
    by: ['financeAccountId', 'type'],
    where: { financeAccountId: { not: null } },
    _sum: { amount: true },
  })

  const balanceMap = new Map<string, number>()
  for (const g of groups) {
    if (!g.financeAccountId) continue
    const prev = balanceMap.get(g.financeAccountId) ?? 0
    const amt = g._sum.amount ?? 0
    balanceMap.set(
      g.financeAccountId,
      g.type === TransactionType.INFLOW ? prev + amt : prev - amt,
    )
  }
  return balanceMap
}

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const { searchParams } = new URL(request.url)
    const accountId = searchParams.get('accountId') || undefined
    const fromAccountId = searchParams.get('fromAccountId') || undefined
    const toAccountId = searchParams.get('toAccountId') || undefined
    const startDateStr = searchParams.get('startDate')
    const endDateStr = searchParams.get('endDate')
    const search = searchParams.get('search')?.trim() || ''

    const where: Record<string, unknown> = {}
    const andConditions: Record<string, unknown>[] = []

    if (accountId) {
      andConditions.push({
        OR: [{ fromAccountId: accountId }, { toAccountId: accountId }],
      })
    }
    if (fromAccountId) andConditions.push({ fromAccountId })
    if (toAccountId) andConditions.push({ toAccountId })

    if (startDateStr || endDateStr) {
      const dateFilter: Record<string, Date> = {}
      if (startDateStr) dateFilter.gte = new Date(startDateStr)
      if (endDateStr) {
        const end = new Date(endDateStr)
        end.setHours(23, 59, 59, 999)
        dateFilter.lte = end
      }
      andConditions.push({ date: dateFilter })
    }

    if (search) {
      andConditions.push({
        OR: [
          { particular: { contains: search, mode: 'insensitive' } },
          { note: { contains: search, mode: 'insensitive' } },
          { voucherNo: { contains: search, mode: 'insensitive' } },
          { fromAccount: { name: { contains: search, mode: 'insensitive' } } },
          { toAccount: { name: { contains: search, mode: 'insensitive' } } },
        ],
      })
    }

    if (andConditions.length > 0) {
      where.AND = andConditions
    }

    const [transfers, rawAccounts, balanceMap] = await Promise.all([
      prisma.interAccountTransfer.findMany({
        where,
        include: {
          fromAccount: { select: { id: true, name: true, isActive: true } },
          toAccount: { select: { id: true, name: true, isActive: true } },
          recordedBy: { select: { id: true, fullName: true } },
          outflowTransaction: { select: { id: true, voucherNo: true, serialNo: true } },
          inflowTransaction: { select: { id: true, voucherNo: true, serialNo: true } },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: 500,
      }),
      prisma.financeAccount.findMany({
        orderBy: { createdAt: 'asc' },
      }),
      getAccountBalances(prisma),
    ])

    const accounts = rawAccounts.map((acc) => ({
      ...acc,
      balance: balanceMap.get(acc.id) ?? 0,
    }))

    const totalTransferredAmount = transfers.reduce((sum, t) => sum + t.amount, 0)

    return NextResponse.json({
      success: true,
      data: {
        transfers,
        accounts,
        summary: {
          totalTransfersCount: transfers.length,
          totalTransferredAmount,
        },
      },
    })
  } catch (error: unknown) {
    console.error('[GET /api/finance/transfers] failed', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response
    const { actor } = authResult

    const body = (await request.json()) as {
      fromAccountId?: string
      toAccountId?: string
      amount?: number
      date?: string
      particular?: string
      note?: string
      voucherNo?: string
      imageUrl?: string
    }

    const fromAccountId = body.fromAccountId?.trim()
    const toAccountId = body.toAccountId?.trim()
    const amount = Number(body.amount)
    const particularInput = body.particular?.trim() || ''
    const note = body.note?.trim() || null
    const voucherNoInput = body.voucherNo?.trim() || null
    const imageUrl = body.imageUrl?.trim() || null
    const transferDate = body.date ? new Date(body.date) : new Date()

    if (!fromAccountId || !toAccountId) {
      return NextResponse.json(
        { success: false, error: 'Source and destination accounts are required' },
        { status: 400 },
      )
    }

    if (fromAccountId === toAccountId) {
      return NextResponse.json(
        { success: false, error: 'Source and destination accounts must be different' },
        { status: 400 },
      )
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Transfer amount must be greater than zero' },
        { status: 400 },
      )
    }

    if (Number.isNaN(transferDate.getTime())) {
      return NextResponse.json(
        { success: false, error: 'Invalid transfer date' },
        { status: 400 },
      )
    }

    const result = await prisma.$transaction(async (tx) => {
      const [fromAccount, toAccount] = await Promise.all([
        tx.financeAccount.findUnique({ where: { id: fromAccountId } }),
        tx.financeAccount.findUnique({ where: { id: toAccountId } }),
      ])

      if (!fromAccount || !fromAccount.isActive) {
        throw new Error('INVALID_SOURCE:Source account not found or inactive')
      }
      if (!toAccount || !toAccount.isActive) {
        throw new Error('INVALID_DEST:Destination account not found or inactive')
      }

      const sourceGroups = await tx.transaction.groupBy({
        by: ['type'],
        where: { financeAccountId: fromAccountId },
        _sum: { amount: true },
      })

      let sourceBalance = 0
      for (const g of sourceGroups) {
        const amt = g._sum.amount ?? 0
        sourceBalance += g.type === TransactionType.INFLOW ? amt : -amt
      }

      if (sourceBalance < amount) {
        throw new Error(
          `INSUFFICIENT_BALANCE:Insufficient balance in ${fromAccount.name} (Available: ৳${sourceBalance.toLocaleString('en-BD')}, Requested: ৳${amount.toLocaleString('en-BD')})`,
        )
      }

      const baseParticular =
        particularInput || `Transfer from ${fromAccount.name} to ${toAccount.name}`

      const outflowTx = await tx.transaction.create({
        data: {
          date: transferDate,
          type: TransactionType.OUTFLOW,
          category: INTER_ACCOUNT_TRANSFER_CATEGORY,
          particular: `Transfer to ${toAccount.name}${particularInput ? `: ${particularInput}` : ''}`,
          amount,
          financeAccountId: fromAccountId,
          recordedById: actor.id,
          imageUrl,
        },
      })

      const inflowTx = await tx.transaction.create({
        data: {
          date: transferDate,
          type: TransactionType.INFLOW,
          category: INTER_ACCOUNT_TRANSFER_CATEGORY,
          particular: `Transfer from ${fromAccount.name}${particularInput ? `: ${particularInput}` : ''}`,
          amount,
          financeAccountId: toAccountId,
          recordedById: actor.id,
          imageUrl,
        },
      })

      const outflowVoucher = `v-${String(outflowTx.serialNo).padStart(6, '0')}`
      const inflowVoucher = `v-${String(inflowTx.serialNo).padStart(6, '0')}`

      await Promise.all([
        tx.transaction.update({
          where: { id: outflowTx.id },
          data: { voucherNo: outflowVoucher },
        }),
        tx.transaction.update({
          where: { id: inflowTx.id },
          data: { voucherNo: inflowVoucher },
        }),
      ])

      const generatedTransferVoucher =
        voucherNoInput || `TRF-${String(outflowTx.serialNo).padStart(6, '0')}`

      return tx.interAccountTransfer.create({
        data: {
          date: transferDate,
          amount,
          fromAccountId,
          toAccountId,
          particular: baseParticular,
          voucherNo: generatedTransferVoucher,
          note,
          imageUrl,
          outflowTransactionId: outflowTx.id,
          inflowTransactionId: inflowTx.id,
          recordedById: actor.id,
        },
        include: {
          fromAccount: { select: { id: true, name: true, isActive: true } },
          toAccount: { select: { id: true, name: true, isActive: true } },
          recordedBy: { select: { id: true, fullName: true } },
          outflowTransaction: { select: { id: true, voucherNo: true, serialNo: true } },
          inflowTransaction: { select: { id: true, voucherNo: true, serialNo: true } },
        },
      })
    })

    return NextResponse.json({ success: true, data: result }, { status: 201 })
  } catch (error: unknown) {
    console.error('[POST /api/finance/transfers] failed', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    if (
      message.startsWith('INVALID_SOURCE:') ||
      message.startsWith('INVALID_DEST:') ||
      message.startsWith('INSUFFICIENT_BALANCE:')
    ) {
      return NextResponse.json(
        { success: false, error: message.split(':').slice(1).join(':') },
        { status: 400 },
      )
    }
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'A transfer with this voucher number already exists' },
        { status: 400 },
      )
    }
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
