import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { requireDatabaseRoles } from "@/lib/authz"

export const runtime = "nodejs"
export const preferredRegion = "sin1"

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const authz = await requireDatabaseRoles([])
    if (!authz.ok) {
      return authz.response
    }
    const isAuthorized = authz.actor.userDepartments.some((d) =>
      ["ADMIN", "ACCOUNTS", "FINANCE"].includes(d)
    )
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 })
    }

    const { id: sourceUserId } = await params
    const body = await req.json()
    const targetUserId = typeof body?.targetUserId === "string" ? body.targetUserId.trim() : ""

    if (!sourceUserId || !targetUserId) {
      return NextResponse.json(
        { success: false, error: "targetUserId is required" },
        { status: 400 }
      )
    }

    if (sourceUserId === targetUserId) {
      return NextResponse.json(
        { success: false, error: "Source and target user cannot be the same" },
        { status: 400 }
      )
    }

    const [sourceUser, targetUser] = await Promise.all([
      prisma.user.findUnique({
        where: { id: sourceUserId },
        include: {
          advanceAccount: true,
          procurementWallet: true,
          userDepartments: true,
          userRoles: true,
        },
      }),
      prisma.user.findUnique({
        where: { id: targetUserId },
        include: {
          advanceAccount: true,
          procurementWallet: true,
        },
      }),
    ])

    if (!sourceUser) {
      return NextResponse.json({ success: false, error: "Source user not found" }, { status: 404 })
    }
    if (!targetUser) {
      return NextResponse.json({ success: false, error: "Target user not found" }, { status: 404 })
    }
    if (sourceUser.clerkUserId) {
      return NextResponse.json(
        { success: false, error: "Source user is already connected to a login account" },
        { status: 400 }
      )
    }
    if (!targetUser.clerkUserId) {
      return NextResponse.json(
        { success: false, error: "Target user does not have a connected login account" },
        { status: 400 }
      )
    }

    await prisma.$transaction(async (tx) => {
      // 1. Move finance transactions & transfers
      await tx.transaction.updateMany({
        where: { recordedById: sourceUserId },
        data: { recordedById: targetUserId },
      })
      await tx.transaction.updateMany({
        where: { collectedById: sourceUserId },
        data: { collectedById: targetUserId },
      })
      await tx.interAccountTransfer.updateMany({
        where: { recordedById: sourceUserId },
        data: { recordedById: targetUserId },
      })

      // 2. Move stock & requisitions
      await tx.stockMovement.updateMany({
        where: { createdById: sourceUserId },
        data: { createdById: targetUserId },
      })
      await tx.stockMovement.updateMany({
        where: { recipientUserId: sourceUserId },
        data: { recipientUserId: targetUserId },
      })
      await tx.materialRequisition.updateMany({
        where: { createdById: sourceUserId },
        data: { createdById: targetUserId },
      })
      await tx.requisitionAmendment.updateMany({
        where: { requestedById: sourceUserId },
        data: { requestedById: targetUserId },
      })
      await tx.requisitionAmendment.updateMany({
        where: { acknowledgedById: sourceUserId },
        data: { acknowledgedById: targetUserId },
      })
      await tx.siteDeliveryLog.updateMany({
        where: { receivedById: sourceUserId },
        data: { receivedById: targetUserId },
      })

      // 3. Move conveyance
      await tx.conveyanceRequest.updateMany({
        where: { requesterId: sourceUserId },
        data: { requesterId: targetUserId },
      })
      await tx.conveyanceRequest.updateMany({
        where: { reviewedById: sourceUserId },
        data: { reviewedById: targetUserId },
      })

      // 4. Move advances
      await tx.advanceTransaction.updateMany({
        where: { userId: sourceUserId },
        data: { userId: targetUserId },
      })
      await tx.advanceTransaction.updateMany({
        where: { recordedById: sourceUserId },
        data: { recordedById: targetUserId },
      })

      if (sourceUser.advanceAccount) {
        if (targetUser.advanceAccount) {
          await tx.advanceAccount.update({
            where: { id: targetUser.advanceAccount.id },
            data: {
              balance: targetUser.advanceAccount.balance + sourceUser.advanceAccount.balance,
              totalGiven: targetUser.advanceAccount.totalGiven + sourceUser.advanceAccount.totalGiven,
              totalReturned: targetUser.advanceAccount.totalReturned + sourceUser.advanceAccount.totalReturned,
            },
          })
          await tx.advanceAccount.delete({
            where: { id: sourceUser.advanceAccount.id },
          })
        } else {
          await tx.advanceAccount.update({
            where: { id: sourceUser.advanceAccount.id },
            data: { userId: targetUserId },
          })
        }
      }

      // 5. Move procurement wallets
      await tx.procurementWalletTransaction.updateMany({
        where: { submittedById: sourceUserId },
        data: { submittedById: targetUserId },
      })
      await tx.procurementWalletTransaction.updateMany({
        where: { reviewedById: sourceUserId },
        data: { reviewedById: targetUserId },
      })

      if (sourceUser.procurementWallet) {
        if (targetUser.procurementWallet) {
          await tx.procurementWalletTransaction.updateMany({
            where: { walletId: sourceUser.procurementWallet.id },
            data: { walletId: targetUser.procurementWallet.id },
          })
          await tx.procurementWallet.update({
            where: { id: targetUser.procurementWallet.id },
            data: {
              advanceBalance:
                targetUser.procurementWallet.advanceBalance + sourceUser.procurementWallet.advanceBalance,
              pendingReimbursement:
                targetUser.procurementWallet.pendingReimbursement +
                sourceUser.procurementWallet.pendingReimbursement,
              totalSpent: targetUser.procurementWallet.totalSpent + sourceUser.procurementWallet.totalSpent,
            },
          })
          await tx.procurementWallet.delete({
            where: { id: sourceUser.procurementWallet.id },
          })
        } else {
          await tx.procurementWallet.update({
            where: { id: sourceUser.procurementWallet.id },
            data: { userId: targetUserId },
          })
        }
      }

      // 6. Merge departments & roles
      if (sourceUser.userDepartments.length > 0) {
        await tx.userDepartment.createMany({
          data: sourceUser.userDepartments.map((d) => ({
            userId: targetUserId,
            departmentId: d.departmentId,
          })),
          skipDuplicates: true,
        })
      }
      if (sourceUser.userRoles.length > 0) {
        await tx.userRole.createMany({
          data: sourceUser.userRoles.map((r) => ({
            userId: targetUserId,
            roleId: r.roleId,
          })),
          skipDuplicates: true,
        })
      }

      // 7. Delete the now-merged offline user record
      await tx.user.delete({ where: { id: sourceUserId } })
    })

    return NextResponse.json({
      success: true,
      message: `Connected "${sourceUser.fullName}" to "${targetUser.fullName}"`,
    })
  } catch (error: unknown) {
    console.error("[POST /api/user/[id]/connect] failed", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
