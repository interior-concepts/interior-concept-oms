export const CONVEYANCE_CATEGORIES = [
  { value: 'TRAVEL', label: 'Travel Conveyance' },
  { value: 'FOOD', label: 'Food Conveyance' },
  { value: 'MOBILE_BILL', label: 'Mobile Bill Conveyance' },
] as const

export type ConveyanceCategoryValue = (typeof CONVEYANCE_CATEGORIES)[number]['value']

export const FOOD_MEAL_TIMES = [
  { value: 'BREAKFAST', label: 'Breakfast' },
  { value: 'LUNCH', label: 'Lunch' },
  { value: 'DINNER', label: 'Dinner' },
  { value: 'SNACKS', label: 'Snacks' },
] as const

export const MOBILE_CONVEYANCE_TYPES = [
  { value: 'CALL', label: 'Call' },
  { value: 'INTERNET', label: 'Internet' },
  { value: 'OTHERS', label: 'Others' },
] as const

export const CONVEYANCE_MODES = [
  { value: 'WALKING', label: 'Walking' },
  { value: 'RICKSHAW', label: 'Rickshaw' },
  { value: 'CNG', label: 'CNG / Auto-rickshaw' },
  { value: 'BUS', label: 'Bus' },
  { value: 'TRAIN', label: 'Train' },
  { value: 'RIDE_SHARE', label: 'Ride share' },
  { value: 'TAXI', label: 'Taxi' },
  { value: 'CAR', label: 'Car' },
  { value: 'MOTORCYCLE', label: 'Motorcycle' },
  { value: 'LAUNCH', label: 'Launch' },
  { value: 'FERRY', label: 'Ferry' },
  { value: 'OTHER', label: 'Other' },
] as const

export type ConveyanceBillInput = {
  date: string
  from: string
  to: string
  mode: string
  purpose: string
  mealTime?: string | null
  snacks?: string | null
  phoneNumber?: string | null
  mobileType?: string | null
  amount: number
}

export function parseCategorizedConveyanceBills(
  category: ConveyanceCategoryValue,
  input: unknown,
): { bills: ConveyanceBillInput[]; total: number } | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > 100) return null
  const modeValues = new Set<string>(CONVEYANCE_MODES.map((mode) => mode.value))
  const mealValues = new Set<string>(FOOD_MEAL_TIMES.map((m) => m.value))
  const mobileTypeValues = new Set<string>(MOBILE_CONVEYANCE_TYPES.map((m) => m.value))
  const bills: ConveyanceBillInput[] = []
  let totalCents = 0

  for (const value of input) {
    if (!value || typeof value !== 'object') return null
    const row = value as Record<string, unknown>
    const date = typeof row.date === 'string' ? row.date : ''
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null
    if (!parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      return null
    }

    const amount = typeof row.amount === 'number' ? row.amount : Number(row.amount)
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) return null
    const cents = Math.round((amount + Number.EPSILON) * 100)
    if (Math.abs(cents / 100 - amount) > 0.000001) return null

    if (category === 'TRAVEL') {
      const from = typeof row.from === 'string' ? row.from.trim() : ''
      const to = typeof row.to === 'string' ? row.to.trim() : ''
      const mode = typeof row.mode === 'string' ? row.mode : ''
      const purpose = typeof row.purpose === 'string' ? row.purpose.trim() : ''
      if (!from || from.length > 250 || !to || to.length > 250 || !purpose || purpose.length > 500) return null
      if (!modeValues.has(mode)) return null
      bills.push({ date, from, to, mode, purpose, amount: cents / 100 })
    } else if (category === 'FOOD') {
      const mealTime = typeof row.mealTime === 'string' ? row.mealTime.trim().toUpperCase() : ''
      const purpose = typeof row.purpose === 'string' ? row.purpose.trim() : ''
      if (!mealValues.has(mealTime) || purpose.length > 500) return null
      const mealLabel = FOOD_MEAL_TIMES.find((m) => m.value === mealTime)?.label ?? mealTime
      bills.push({
        date,
        from: mealLabel,
        to: purpose || mealLabel,
        mode: 'FOOD',
        purpose: purpose || mealLabel,
        mealTime,
        snacks: null,
        amount: cents / 100,
      })
    } else {
      const phoneNumber = typeof row.phoneNumber === 'string' ? row.phoneNumber.trim() : ''
      const purpose = typeof row.purpose === 'string' ? row.purpose.trim() : ''
      const mobileType = typeof row.mobileType === 'string' ? row.mobileType.trim().toUpperCase() : ''
      if (!phoneNumber || phoneNumber.length > 60 || !purpose || purpose.length > 500) return null
      if (!mobileTypeValues.has(mobileType)) return null
      const typeLabel = MOBILE_CONVEYANCE_TYPES.find((m) => m.value === mobileType)?.label ?? mobileType
      bills.push({
        date,
        from: phoneNumber,
        to: typeLabel,
        mode: mobileType,
        purpose,
        phoneNumber,
        mobileType,
        amount: cents / 100,
      })
    }

    totalCents += cents
  }

  const total = totalCents / 100
  if (!Number.isSafeInteger(totalCents) || total > 1000000000) return null
  return { bills, total }
}

export function parseConveyanceBills(input: unknown): { bills: ConveyanceBillInput[]; total: number } | null {
  return parseCategorizedConveyanceBills('TRAVEL', input)
}

const smallNumbers = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function belowThousand(value: number): string {
  const parts: string[] = []
  if (value >= 100) {
    parts.push(`${smallNumbers[Math.floor(value / 100)]} Hundred`)
    value %= 100
  }
  if (value >= 20) {
    parts.push(`${tens[Math.floor(value / 10)]}${value % 10 ? ` ${smallNumbers[value % 10]}` : ''}`)
  } else if (value > 0) {
    parts.push(smallNumbers[value])
  }
  return parts.join(' ')
}

function wholeRupeesInWords(value: number): string {
  if (value === 0) return 'Zero'
  const parts: string[] = []
  const groups: Array<[number, string]> = [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [1, '']]
  let remaining = value
  for (const [size, label] of groups) {
    if (remaining >= size) {
      const count = Math.floor(remaining / size)
      const words = size === 1 ? belowThousand(count) : wholeRupeesInWords(count)
      parts.push(label ? `${words} ${label}` : words)
      remaining %= size
    }
  }
  return parts.join(' ')
}

export function takaAmountInWords(amount: number): string {
  const totalPaisa = Math.round((amount + Number.EPSILON) * 100)
  const taka = Math.floor(totalPaisa / 100)
  const paisa = totalPaisa % 100
  const takaWords = `${wholeRupeesInWords(taka)} Taka`
  return paisa ? `${takaWords} and ${wholeRupeesInWords(paisa)} Paisa only` : `${takaWords} only`
}
