import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { ConveyanceCategory, Prisma, TransactionType, VirtualDebitCardTxType } from '@/generated/prisma/client'
import { canRequestConveyance, getConveyanceActor, isConveyanceAccounts, parseConveyanceRange } from '@/lib/conveyance'
import { ConveyanceCategoryValue, parseCategorizedConveyanceBills, takaAmountInWords } from '@/lib/conveyance-bills'
import { recalculateVirtualDebitCard } from '@/lib/debit-cards'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'
const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100
const VALID_CATEGORIES = new Set<ConveyanceCategoryValue>(['TRAVEL', 'FOOD', 'MOBILE_BILL'])

export async function GET(request: NextRequest) {
  const actor = await getConveyanceActor()
  if (!actor) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  const params = request.nextUrl.searchParams
  const manage = params.get('view') === 'accounts'
  if (manage && !isConveyanceAccounts(actor)) return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 })
  const date = parseConveyanceRange(params.get('startDate'), params.get('endDate'))
  if (!date) return NextResponse.json({ success: false, error: 'Invalid date range' }, { status: 400 })
  const billWhere: Prisma.ConveyanceBillWhereInput = { date }
  const where: Prisma.ConveyanceRequestWhereInput = { bills: { some: billWhere } }
  if (!manage) where.requesterId = actor.id
  const status = params.get('status')
  if (manage && status && status !== 'ALL') where.status = status
  const categoryParam = params.get('category')
  if (categoryParam && VALID_CATEGORIES.has(categoryParam as ConveyanceCategoryValue)) {
    where.category = categoryParam as ConveyanceCategory
  }
  const requesterId = manage ? params.get('receivedBy') : null
  if (requesterId) where.requesterId = requesterId
  const voucher = manage ? params.get('voucher')?.trim() : ''
  if (voucher) where.voucherNo = { contains: voucher, mode: 'insensitive' }

  const requests = await prisma.conveyanceRequest.findMany({
    where,
    include: {
      requester: { select: { id: true, fullName: true, email: true, userDepartments: { select: { department: { select: { name: true } } } } } },
      reviewedBy: { select: { fullName: true } },
      financeAccount: { select: { id: true, name: true } },
      transaction: { select: { id: true, voucherNo: true } },
      bills: { where: billWhere, orderBy: { date: 'desc' } },
    },
    orderBy: { createdAt: 'desc' },
  })
  const users = manage
    ? await prisma.user.findMany({ where: { isActive: true }, select: { id: true, fullName: true, email: true }, orderBy: { fullName: 'asc' } })
    : []

  const billRows = requests.flatMap((row) => row.bills.map((bill) => ({
    ...bill,
    requestId: row.id,
    category: row.category,
    clientName: row.clientName,
    clientLocation: row.clientLocation,
    submittedAt: row.createdAt,
    requester: row.requester,
    status: row.status,
    voucherNo: row.voucherNo,
    accountsNote: row.accountsNote,
    reviewedBy: row.reviewedBy,
    financeAccount: row.financeAccount,
    transactionId: row.transactionId,
  })))
  const userTotalsMap = new Map<string, { userId: string; name: string; count: number; requestCount: Set<string>; amount: number; approvedAmount: number; paidAmount: number }>()
  const dateGroupsMap = new Map<string, { date: string; count: number; requestIds: Set<string>; amount: number; approvedAmount: number; paidAmount: number; bills: typeof billRows }>()
  const categoryTotals: Record<ConveyanceCategoryValue, { count: number; amount: number }> = {
    TRAVEL: { count: 0, amount: 0 },
    FOOD: { count: 0, amount: 0 },
    MOBILE_BILL: { count: 0, amount: 0 },
  }
  for (const bill of billRows) {
    const catKey = (bill.category as ConveyanceCategoryValue) || 'TRAVEL'
    if (categoryTotals[catKey]) {
      categoryTotals[catKey].count += 1
      categoryTotals[catKey].amount = roundMoney(categoryTotals[catKey].amount + bill.amount)
    }

    const total = userTotalsMap.get(bill.requester.id) ?? { userId: bill.requester.id, name: bill.requester.fullName, count: 0, requestCount: new Set<string>(), amount: 0, approvedAmount: 0, paidAmount: 0 }
    total.count += 1
    total.requestCount.add(bill.requestId)
    total.amount += bill.amount
    if (bill.status === 'APPROVED' || bill.status === 'PAID') total.approvedAmount += bill.amount
    if (bill.status === 'PAID') total.paidAmount += bill.amount
    userTotalsMap.set(bill.requester.id, total)

    const day = bill.date.toISOString().slice(0, 10)
    const group = dateGroupsMap.get(day) ?? { date: day, count: 0, requestIds: new Set<string>(), amount: 0, approvedAmount: 0, paidAmount: 0, bills: [] }
    group.count += 1
    group.requestIds.add(bill.requestId)
    group.amount += bill.amount
    if (bill.status === 'APPROVED' || bill.status === 'PAID') group.approvedAmount += bill.amount
    if (bill.status === 'PAID') group.paidAmount += bill.amount
    group.bills.push(bill)
    dateGroupsMap.set(day, group)
  }
  const userTotals = [...userTotalsMap.values()].map(({ requestCount, ...row }) => ({ ...row, requestCount: requestCount.size, amount: roundMoney(row.amount), approvedAmount: roundMoney(row.approvedAmount), paidAmount: roundMoney(row.paidAmount) })).sort((a, b) => b.paidAmount - a.paidAmount || a.name.localeCompare(b.name))
  const dateGroups = [...dateGroupsMap.values()].map(({ requestIds, ...row }) => ({ ...row, requestCount: requestIds.size, amount: roundMoney(row.amount), approvedAmount: roundMoney(row.approvedAmount), paidAmount: roundMoney(row.paidAmount) }))
  const monthGroups = new Map<string, typeof dateGroups>()
  for (const group of dateGroups) {
    const month = group.date.slice(0, 7)
    monthGroups.set(month, [...(monthGroups.get(month) ?? []), group])
  }
  const totals = {
    count: requests.length,
    billCount: billRows.length,
    amount: roundMoney(billRows.reduce((sum, bill) => sum + bill.amount, 0)),
    approvedAmount: roundMoney(billRows.reduce((sum, bill) => sum + (bill.status === 'APPROVED' || bill.status === 'PAID' ? bill.amount : 0), 0)),
    paidAmount: roundMoney(billRows.reduce((sum, bill) => sum + (bill.status === 'PAID' ? bill.amount : 0), 0)),
  }
  const responseRequests = requests.map((row) => ({ ...row, amountInWords: takaAmountInWords(row.amount) }))
  return NextResponse.json({ success: true, requests: responseRequests, users, totals, categoryTotals, userTotals, dateGroups, monthGroups: [...monthGroups.entries()].map(([month, dates]) => ({ month, dates })) })
}

export async function POST(request: NextRequest) {
  const actor = await getConveyanceActor()
  if (!actor) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const isAccountsActor = isConveyanceAccounts(actor)
  const requestedUserId = typeof body?.requesterId === 'string' ? body.requesterId.trim() : ''

  if (!canRequestConveyance(actor) && !isAccountsActor) {
    return NextResponse.json({ success: false, error: 'Accounts users cannot submit employee conveyance requests.' }, { status: 403 })
  }

  let targetRequesterId = actor.id
  let targetRequesterName = actor.fullName
  if (isAccountsActor && requestedUserId) {
    const targetUser = await prisma.user.findUnique({ where: { id: requestedUserId }, select: { id: true, fullName: true } })
    if (!targetUser) {
      return NextResponse.json({ success: false, error: 'Selected user not found.' }, { status: 404 })
    }
    targetRequesterId = targetUser.id
    targetRequesterName = targetUser.fullName
  } else if (!canRequestConveyance(actor)) {
    return NextResponse.json({ success: false, error: 'Please select a user to record conveyance for.' }, { status: 400 })
  }

  const rawCategory = typeof body?.category === 'string' ? body.category.trim().toUpperCase() : 'TRAVEL'
  if (!VALID_CATEGORIES.has(rawCategory as ConveyanceCategoryValue)) {
    return NextResponse.json({ success: false, error: 'Invalid conveyance category.' }, { status: 400 })
  }
  const category = rawCategory as ConveyanceCategoryValue

  const financeAccountId = typeof body?.financeAccountId === 'string' ? body.financeAccountId.trim() : ''
  const debitCardId = typeof body?.debitCardId === 'string' ? body.debitCardId.trim() : ''
  const particularsInput = typeof body?.particulars === 'string' ? body.particulars.trim() : ''

  if (isAccountsActor && !financeAccountId && !debitCardId) {
    return NextResponse.json({ success: false, error: 'Please select a Payment Account (Cash / Bank) or User Debit Card.' }, { status: 400 })
  }
  if (!debitCardId && financeAccountId) {
    const accExists = await prisma.financeAccount.findUnique({ where: { id: financeAccountId }, select: { id: true } })
    if (!accExists) {
      return NextResponse.json({ success: false, error: 'Selected Payment Account not found.' }, { status: 400 })
    }
  }

  const clientName = typeof body?.clientName === 'string' ? body.clientName.trim() : ''
  const clientLocation = typeof body?.clientLocation === 'string' ? body.clientLocation.trim() : ''
  const parsed = parseCategorizedConveyanceBills(category, body?.bills)

  if (category === 'TRAVEL' && (!clientName || clientName.length > 250 || !clientLocation || clientLocation.length > 500 || !parsed)) {
    return NextResponse.json({ success: false, error: 'Enter the client name and project address, then complete every travel bill row with valid details and amount.' }, { status: 400 })
  }
  if (category !== 'TRAVEL' && !parsed) {
    return NextResponse.json(
      {
        success: false,
        error:
          category === 'FOOD'
            ? 'Select meal time (Breakfast / Lunch / Dinner / Snacks) and enter a valid amount.'
            : 'Enter phone number, purpose of call, type (Internet / Others / Call), and a valid amount.',
      },
      { status: 400 },
    )
  }

  const resolvedClientName =
    category === 'TRAVEL'
      ? clientName
      : category === 'FOOD'
      ? 'Food Conveyance'
      : 'Mobile Bill Conveyance'
  const resolvedClientLocation =
    category === 'TRAVEL'
      ? clientLocation
      : particularsInput ||
        (category === 'FOOD'
          ? parsed!.bills.map((b) => b.from).join(', ').slice(0, 450)
          : parsed!.bills.map((b) => `${b.phoneNumber} (${b.to})`).join(', ').slice(0, 450))

  const catLabel =
    category === 'TRAVEL' ? 'Travel Conveyance' : category === 'FOOD' ? 'Food Conveyance' : 'Mobile Bill Conveyance'
  const defaultTxParticular =
    particularsInput ||
    `${catLabel} – ${targetRequesterName} (${parsed!.bills.map((b) => b.purpose).filter(Boolean).join('; ').slice(0, 180) || resolvedClientLocation})`
  const firstBillDate = parsed!.bills[0]?.date ? new Date(`${parsed!.bills[0].date}T00:00:00.000Z`) : new Date()

  const created = await prisma.$transaction(async (tx) => {
    let linkedTxId: string | null = null
    let linkedVoucherNo: string | null = null
    const isPaid = Boolean(financeAccountId || debitCardId)

    if (debitCardId) {
      const card = await tx.virtualDebitCard.findUnique({
        where: { id: debitCardId },
        select: { id: true, isActive: true, balance: true },
      })
      if (!card) throw new Error('Virtual Debit Card not found')
      if (!card.isActive) throw new Error('This Virtual Debit Card is disabled')
      if (card.balance < parsed!.total) {
        throw new Error(`Insufficient card balance. Available: ${card.balance.toLocaleString()} BDT`)
      }
    }

    if (isPaid) {
      const financeTx = await tx.transaction.create({
        data: {
          type: TransactionType.OUTFLOW,
          category: 'CONVEYANCE',
          categoryLabel: catLabel,
          particular: defaultTxParticular,
          amount: parsed!.total,
          date: firstBillDate,
          financeAccountId: debitCardId ? null : financeAccountId,
          recordedById: actor.id,
        },
      })
      linkedVoucherNo = `v-${String(financeTx.serialNo).padStart(6, '0')}`
      await tx.transaction.update({
        where: { id: financeTx.id },
        data: { voucherNo: linkedVoucherNo },
      })
      linkedTxId = financeTx.id

      if (debitCardId) {
        await tx.virtualDebitCardTransaction.create({
          data: {
            cardId: debitCardId,
            type: VirtualDebitCardTxType.EXPENSE,
            amount: parsed!.total,
            date: firstBillDate,
            particular: defaultTxParticular,
            category: 'CONVEYANCE',
            categoryLabel: catLabel,
            transactionId: financeTx.id,
            recordedById: actor.id,
          },
        })
        await recalculateVirtualDebitCard(tx, debitCardId)
      }
    }

    return tx.conveyanceRequest.create({
      data: {
        requesterId: targetRequesterId,
        category: category as ConveyanceCategory,
        amount: parsed!.total,
        approvedAmount: isPaid ? parsed!.total : null,
        status: isPaid ? 'PAID' : 'PENDING',
        voucherNo: linkedVoucherNo,
        reviewedById: isPaid ? actor.id : null,
        reviewedAt: isPaid ? new Date() : null,
        financeAccountId: debitCardId ? null : financeAccountId || null,
        transactionId: linkedTxId,
        clientName: resolvedClientName,
        clientLocation: resolvedClientLocation,
        bills: {
          create: parsed!.bills.map((bill) => ({
            date: new Date(`${bill.date}T00:00:00.000Z`),
            from: bill.from,
            to: bill.to,
            mode: bill.mode,
            purpose: particularsInput || bill.purpose,
            mealTime: bill.mealTime ?? null,
            snacks: null,
            phoneNumber: bill.phoneNumber ?? null,
            mobileType: bill.mobileType ?? null,
            amount: bill.amount,
          })),
        },
      },
      include: { bills: { orderBy: { date: 'asc' } }, financeAccount: { select: { id: true, name: true } } },
    })
  })
  return NextResponse.json({ success: true, request: { ...created, amountInWords: takaAmountInWords(parsed!.total) } }, { status: 201 })
}
