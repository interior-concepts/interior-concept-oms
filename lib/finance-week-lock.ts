import prisma from '@/lib/prisma'

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

function toDhakaShifted(date: Date): Date {
  return new Date(date.getTime() + DHAKA_OFFSET_MS)
}

/**
 * Returns YYYY-MM-DD in Asia/Dhaka (+06:00).
 */
export function toDhakaDateKey(date: Date): string {
  const d = toDhakaShifted(date)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Parses a YYYY-MM-DD key into a UTC Date at 00:00:00+06:00.
 */
export function dhakaDateKeyToStart(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - DHAKA_OFFSET_MS)
}

/**
 * Parses a YYYY-MM-DD key into a UTC Date at 23:59:59.999+06:00.
 */
export function dhakaDateKeyToEnd(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - DHAKA_OFFSET_MS)
}

function formatDhakaShort(shifted: Date): string {
  const day = String(shifted.getUTCDate()).padStart(2, '0')
  const month = SHORT_MONTHS[shifted.getUTCMonth()]
  return `${day} ${month}`
}

export type BusinessWeekBounds = {
  weekStart: Date
  weekEnd: Date
  weekStartKey: string
  thursdayKey: string
  weekEndKey: string
  weekLabel: string
}

/**
 * Business week runs Saturday to Thursday (Friday included at the end of the cycle
 * so Friday entries are never orphaned).
 */
export function getBusinessWeekBounds(date: Date): BusinessWeekBounds {
  const shifted = toDhakaShifted(date)
  const dayOfWeek = shifted.getUTCDay() // 0=Sun..6=Sat
  const diffToSaturday = (dayOfWeek + 1) % 7 // Sat=0, Sun=1, ..., Thu=5, Fri=6

  const y = shifted.getUTCFullYear()
  const m = shifted.getUTCMonth()
  const dom = shifted.getUTCDate()

  const satShifted = new Date(Date.UTC(y, m, dom - diffToSaturday, 0, 0, 0, 0))
  const thuShifted = new Date(Date.UTC(y, m, dom - diffToSaturday + 5, 0, 0, 0, 0))
  const friShifted = new Date(Date.UTC(y, m, dom - diffToSaturday + 6, 23, 59, 59, 999))

  const weekStart = new Date(satShifted.getTime() - DHAKA_OFFSET_MS)
  const weekEnd = new Date(friShifted.getTime() - DHAKA_OFFSET_MS)

  const weekStartKey = toDhakaDateKey(weekStart)
  const thursdayKey = `${thuShifted.getUTCFullYear()}-${String(thuShifted.getUTCMonth() + 1).padStart(2, '0')}-${String(thuShifted.getUTCDate()).padStart(2, '0')}`
  const weekEndKey = toDhakaDateKey(weekEnd)

  const weekLabel = `Sat ${formatDhakaShort(satShifted)} – Thu ${formatDhakaShort(thuShifted)} ${thuShifted.getUTCFullYear()}`

  return {
    weekStart,
    weekEnd,
    weekStartKey,
    thursdayKey,
    weekEndKey,
    weekLabel,
  }
}

/**
 * True when a transaction's accounting date is earlier than the calendar day it was created.
 */
export function isBackdatedTransaction(txDate: Date, createdAt: Date): boolean {
  return toDhakaDateKey(txDate) < toDhakaDateKey(createdAt)
}

/**
 * Returns the latest locked week that covers or follows `date`, or null if unlocked.
 */
export async function findLockedWeekForDate(date: Date) {
  return prisma.financeWeeklyClose.findFirst({
    where: {
      isLocked: true,
      weekEnd: { gte: date },
    },
    orderBy: { weekEnd: 'desc' },
    select: {
      id: true,
      weekLabel: true,
      weekStart: true,
      weekEnd: true,
    },
  })
}

export class WeekLockedError extends Error {
  status = 423
  constructor(message: string) {
    super(message)
    this.name = 'WeekLockedError'
  }
}

/**
 * Throws WeekLockedError if `date` falls inside or before a locked week.
 */
export async function assertDateNotLocked(date: Date): Promise<void> {
  const locked = await findLockedWeekForDate(date)
  if (locked) {
    throw new WeekLockedError(
      `Week "${locked.weekLabel}" is closed and locked. Backdated entries or edits on or before ${toDhakaDateKey(locked.weekEnd)} are not allowed.`,
    )
  }
}
