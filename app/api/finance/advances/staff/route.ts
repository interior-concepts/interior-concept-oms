import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAccountsOrAdmin } from '@/lib/advance-service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const body = await request.json()
    const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : ''
    if (!name) {
      return NextResponse.json({ success: false, error: 'Staff name is required' }, { status: 400 })
    }
    if (name.length > 120) {
      return NextResponse.json({ success: false, error: 'Staff name must be 120 characters or less' }, { status: 400 })
    }

    const existing = await prisma.advanceStaffMember.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      orderBy: { createdAt: 'asc' },
    })
    if (existing) return NextResponse.json({ success: true, data: { ...existing, created: false } })

    const staffMember = await prisma.advanceStaffMember.create({ data: { name } })
    return NextResponse.json({ success: true, data: { ...staffMember, created: true } }, { status: 201 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save staff name'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
