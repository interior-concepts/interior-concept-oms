import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireDatabaseRoles } from '@/lib/authz'
import {
  canAccessSimpleRequisition,
  isValidSimpleRequisitionStatus,
  parseSimpleRequisitionItems,
  simpleRequisitionInclude,
} from '@/lib/simple-requisition-service'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireDatabaseRoles([])
    if (!authResult.ok) return authResult.response

    if (!canAccessSimpleRequisition(authResult.actor.userDepartments)) {
      return NextResponse.json(
        { success: false, error: 'You do not have permission to view Simple Requisitions.' },
        { status: 403 },
      )
    }

    const { id } = await context.params
    const requisition = await prisma.simpleRequisition.findUnique({
      where: { id },
      include: simpleRequisitionInclude,
    })

    if (!requisition) {
      return NextResponse.json(
        { success: false, error: 'Simple requisition not found.' },
        { status: 404 },
      )
    }

    return NextResponse.json({ success: true, data: requisition })
  } catch (error) {
    console.error('[GET /api/simple-requisitions/[id]] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to load simple requisition.' },
      { status: 500 },
    )
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireDatabaseRoles([])
    if (!authResult.ok) return authResult.response

    if (!canAccessSimpleRequisition(authResult.actor.userDepartments)) {
      return NextResponse.json(
        { success: false, error: 'You do not have permission to update Simple Requisitions.' },
        { status: 403 },
      )
    }

    const { id } = await context.params
    const existing = await prisma.simpleRequisition.findUnique({
      where: { id },
      select: { id: true },
    })
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Simple requisition not found.' },
        { status: 404 },
      )
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body.' },
        { status: 400 },
      )
    }

    const updateData: {
      leadId?: string
      status?: 'DRAFT' | 'SUBMITTED' | 'FULFILLED' | 'CANCELLED'
      notes?: string | null
    } = {}

    if (body.leadId !== undefined) {
      const leadId = String(body.leadId).trim()
      if (!leadId) {
        return NextResponse.json(
          { success: false, error: 'Lead cannot be empty.' },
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
      updateData.leadId = leadId
    }

    if (body.status !== undefined) {
      const rawStatus = String(body.status).trim().toUpperCase()
      if (!isValidSimpleRequisitionStatus(rawStatus)) {
        return NextResponse.json(
          { success: false, error: 'Invalid requisition status.' },
          { status: 400 },
        )
      }
      updateData.status = rawStatus
    }

    if (body.notes !== undefined) {
      updateData.notes = body.notes ? String(body.notes).trim() : null
    }

    let parsedItemsResult: ReturnType<typeof parseSimpleRequisitionItems> | null = null
    if (body.items !== undefined) {
      parsedItemsResult = parseSimpleRequisitionItems(body.items)
      if (!parsedItemsResult.ok) {
        return NextResponse.json(
          { success: false, error: parsedItemsResult.error },
          { status: 400 },
        )
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (parsedItemsResult && parsedItemsResult.ok) {
        await tx.simpleRequisitionItem.deleteMany({
          where: { simpleRequisitionId: id },
        })
        await tx.simpleRequisitionItem.createMany({
          data: parsedItemsResult.items.map((item, idx) => ({
            simpleRequisitionId: id,
            category: item.category,
            itemName: item.itemName,
            specification: item.specification,
            quantity: item.quantity,
            unit: item.unit,
            remarks: item.remarks,
            sortOrder: idx,
          })),
        })
      }

      return tx.simpleRequisition.update({
        where: { id },
        data: updateData,
        include: simpleRequisitionInclude,
      })
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error('[PATCH /api/simple-requisitions/[id]] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update simple requisition.' },
      { status: 500 },
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireDatabaseRoles([])
    if (!authResult.ok) return authResult.response

    if (!canAccessSimpleRequisition(authResult.actor.userDepartments)) {
      return NextResponse.json(
        { success: false, error: 'You do not have permission to delete Simple Requisitions.' },
        { status: 403 },
      )
    }

    const { id } = await context.params
    const existing = await prisma.simpleRequisition.findUnique({
      where: { id },
      select: { id: true },
    })

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Simple requisition not found.' },
        { status: 404 },
      )
    }

    await prisma.simpleRequisition.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/simple-requisitions/[id]] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to delete simple requisition.' },
      { status: 500 },
    )
  }
}
