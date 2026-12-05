import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { TransactionType } from '@/generated/prisma/client'
import { requireAccountsOrAdmin } from '@/lib/advance-service'
import {
  buildCategoryKey,
  ensureSeededFinanceCategories,
  getAllCategoryLabelMap,
} from '@/lib/finance-categories'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    await ensureSeededFinanceCategories()

    const { searchParams } = new URL(request.url)
    const typeParam = searchParams.get('type') as TransactionType | null
    const includeInactive = searchParams.get('includeInactive') === 'true'

    const where: Record<string, unknown> = {}
    if (!includeInactive) where.isActive = true
    if (typeParam === 'INFLOW' || typeParam === 'OUTFLOW') {
      where.type = typeParam
    }

    const [categories, labelMap] = await Promise.all([
      prisma.financeCategory.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      getAllCategoryLabelMap(),
    ])

    return NextResponse.json({
      success: true,
      data: categories,
      labelMap,
    })
  } catch (error: unknown) {
    console.error('[GET /api/finance/categories] failed', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    await ensureSeededFinanceCategories()

    const body = (await request.json()) as {
      label?: string
      type?: TransactionType
      syncLegacy?: Array<{ key?: string; label?: string; type?: TransactionType }>
    }

    // Optional one-time migration of legacy localStorage custom categories
    if (Array.isArray(body.syncLegacy)) {
      let synced = 0
      for (const item of body.syncLegacy) {
        const label = item.label?.trim()
        const type = item.type
        if (!label || (type !== 'INFLOW' && type !== 'OUTFLOW')) continue

        const existingByLabel = await prisma.financeCategory.findFirst({
          where: {
            type,
            isActive: true,
            label: { equals: label, mode: 'insensitive' },
          },
        })
        if (existingByLabel) continue

        const candidateKey = item.key?.trim() || buildCategoryKey(label, type)
        const existingByKey = await prisma.financeCategory.findUnique({
          where: { key: candidateKey },
        })
        const finalKey = existingByKey
          ? buildCategoryKey(label, type, Date.now().toString(36).toUpperCase())
          : candidateKey

        await prisma.financeCategory.create({
          data: {
            key: finalKey,
            label,
            type,
            isPredefined: false,
            isActive: true,
            sortOrder: 100,
          },
        })
        synced++
      }
      return NextResponse.json({ success: true, synced })
    }

    const label = body.label?.trim()
    const type = body.type

    if (!label) {
      return NextResponse.json(
        { success: false, error: 'Category name is required' },
        { status: 400 },
      )
    }

    if (type !== 'INFLOW' && type !== 'OUTFLOW') {
      return NextResponse.json(
        { success: false, error: 'Category type must be INFLOW or OUTFLOW' },
        { status: 400 },
      )
    }

    const duplicate = await prisma.financeCategory.findFirst({
      where: {
        type,
        isActive: true,
        label: { equals: label, mode: 'insensitive' },
      },
    })
    if (duplicate) {
      return NextResponse.json(
        { success: false, error: 'An active category with this name already exists' },
        { status: 400 },
      )
    }

    let key = buildCategoryKey(label, type)
    const keyExists = await prisma.financeCategory.findUnique({ where: { key } })
    if (keyExists) {
      key = buildCategoryKey(label, type, Date.now().toString(36).toUpperCase())
    }

    const created = await prisma.financeCategory.create({
      data: {
        key,
        label,
        type,
        isPredefined: false,
        isActive: true,
        sortOrder: 100,
      },
    })

    return NextResponse.json({ success: true, data: created }, { status: 201 })
  } catch (error: unknown) {
    console.error('[POST /api/finance/categories] failed', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
