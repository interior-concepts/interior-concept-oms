import prisma from '@/lib/prisma'
import {
  SimpleRequisitionCategory,
  SimpleRequisitionStatus,
  Prisma,
} from '@/generated/prisma/client'

export const SIMPLE_REQUISITION_ALLOWED_DEPARTMENTS = new Set([
  'ADMIN',
  'BOQ',
  'SR_CRM',
  'PROJECT_COORDINATOR',
])

export function canAccessSimpleRequisition(departments: string[] | undefined): boolean {
  if (!departments || departments.length === 0) return false
  return departments.some((dept) => SIMPLE_REQUISITION_ALLOWED_DEPARTMENTS.has(dept))
}

export interface SimpleRequisitionItemInput {
  category: SimpleRequisitionCategory
  itemName: string
  specification?: string | null
  quantity: number
  unit: string
  remarks?: string | null
}

const VALID_CATEGORIES = new Set<string>(['WALL_PANELLING', 'CABINETS'])
const VALID_STATUSES = new Set<string>(['DRAFT', 'SUBMITTED', 'FULFILLED', 'CANCELLED'])

export function parseSimpleRequisitionItems(rawItems: unknown): {
  ok: true
  items: SimpleRequisitionItemInput[]
} | {
  ok: false
  error: string
} {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'At least one requisition item is required.' }
  }

  const parsed: SimpleRequisitionItemInput[] = []

  for (let i = 0; i < rawItems.length; i++) {
    const row = rawItems[i] as Record<string, unknown> | null
    if (!row || typeof row !== 'object') {
      return { ok: false, error: `Item #${i + 1} is invalid.` }
    }

    const category = String(row.category ?? '').trim().toUpperCase()
    if (!VALID_CATEGORIES.has(category)) {
      return {
        ok: false,
        error: `Item #${i + 1}: Category must be WALL_PANELLING or CABINETS.`,
      }
    }

    const itemName = String(row.itemName ?? '').trim()
    if (!itemName) {
      return { ok: false, error: `Item #${i + 1}: Item name is required.` }
    }

    const quantityNum = Number(row.quantity)
    if (!Number.isFinite(quantityNum) || quantityNum <= 0) {
      return {
        ok: false,
        error: `Item #${i + 1}: Quantity must be greater than 0.`,
      }
    }

    const unit = String(row.unit ?? 'Pcs').trim() || 'Pcs'
    const specification = row.specification ? String(row.specification).trim() : null
    const remarks = row.remarks ? String(row.remarks).trim() : null

    parsed.push({
      category: category as SimpleRequisitionCategory,
      itemName,
      specification,
      quantity: quantityNum,
      unit,
      remarks,
    })
  }

  return { ok: true, items: parsed }
}

export function isValidSimpleRequisitionStatus(
  value: string,
): value is SimpleRequisitionStatus {
  return VALID_STATUSES.has(value)
}

export async function generateSimpleRequisitionNo(): Promise<string> {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const prefix = `SRQ-${y}${m}${d}-`

  const latest = await prisma.simpleRequisition.findFirst({
    where: {
      requisitionNo: { startsWith: prefix },
    },
    orderBy: { requisitionNo: 'desc' },
    select: { requisitionNo: true },
  })

  let nextSeq = 1
  if (latest?.requisitionNo) {
    const suffix = latest.requisitionNo.slice(prefix.length)
    const parsed = Number.parseInt(suffix, 10)
    if (Number.isFinite(parsed) && parsed >= 1) {
      nextSeq = parsed + 1
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`
}

export const simpleRequisitionInclude = {
  lead: {
    select: {
      id: true,
      name: true,
      phone: true,
      location: true,
      stage: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
  items: {
    orderBy: { sortOrder: 'asc' as const },
  },
} satisfies Prisma.SimpleRequisitionInclude

export async function listSimpleRequisitions(params?: {
  search?: string
  status?: string
  category?: string
  leadId?: string
}) {
  const where: Prisma.SimpleRequisitionWhereInput = {}

  if (params?.leadId) {
    where.leadId = params.leadId
  }

  if (params?.status && isValidSimpleRequisitionStatus(params.status)) {
    where.status = params.status
  }

  if (params?.category && VALID_CATEGORIES.has(params.category)) {
    where.items = {
      some: {
        category: params.category as SimpleRequisitionCategory,
      },
    }
  }

  const search = params?.search?.trim()
  if (search) {
    where.OR = [
      { requisitionNo: { contains: search, mode: 'insensitive' } },
      { notes: { contains: search, mode: 'insensitive' } },
      { lead: { name: { contains: search, mode: 'insensitive' } } },
      { lead: { phone: { contains: search, mode: 'insensitive' } } },
      { lead: { location: { contains: search, mode: 'insensitive' } } },
      {
        items: {
          some: {
            OR: [
              { itemName: { contains: search, mode: 'insensitive' } },
              { specification: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      },
    ]
  }

  return prisma.simpleRequisition.findMany({
    where,
    include: simpleRequisitionInclude,
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
}
