import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { auth } from "@clerk/nextjs/server"
import { getAllCategoryLabelMap } from "@/lib/finance-categories"
import {
  dhakaDateKeyToEnd,
  dhakaDateKeyToStart,
  getBusinessWeekBounds,
  isBackdatedTransaction,
  toDhakaDateKey,
} from "@/lib/finance-week-lock"

export const runtime = "nodejs"
export const preferredRegion = "sin1"
export const dynamic = "force-dynamic"

async function getDbUser() {
  const selectFields = {
    id: true,
    userDepartments: { select: { department: { select: { name: true } } } },
  }
  try {
    const { userId: clerkUserId } = await auth()
    if (!clerkUserId) {
      return prisma.user.findFirst({ select: selectFields })
    }
    const user = await prisma.user.findUnique({
      where: { clerkUserId },
      select: selectFields,
    })
    if (user) return user
    return prisma.user.findFirst({ select: selectFields })
  } catch {
    return prisma.user.findFirst({ select: selectFields })
  }
}

const CATEGORY_LABELS: Record<string, string> = {
  SITE_VISIT_PAYMENT: "Site Visit Fee",
  CLIENT_PAYMENT: "Client Payment",
  PROJECT_ADVANCE: "Project Advance",
  DESIGN_FEE: "Design Fee",
  CONSULTANCY_FEE: "Consultancy Fee",
  BANK_INTEREST: "Bank Interest",
  OTHER_INCOME: "Other Income",
  OFFICE_RENT: "Office Rent",
  SALARY: "Staff Salary",
  SALARY_ADVANCE: "Salary Advance",
  STAFF_ADVANCE: "Staff Advance",
  ADVANCE_RETURN: "Advance Return",
  INTER_ACCOUNT_TRANSFER: "Inter-Account Transfer",
  BONUS: "Bonus",
  ELECTRICITY_BILL: "Electricity Bill",
  WATER_BILL: "Water Bill",
  INTERNET_BILL: "Internet Bill",
  FOOD_ALLOWANCE: "Food Allowance",
  CLIENT_ENTERTAINMENT: "Client Entertainment",
  PROMOTION: "Marketing & Promotion",
  MOBILE_RECHARGE: "Mobile Recharge",
  OCTANE_FUEL: "Octane & Fuel",
  DONATION: "Donation",
  BOARD_MATERIAL: "Board Material",
  PASTING_BILL: "Pasting Bill",
  FARING: "Faring",
  HPL: "HPL",
  LINER: "Liner",
  LUBER: "Luber",
  ACRYLIC: "Acrylic",
  HARDWARE: "Hardware",
  ELECTRIC_ITEM: "Electric Items",
  LIGHTING: "Lighting",
  GLASS: "Glass",
  TRANSPORT_COST: "Transport & Labor",
  SITE_EXPENSE: "Site Expense",
  FACTORY_PAYMENT: "Factory Payment",
  CARPENTER_PAYMENT: "Carpenter Payment",
  PAINT_MATERIALS: "Paint Materials",
  PAINT_PAYMENT: "Paint Payment",
  CEILING_PAYMENT: "Ceiling Payment",
  DOOR: "Door Purchase",
  PLUMBER_PAYMENT: "Plumber Payment",
  TILES_PURCHASE: "Tiles Purchase",
  FOLDING_DOOR: "Folding Door",
  GLASS_PROFILE: "Glass Profile",
  CIVIL_WORK: "Civil Work",
  OTHERS: "Other Expenses",
}

function catLabel(cat: string) {
  return CATEGORY_LABELS[cat] ?? cat
}

export async function GET(request: NextRequest) {
  try {
    const user = await getDbUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const startDateStr = searchParams.get("startDate")
    const endDateStr   = searchParams.get("endDate")

    let startDate: Date | null = null
    let endDate: Date | null = null

    if (startDateStr) {
      startDate = new Date(startDateStr)
    }
    if (endDateStr) {
      const end = new Date(endDateStr)
      end.setHours(23, 59, 59, 999)
      endDate = end
    }

    // 1. Fetch ALL finance accounts and aggregations
    const [
      allAccounts,
      clientAgreementsAgg,
      clientInflowAgg,
    ] = await Promise.all([
      prisma.financeAccount.findMany({ orderBy: { name: "asc" } }),
      prisma.lead.aggregate({
        where: { agreementValue: { not: null, gt: 0 } },
        _sum: { agreementValue: true },
      }),
      prisma.transaction.aggregate({
        where: { leadId: { not: null }, type: "INFLOW" },
        _sum: { amount: true },
      }),
    ])

    const totalProjectAgreements = clientAgreementsAgg._sum.agreementValue ?? 0
    const totalClientCollected = clientInflowAgg._sum.amount ?? 0
    const totalAR = Math.max(0, totalProjectAgreements - totalClientCollected)
    const totalVendorContracts = 0
    const totalVendorPaid = 0
    const totalAP = 0

    // 2. Compute Prior Balances (transactions before startDate)
    const priorAccountOpening = new Map<string, number>()
    let globalOpeningBalance = 0

    if (startDate) {
      const priorTransactions = await prisma.transaction.groupBy({
        by: ["financeAccountId", "type"],
        where: {
          date: { lt: startDate }
        },
        _sum: { amount: true }
      })

      for (const group of priorTransactions) {
        const accId = group.financeAccountId ?? "no-account"
        const sum = group._sum.amount ?? 0
        const currentVal = priorAccountOpening.get(accId) ?? 0
        if (group.type === "INFLOW") {
          priorAccountOpening.set(accId, currentVal + sum)
          globalOpeningBalance += sum
        } else {
          priorAccountOpening.set(accId, currentVal - sum)
          globalOpeningBalance -= sum
        }
      }
    }

    // 3. Fetch Period Transactions
    const periodWhere: Record<string, unknown> = {}
    if (startDate || endDate) {
      const dateFilter: Record<string, Date> = {}
      if (startDate) dateFilter.gte = startDate
      if (endDate) dateFilter.lte = endDate
      periodWhere.date = dateFilter
    }

    const [transactions, categoryLabelMap] = await Promise.all([
      prisma.transaction.findMany({
        where: periodWhere,
        include: {
          financeAccount: { select: { id: true, name: true } },
          lead:           { select: { id: true, name: true } },
          recordedBy:     { select: { id: true, fullName: true } },
          collectedBy:    { select: { id: true, fullName: true } },
        },
        orderBy: { date: "asc" },
      }),
      getAllCategoryLabelMap(),
    ])

    type TxDetail = {
      id: string
      date: string
      particular: string
      category: string
      categoryLabel: string
      amount: number
      accountName: string
      voucherNo: string | null
      recordedBy: string
      collectedBy: string | null
      imageUrl: string | null
    }

    type SummaryRow = {
      groupKey: string
      leadId: string | null
      leadName: string
      amount: number
      txCount: number
      transactions: TxDetail[]
    }

    type AccountStat = {
      accountId: string
      accountName: string
      openingBalance: number
      inflow: number
      outflow: number
      closingBalance: number
    }

    const inflowMap  = new Map<string, SummaryRow>()
    const outflowMap = new Map<string, SummaryRow>()
    
    // Initialize account situation map with opening balances
    const accountSituationMap = new Map<string, AccountStat>()
    for (const acc of allAccounts) {
      const opening = priorAccountOpening.get(acc.id) ?? 0
      accountSituationMap.set(acc.id, {
        accountId: acc.id,
        accountName: acc.name,
        openingBalance: opening,
        inflow: 0,
        outflow: 0,
        closingBalance: opening,
      })
    }

    let totalInflow  = 0
    let totalOutflow = 0

    for (const tx of transactions) {
      const accountId   = tx.financeAccountId ?? "no-account"
      const accountName = tx.financeAccount?.name ?? "Unknown Account"

      const leadId   = tx.leadId ?? null
      const leadName = tx.lead?.name ?? "Office"
      const groupKey = leadId ? `lead__${leadId}` : `office`

      const txDetail: TxDetail = {
        id:            tx.id,
        date:          tx.date.toISOString(),
        particular:    tx.particular,
        category:      tx.category,
        categoryLabel: tx.categoryLabel ?? categoryLabelMap[tx.category] ?? catLabel(tx.category),
        amount:        tx.amount,
        accountName,
        voucherNo:     tx.voucherNo ?? null,
        recordedBy:    tx.recordedBy?.fullName ?? "Unknown",
        collectedBy:   tx.collectedBy?.fullName ?? null,
        imageUrl:      tx.imageUrl ?? null,
      }

      let acct = accountSituationMap.get(accountId)
      if (!acct) {
        const opening = priorAccountOpening.get(accountId) ?? 0
        acct = {
          accountId,
          accountName,
          openingBalance: opening,
          inflow: 0,
          outflow: 0,
          closingBalance: opening,
        }
      }

      const isInternalTransfer = tx.category === "INTER_ACCOUNT_TRANSFER"

      if (tx.type === "INFLOW") {
        acct.inflow += tx.amount
        if (!isInternalTransfer) {
          totalInflow += tx.amount
          const row = inflowMap.get(groupKey)
          if (row) {
            row.amount += tx.amount
            row.txCount++
            row.transactions.push(txDetail)
          } else {
            inflowMap.set(groupKey, { groupKey, leadId, leadName, amount: tx.amount, txCount: 1, transactions: [txDetail] })
          }
        }
      } else {
        acct.outflow += tx.amount
        if (!isInternalTransfer) {
          totalOutflow += tx.amount
          const row = outflowMap.get(groupKey)
          if (row) {
            row.amount += tx.amount
            row.txCount++
            row.transactions.push(txDetail)
          } else {
            outflowMap.set(groupKey, { groupKey, leadId, leadName, amount: tx.amount, txCount: 1, transactions: [txDetail] })
          }
        }
      }

      acct.closingBalance = acct.openingBalance + acct.inflow - acct.outflow
      accountSituationMap.set(accountId, acct)
    }

    const sortRows = (a: SummaryRow, b: SummaryRow) => {
      if (a.leadName === "Office") return 1
      if (b.leadName === "Office") return -1
      return a.leadName.localeCompare(b.leadName)
    }

    const inflowRows  = Array.from(inflowMap.values()).sort(sortRows)
    const outflowRows = Array.from(outflowMap.values()).sort(sortRows)
    const accountSummary = Array.from(accountSituationMap.values()).sort((a, b) =>
      a.accountName.localeCompare(b.accountName)
    )

    const closingBalance = globalOpeningBalance + totalInflow - totalOutflow

    // 4. Build Monthly History
    type MonthlyHistoryRow = {
      year: number
      month: number
      monthLabel: string
      openingBalance: number
      inflow: number
      outflow: number
      netChange: number
      closingBalance: number
    }

    const monthlyHistory: MonthlyHistoryRow[] = []
    const now = new Date()
    const targetYear = startDate ? startDate.getFullYear() : now.getFullYear()

    const yearStart = new Date(targetYear, 0, 1)
    const yearEnd = new Date(targetYear, 11, 31, 23, 59, 59, 999)

    const preYearAgg = await prisma.transaction.groupBy({
      by: ["type"],
      where: { date: { lt: yearStart } },
      _sum: { amount: true }
    })
    let runningBalance = 0
    for (const g of preYearAgg) {
      const sum = g._sum.amount ?? 0
      if (g.type === "INFLOW") runningBalance += sum
      else runningBalance -= sum
    }

    const yearTransactions = await prisma.transaction.findMany({
      where: {
        date: { gte: yearStart, lte: yearEnd }
      },
      select: {
        date: true,
        type: true,
        amount: true,
      },
      orderBy: { date: "asc" }
    })

    const monthlyTotals = Array.from({ length: 12 }, () => ({ inflow: 0, outflow: 0 }))
    for (const tx of yearTransactions) {
      const m = tx.date.getMonth()
      if (tx.type === "INFLOW") monthlyTotals[m].inflow += tx.amount
      else monthlyTotals[m].outflow += tx.amount
    }

    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ]

    for (let m = 0; m < 12; m++) {
      if (targetYear === now.getFullYear() && m > now.getMonth()) break

      const monthOpening = runningBalance
      const inflow = monthlyTotals[m].inflow
      const outflow = monthlyTotals[m].outflow
      const netChange = inflow - outflow
      const monthClosing = monthOpening + netChange

      monthlyHistory.push({
        year: targetYear,
        month: m,
        monthLabel: `${monthNames[m]} ${targetYear}`,
        openingBalance: monthOpening,
        inflow,
        outflow,
        netChange,
        closingBalance: monthClosing,
      })

      runningBalance = monthClosing
    }

    const isAdmin = user.userDepartments.some(
      (d) => d.department.name.trim().toUpperCase() === "ADMIN"
    )

    // 5. Build Daily & Weekly History (Saturday–Thursday business week + Friday)
    const effectiveEnd = endDate ?? now
    const effectiveStart =
      startDate ??
      (transactions.length > 0
        ? transactions[0].date
        : new Date(effectiveEnd.getTime() - 29 * 24 * 60 * 60 * 1000))

    const firstWeekBounds = getBusinessWeekBounds(effectiveStart)
    const lastWeekBounds = getBusinessWeekBounds(effectiveEnd)

    const [preWeekAccountGroups, weekRangeTxs, weeklyCloses, latestLocked] =
      await Promise.all([
        prisma.transaction.groupBy({
          by: ["financeAccountId", "type"],
          where: { date: { lt: firstWeekBounds.weekStart } },
          _sum: { amount: true },
        }),
        prisma.transaction.findMany({
          where: {
            date: {
              gte: firstWeekBounds.weekStart,
              lte: lastWeekBounds.weekEnd,
            },
          },
          select: {
            id: true,
            date: true,
            createdAt: true,
            type: true,
            category: true,
            categoryLabel: true,
            particular: true,
            amount: true,
            financeAccountId: true,
            financeAccount: { select: { name: true } },
          },
          orderBy: { date: "asc" },
        }),
        prisma.financeWeeklyClose.findMany({
          where: {
            weekStart: {
              gte: firstWeekBounds.weekStart,
              lte: lastWeekBounds.weekStart,
            },
          },
          include: {
            closedBy: { select: { fullName: true } },
          },
          orderBy: { weekStart: "asc" },
        }),
        prisma.financeWeeklyClose.findFirst({
          where: { isLocked: true },
          orderBy: { weekEnd: "desc" },
          select: { weekLabel: true, weekEnd: true },
        }),
      ])

    const latestLockedWeekEndKey = latestLocked
      ? toDhakaDateKey(latestLocked.weekEnd)
      : null

    // Group weekRangeTxs by Dhaka YYYY-MM-DD
    type SimpleTx = (typeof weekRangeTxs)[number]
    const txsByDay = new Map<string, SimpleTx[]>()
    for (const tx of weekRangeTxs) {
      const k = toDhakaDateKey(tx.date)
      const arr = txsByDay.get(k)
      if (arr) arr.push(tx)
      else txsByDay.set(k, [tx])
    }

    const closeByWeekStartKey = new Map(
      weeklyCloses.map((c) => [toDhakaDateKey(c.weekStart), c])
    )

    // Running balances starting at firstWeekBounds.weekStart
    let runGlobalBalance = 0
    const runAccountBalances = new Map<string, number>()
    for (const acc of allAccounts) runAccountBalances.set(acc.id, 0)
    for (const g of preWeekAccountGroups) {
      const amt = g._sum.amount ?? 0
      const delta = g.type === "INFLOW" ? amt : -amt
      runGlobalBalance += delta
      if (g.financeAccountId) {
        runAccountBalances.set(
          g.financeAccountId,
          (runAccountBalances.get(g.financeAccountId) ?? 0) + delta
        )
      }
    }

    const rangeStartKey = toDhakaDateKey(effectiveStart)
    const rangeEndKey = toDhakaDateKey(effectiveEnd)

    type DailyAccountRow = {
      accountId: string
      accountName: string
      openingBalance: number
      inflow: number
      outflow: number
      closingBalance: number
    }

    type BackdatedTxInfo = {
      id: string
      particular: string
      type: string
      amount: number
      categoryLabel: string
      txDateKey: string
      createdDateKey: string
      accountName: string
    }

    type DailyHistoryRow = {
      dateKey: string
      dateLabel: string
      openingBalance: number
      inflow: number
      outflow: number
      netChange: number
      closingBalance: number
      txCount: number
      backdatedCount: number
      isLocked: boolean
      accounts: DailyAccountRow[]
      backdatedTransactions: BackdatedTxInfo[]
    }

    type WeeklyHistoryRow = {
      weekStartKey: string
      thursdayKey: string
      weekEndKey: string
      weekLabel: string
      openingBalance: number
      inflow: number
      outflow: number
      netChange: number
      closingBalance: number
      txCount: number
      backdatedCount: number
      closeRecord: {
        id: string
        isLocked: boolean
        actualClosing: number | null
        variance: number | null
        notes: string | null
        closedByName: string
        closedAt: string
      } | null
      accounts: DailyAccountRow[]
    }

    const dailyHistory: DailyHistoryRow[] = []
    const weeklyHistory: WeeklyHistoryRow[] = []

    const dayMs = 24 * 60 * 60 * 1000
    let cursorWeekStart = firstWeekBounds.weekStart
    const lastWeekStartTime = lastWeekBounds.weekStart.getTime()

    while (cursorWeekStart.getTime() <= lastWeekStartTime) {
      const wb = getBusinessWeekBounds(cursorWeekStart)
      const weekOpening = runGlobalBalance
      const weekAcctOpening = new Map<string, number>()
      const weekAcctInflow = new Map<string, number>()
      const weekAcctOutflow = new Map<string, number>()
      for (const acc of allAccounts) {
        weekAcctOpening.set(acc.id, runAccountBalances.get(acc.id) ?? 0)
        weekAcctInflow.set(acc.id, 0)
        weekAcctOutflow.set(acc.id, 0)
      }

      let weekInflow = 0
      let weekOutflow = 0
      let weekTxCount = 0
      let weekBackdatedCount = 0

      for (let dIdx = 0; dIdx < 7; dIdx++) {
        const dayStart = new Date(wb.weekStart.getTime() + dIdx * dayMs)
        const dayKey = toDhakaDateKey(dayStart)
        const dayTxs = txsByDay.get(dayKey) ?? []

        const dayOpening = runGlobalBalance
        const dayAcctMap = new Map<string, DailyAccountRow>()
        for (const acc of allAccounts) {
          const openVal = runAccountBalances.get(acc.id) ?? 0
          dayAcctMap.set(acc.id, {
            accountId: acc.id,
            accountName: acc.name,
            openingBalance: openVal,
            inflow: 0,
            outflow: 0,
            closingBalance: openVal,
          })
        }

        let dayInflow = 0
        let dayOutflow = 0
        const backdatedTransactions: BackdatedTxInfo[] = []

        for (const tx of dayTxs) {
          const isTransfer = tx.category === "INTER_ACCOUNT_TRANSFER"
          const isBackdated = Boolean(
            tx.createdAt && isBackdatedTransaction(tx.date, tx.createdAt)
          )
          if (isBackdated && tx.createdAt) {
            backdatedTransactions.push({
              id: tx.id,
              particular: tx.particular,
              type: tx.type,
              amount: tx.amount,
              categoryLabel:
                tx.categoryLabel ?? categoryLabelMap[tx.category] ?? catLabel(tx.category),
              txDateKey: dayKey,
              createdDateKey: toDhakaDateKey(tx.createdAt),
              accountName: tx.financeAccount?.name ?? "Unknown",
            })
          }

          if (tx.type === "INFLOW") {
            if (!isTransfer) {
              dayInflow += tx.amount
              weekInflow += tx.amount
            }
            if (tx.financeAccountId) {
              const dAcct = dayAcctMap.get(tx.financeAccountId)
              if (dAcct) {
                dAcct.inflow += tx.amount
                dAcct.closingBalance += tx.amount
              }
              runAccountBalances.set(
                tx.financeAccountId,
                (runAccountBalances.get(tx.financeAccountId) ?? 0) + tx.amount
              )
              weekAcctInflow.set(
                tx.financeAccountId,
                (weekAcctInflow.get(tx.financeAccountId) ?? 0) + tx.amount
              )
            }
          } else {
            if (!isTransfer) {
              dayOutflow += tx.amount
              weekOutflow += tx.amount
            }
            if (tx.financeAccountId) {
              const dAcct = dayAcctMap.get(tx.financeAccountId)
              if (dAcct) {
                dAcct.outflow += tx.amount
                dAcct.closingBalance -= tx.amount
              }
              runAccountBalances.set(
                tx.financeAccountId,
                (runAccountBalances.get(tx.financeAccountId) ?? 0) - tx.amount
              )
              weekAcctOutflow.set(
                tx.financeAccountId,
                (weekAcctOutflow.get(tx.financeAccountId) ?? 0) + tx.amount
              )
            }
          }
        }

        const dayNet = dayInflow - dayOutflow
        const dayClosing = dayOpening + dayNet
        runGlobalBalance = dayClosing

        weekTxCount += dayTxs.length
        weekBackdatedCount += backdatedTransactions.length

        if (dayKey >= rangeStartKey && dayKey <= rangeEndKey) {
          const parsedDay = dhakaDateKeyToStart(dayKey)
          const dateLabel = parsedDay.toLocaleDateString("en-GB", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "Asia/Dhaka",
          })
          dailyHistory.push({
            dateKey: dayKey,
            dateLabel,
            openingBalance: dayOpening,
            inflow: dayInflow,
            outflow: dayOutflow,
            netChange: dayNet,
            closingBalance: dayClosing,
            txCount: dayTxs.length,
            backdatedCount: backdatedTransactions.length,
            isLocked: Boolean(
              latestLockedWeekEndKey && dayKey <= latestLockedWeekEndKey
            ),
            accounts: Array.from(dayAcctMap.values()),
            backdatedTransactions,
          })
        }
      }

      const weekNet = weekInflow - weekOutflow
      const weekClosing = weekOpening + weekNet
      const closed = closeByWeekStartKey.get(wb.weekStartKey)

      weeklyHistory.push({
        weekStartKey: wb.weekStartKey,
        thursdayKey: wb.thursdayKey,
        weekEndKey: wb.weekEndKey,
        weekLabel: wb.weekLabel,
        openingBalance: weekOpening,
        inflow: weekInflow,
        outflow: weekOutflow,
        netChange: weekNet,
        closingBalance: weekClosing,
        txCount: weekTxCount,
        backdatedCount: weekBackdatedCount,
        closeRecord: closed
          ? {
              id: closed.id,
              isLocked: closed.isLocked,
              actualClosing: closed.actualClosing,
              variance: closed.variance,
              notes: closed.notes,
              closedByName: closed.closedBy.fullName,
              closedAt: closed.closedAt.toISOString(),
            }
          : null,
        accounts: allAccounts.map((acc) => {
          const open = weekAcctOpening.get(acc.id) ?? 0
          const inf = weekAcctInflow.get(acc.id) ?? 0
          const outf = weekAcctOutflow.get(acc.id) ?? 0
          return {
            accountId: acc.id,
            accountName: acc.name,
            openingBalance: open,
            inflow: inf,
            outflow: outf,
            closingBalance: open + inf - outf,
          }
        }),
      })

      cursorWeekStart = new Date(wb.weekStart.getTime() + 7 * dayMs)
    }

    // Keep unused helper reference clean
    void dhakaDateKeyToEnd

    return NextResponse.json({
      success: true,
      isAdmin,
      latestLockedWeek: latestLocked
        ? {
            weekLabel: latestLocked.weekLabel,
            weekEndKey: toDhakaDateKey(latestLocked.weekEnd),
          }
        : null,
      inflow: inflowRows,
      outflow: outflowRows,
      accountSummary,
      monthlyHistory,
      dailyHistory,
      weeklyHistory,
      openingBalance: globalOpeningBalance,
      totalInflow,
      totalOutflow,
      netBalance: totalInflow - totalOutflow,
      closingBalance,
      totalAP,
      totalAR,
      totalProjectAgreements,
      totalClientCollected,
      totalVendorContracts,
      totalVendorPaid,
    })
  } catch (error: unknown) {
    console.error("[GET /api/finance/summary] failed", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
