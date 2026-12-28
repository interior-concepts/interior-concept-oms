import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireDatabaseRoles } from '@/lib/authz'
import { canAccessSimpleRequisition } from '@/lib/simple-requisition-service'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireDatabaseRoles([])
    if (!authResult.ok) return authResult.response

    if (!canAccessSimpleRequisition(authResult.actor.userDepartments)) {
      return NextResponse.json(
        { success: false, error: 'You do not have permission to search leads here.' },
        { status: 403 },
      )
    }

    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') ?? '').trim()

    const leads = await prisma.lead.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q, mode: 'insensitive' } },
              { location: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      select: {
        id: true,
        name: true,
        phone: true,
        location: true,
        stage: true,
      },
      orderBy: { updated_at: 'desc' },
      take: 30,
    })

    return NextResponse.json({ success: true, data: leads })
  } catch (error) {
    console.error('[GET /api/simple-requisitions/leads] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to load leads.' },
      { status: 500 },
    )
  }
}
