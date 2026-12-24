import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { AdvanceTransactionType, TransactionType } from '@/generated/prisma/client'
import {
  recalculateAdvanceAccount,
  requireAccountsOrAdmin,
} from '@/lib/advance-service'
import { assertDateNotLocked, WeekLockedError } from '@/lib/finance-week-lock'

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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const { id } = await context.params
    const body = await request.json()
    const { type, amount, date, financeAccountId, purpose, note } = body

    const existing = await prisma.advanceTransaction.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, fullName: true } },
        staffMember: { select: { id: true, name: true } },
      },
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Advance transaction not found' },
        { status: 404 },
      )
    }

    const nextType: AdvanceTransactionType = type ?? existing.type
    if (nextType !== 'GIVEN' && nextType !== 'RETURNED') {
      return NextResponse.json(
        { success: false, error: 'Type must be GIVEN or RETURNED' },
        { status: 400 },
      )
    }

    const parsedAmount =
      amount !== undefined ? Number(amount) : existing.amount
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Amount must be greater than 0' },
        { status: 400 },
      )
    }

    const nextPurpose =
      purpose !== undefined ? String(purpose).trim() : existing.purpose
    if (!nextPurpose) {
      return NextResponse.json(
        { success: false, error: 'Purpose / particulars is required' },
        { status: 400 },
      )
    }

    const nextDate = date ? new Date(date) : existing.date
    if (Number.isNaN(nextDate.getTime())) {
      return NextResponse.json(
        { success: false, error: 'Invalid date' },
        { status: 400 },
      )
    }

    await assertDateNotLocked(existing.date)
    if (date) await assertDateNotLocked(nextDate)

    const targetFinanceAccountId =
      financeAccountId !== undefined
        ? financeAccountId
        : existing.financeAccountId

    let financeAccount: { id: string; name: string } | null = null
    if (targetFinanceAccountId) {
      financeAccount = await prisma.financeAccount.findUnique({
        where: { id: targetFinanceAccountId },
        select: { id: true, name: true },
      })
      if (!financeAccount) {
        return NextResponse.json(
          { success: false, error: 'Selected finance account was not found' },
          { status: 404 },
        )
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const financeTxType: TransactionType =
        nextType === 'GIVEN' ? 'OUTFLOW' : 'INFLOW'
      const financeCategory =
        nextType === 'GIVEN' ? 'STAFF_ADVANCE' : 'ADVANCE_RETURN'
      const particular = buildFinanceParticular(
        nextType,
        existing.user?.fullName || existing.staffMember?.name || 'Unknown user',
        nextPurpose,
      )

      let nextFinanceTxId = existing.financeTransactionId

      if (existing.financeTransactionId) {
        await tx.transaction.update({
          where: { id: existing.financeTransactionId },
          data: {
            type: financeTxType,
            category: financeCategory,
            particular,
            amount: parsedAmount,
            date: nextDate,
            financeAccountId: financeAccount ? financeAccount.id : null,
          },
        })
      } else if (financeAccount) {
        const createdFinanceTx = await tx.transaction.create({
          data: {
            date: nextDate,
            type: financeTxType,
            particular,
            amount: parsedAmount,
            recordedById: authResult.actor.id,
            category: financeCategory,
            voucherNo: existing.voucherNo,
            financeAccountId: financeAccount.id,
          },
        })
        nextFinanceTxId = createdFinanceTx.id
      }

      const updatedTx = await tx.advanceTransaction.update({
        where: { id },
        data: {
          type: nextType,
          amount: parsedAmount,
          date: nextDate,
          paymentMethod: financeAccount
            ? financeAccount.name
            : existing.paymentMethod,
          financeAccountId: financeAccount ? financeAccount.id : null,
          financeTransactionId: nextFinanceTxId,
          purpose: nextPurpose,
          note: note !== undefined ? note?.trim() || null : existing.note,
        },
        include: {
          user: {
            select: { id: true, fullName: true, email: true, phone: true },
          },
          staffMember: { select: { id: true, name: true } },
          recordedBy: {
            select: { id: true, fullName: true },
          },
          financeAccount: {
            select: { id: true, name: true },
          },
        },
      })

      const updatedAccount = await recalculateAdvanceAccount(
        tx,
        existing.advanceAccountId,
      )

      if (updatedAccount.balance < 0) {
        throw new Error(
          'This change would make total returned exceed total given for this user',
        )
      }

      return { updatedTx, updatedAccount }
    })

    return NextResponse.json({
      success: true,
      data: {
        ...result.updatedTx,
        userId: result.updatedTx.staffMemberId || result.updatedTx.userId,
        user: {
          id: result.updatedTx.staffMember?.id || result.updatedTx.user?.id || '',
          fullName: result.updatedTx.staffMember?.name || result.updatedTx.user?.fullName || 'Unknown staff',
          email: result.updatedTx.user?.email || '',
          phone: result.updatedTx.user?.phone || '',
        },
      },
      account: result.updatedAccount,
    })
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to update advance'
    const status = message.includes('exceed') ? 400 : 500
    return NextResponse.json({ success: false, error: message }, { status })
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const { id } = await context.params

    const existing = await prisma.advanceTransaction.findUnique({
      where: { id },
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Advance transaction not found' },
        { status: 404 },
      )
    }

    await assertDateNotLocked(existing.date)

    const updatedAccount = await prisma.$transaction(async (tx) => {
      await tx.advanceTransaction.delete({
        where: { id },
      })

      if (existing.financeTransactionId) {
        await tx.transaction.deleteMany({
          where: { id: existing.financeTransactionId },
        })
      }

      const recalculated = await recalculateAdvanceAccount(
        tx,
        existing.advanceAccountId,
      )

      if (recalculated.balance < 0) {
        throw new Error(
          'Cannot delete this entry because total returned would exceed total given. Delete or adjust the return entry first.',
        )
      }

      return recalculated
    })

    return NextResponse.json({
      success: true,
      account: updatedAccount,
    })
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to delete advance'
    const status = message.includes('exceed') ? 400 : 500
    return NextResponse.json({ success: false, error: message }, { status })
  }
}
