import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { TransactionType } from '@/generated/prisma/client'
import { requireAccountsOrAdmin } from '@/lib/advance-service'
import { buildCategoryKey } from '@/lib/finance-categories'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'
export const dynamic = 'force-dynamic'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const { id } = await params
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing category ID' },
        { status: 400 },
      )
    }

    const body = (await request.json()) as {
      label?: string
      type?: TransactionType
    }

    const existing = await prisma.financeCategory.findUnique({ where: { id } })
    if (!existing || !existing.isActive) {
      return NextResponse.json(
        { success: false, error: 'Category not found' },
        { status: 404 },
      )
    }

    const nextLabel = body.label !== undefined ? body.label.trim() : existing.label
    const nextType = body.type !== undefined ? body.type : existing.type

    if (!nextLabel) {
      return NextResponse.json(
        { success: false, error: 'Category name is required' },
        { status: 400 },
      )
    }

    if (nextType !== 'INFLOW' && nextType !== 'OUTFLOW') {
      return NextResponse.json(
        { success: false, error: 'Category type must be INFLOW or OUTFLOW' },
        { status: 400 },
      )
    }

    if (nextLabel === existing.label && nextType === existing.type) {
      return NextResponse.json({ success: true, data: existing })
    }

    const duplicate = await prisma.financeCategory.findFirst({
      where: {
        id: { not: existing.id },
        type: nextType,
        isActive: true,
        label: { equals: nextLabel, mode: 'insensitive' },
      },
    })
    if (duplicate) {
      return NextResponse.json(
        { success: false, error: 'An active category with this name already exists' },
        { status: 400 },
      )
    }

    // Non-destructive edit:
    // Archive the old category entry (keeping its key + original label intact for historical records)
    // and create a new active category entry for future transactions.
    const updated = await prisma.$transaction(async (tx) => {
      await tx.financeCategory.update({
        where: { id: existing.id },
        data: { isActive: false },
      })

      const newKey = buildCategoryKey(
        nextLabel,
        nextType,
        Date.now().toString(36).toUpperCase(),
      )

      return tx.financeCategory.create({
        data: {
          key: newKey,
          label: nextLabel,
          type: nextType,
          isPredefined: existing.isPredefined,
          isActive: true,
          sortOrder: existing.sortOrder,
        },
      })
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error: unknown) {
    console.error('[PATCH /api/finance/categories/[id]] failed', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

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
        { success: false, error: 'Missing category ID' },
        { status: 400 },
      )
    }

    const existing = await prisma.financeCategory.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Category not found' },
        { status: 404 },
      )
    }

    // Soft-delete so historical transactions keep their original category label
    await prisma.financeCategory.update({
      where: { id },
      data: { isActive: false },
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error('[DELETE /api/finance/categories/[id]] failed', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
