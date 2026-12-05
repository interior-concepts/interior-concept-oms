import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAccountsOrAdmin } from '@/lib/advance-service'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'
export const dynamic = 'force-dynamic'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const { id } = await params
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing transfer ID' },
        { status: 400 },
      )
    }

    await prisma.$transaction(async (tx) => {
      const transfer = await tx.interAccountTransfer.findUnique({
        where: { id },
        select: {
          id: true,
          outflowTransactionId: true,
          inflowTransactionId: true,
        },
      })

      if (!transfer) {
        throw new Error('NOT_FOUND')
      }

      await tx.interAccountTransfer.delete({ where: { id: transfer.id } })
      await tx.transaction.deleteMany({
        where: {
          id: {
            in: [transfer.outflowTransactionId, transfer.inflowTransactionId],
          },
        },
      })
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error('[DELETE /api/finance/transfers/[id]] failed', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    if (message === 'NOT_FOUND') {
      return NextResponse.json(
        { success: false, error: 'Inter-account transfer not found' },
        { status: 404 },
      )
    }
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
