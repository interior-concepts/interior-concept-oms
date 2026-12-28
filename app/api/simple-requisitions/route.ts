import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireDatabaseRoles } from '@/lib/authz'
import { SimpleRequisitionStatus } from '@/generated/prisma/client'
import {
  canAccessSimpleRequisition,
  generateSimpleRequisitionNo,
  isValidSimpleRequisitionStatus,
  listSimpleRequisitions,
  parseSimpleRequisitionItems,
  simpleRequisitionInclude,
} from '@/lib/simple-requisition-service'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireDatabaseRoles([])
    if (!authResult.ok) return authResult.response

    if (!canAccessSimpleRequisition(authResult.actor.userDepartments)) {
      return NextResponse.json(
        { success: false, error: 'You do not have permission to access Simple Requisitions.' },
        { status: 403 },
      )
    }

    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search') ?? undefined
    const status = searchParams.get('status') ?? undefined
    const category = searchParams.get('category') ?? undefined
    const leadId = searchParams.get('leadId') ?? undefined

    const data = await listSimpleRequisitions({ search, status, category, leadId })

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('[GET /api/simple-requisitions] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to load simple requisitions.' },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireDatabaseRoles([])
    if (!authResult.ok) return authResult.response

    if (!canAccessSimpleRequisition(authResult.actor.userDepartments)) {
      return NextResponse.json(
        { success: false, error: 'You do not have permission to create Simple Requisitions.' },
        { status: 403 },
      )
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body.' },
        { status: 400 },
      )
    }

    const leadId = String(body.leadId ?? '').trim()
    if (!leadId) {
      return NextResponse.json(
        { success: false, error: 'Please select a lead.' },
        { status: 400 },
      )
    }

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { id: true },
    })
    if (!lead) {
      return NextResponse.json(
        { success: false, error: 'Selected lead was not found.' },
        { status: 404 },
      )
    }

    const parsedItems = parseSimpleRequisitionItems(body.items)
    if (!parsedItems.ok) {
      return NextResponse.json(
        { success: false, error: parsedItems.error },
        { status: 400 },
      )
    }

    const rawStatus = String(body.status ?? 'DRAFT').trim().toUpperCase()
    const status: SimpleRequisitionStatus = isValidSimpleRequisitionStatus(rawStatus)
      ? rawStatus
      : 'DRAFT'

    const notes = body.notes ? String(body.notes).trim() : null
    const requisitionNo = await generateSimpleRequisitionNo()

    const created = await prisma.simpleRequisition.create({
      data: {
        requisitionNo,
        leadId,
        createdById: authResult.actorUserId,
        status,
        notes,
        items: {
          create: parsedItems.items.map((item, idx) => ({
            category: item.category,
            itemName: item.itemName,
            specification: item.specification,
            quantity: item.quantity,
            unit: item.unit,
            remarks: item.remarks,
            sortOrder: idx,
          })),
        },
      },
      include: simpleRequisitionInclude,
    })

    return NextResponse.json({ success: true, data: created }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/simple-requisitions] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to create simple requisition.' },
      { status: 500 },
    )
  }
}
