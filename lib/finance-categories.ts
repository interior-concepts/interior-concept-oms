import prisma from '@/lib/prisma'
import { TransactionType } from '@/generated/prisma/client'

export type DefaultFinanceCategory = {
  key: string
  label: string
  type: TransactionType
  sortOrder: number
}

export const DEFAULT_EXPENSE_CATEGORIES: DefaultFinanceCategory[] = [
  { key: 'VENDOR_PAYMENT', label: 'Vendor Payment', type: 'OUTFLOW', sortOrder: 1 },
  { key: 'CONVEYANCE', label: 'Conveyance', type: 'OUTFLOW', sortOrder: 2 },
  { key: 'OFFICE_RENT', label: 'Office Rent', type: 'OUTFLOW', sortOrder: 3 },
  { key: 'SALARY', label: 'Staff Salary', type: 'OUTFLOW', sortOrder: 3 },
  { key: 'SALARY_ADVANCE', label: 'Salary Advance', type: 'OUTFLOW', sortOrder: 4 },
  { key: 'BONUS', label: 'Bonus', type: 'OUTFLOW', sortOrder: 5 },
  { key: 'ELECTRICITY_BILL', label: 'Electricity Bill', type: 'OUTFLOW', sortOrder: 6 },
  { key: 'WATER_BILL', label: 'Water Bill', type: 'OUTFLOW', sortOrder: 7 },
  { key: 'INTERNET_BILL', label: 'Internet Bill', type: 'OUTFLOW', sortOrder: 8 },
  { key: 'FOOD_ALLOWANCE', label: 'Food Allowance', type: 'OUTFLOW', sortOrder: 9 },
  { key: 'CLIENT_ENTERTAINMENT', label: 'Client Food & Entertainment', type: 'OUTFLOW', sortOrder: 10 },
  { key: 'PROMOTION', label: 'Marketing & Promotion', type: 'OUTFLOW', sortOrder: 11 },
  { key: 'MOBILE_RECHARGE', label: 'Mobile Recharge', type: 'OUTFLOW', sortOrder: 12 },
  { key: 'OCTANE_FUEL', label: 'Octane & Fuel', type: 'OUTFLOW', sortOrder: 13 },
  { key: 'DONATION', label: 'Donation', type: 'OUTFLOW', sortOrder: 14 },
  { key: 'BOARD_MATERIAL', label: 'Board Material (Site/Factory)', type: 'OUTFLOW', sortOrder: 15 },
  { key: 'PASTING_BILL', label: 'Pasting Bill', type: 'OUTFLOW', sortOrder: 16 },
  { key: 'FARING', label: 'Faring', type: 'OUTFLOW', sortOrder: 17 },
  { key: 'HPL', label: 'HPL', type: 'OUTFLOW', sortOrder: 18 },
  { key: 'LINER', label: 'Liner', type: 'OUTFLOW', sortOrder: 19 },
  { key: 'LUBER', label: 'Luber', type: 'OUTFLOW', sortOrder: 20 },
  { key: 'ACRYLIC', label: 'Acrylic', type: 'OUTFLOW', sortOrder: 21 },
  { key: 'HARDWARE', label: 'Hardware', type: 'OUTFLOW', sortOrder: 22 },
  { key: 'ELECTRIC_ITEM', label: 'Electric Items', type: 'OUTFLOW', sortOrder: 23 },
  { key: 'LIGHTING', label: 'Lighting', type: 'OUTFLOW', sortOrder: 24 },
  { key: 'GLASS', label: 'Glass', type: 'OUTFLOW', sortOrder: 25 },
  { key: 'TRANSPORT_COST', label: 'Transport & Labor Cost', type: 'OUTFLOW', sortOrder: 26 },
  { key: 'SITE_EXPENSE', label: 'Site Expense', type: 'OUTFLOW', sortOrder: 27 },
  { key: 'FACTORY_PAYMENT', label: 'Factory Payment', type: 'OUTFLOW', sortOrder: 28 },
  { key: 'CARPENTER_PAYMENT', label: 'Carpenter Payment', type: 'OUTFLOW', sortOrder: 29 },
  { key: 'PAINT_MATERIALS', label: 'Paint Materials', type: 'OUTFLOW', sortOrder: 30 },
  { key: 'PAINT_PAYMENT', label: 'Paint Payment', type: 'OUTFLOW', sortOrder: 31 },
  { key: 'CEILING_PAYMENT', label: 'Ceiling Payment', type: 'OUTFLOW', sortOrder: 32 },
  { key: 'DOOR', label: 'Door Purchase', type: 'OUTFLOW', sortOrder: 33 },
  { key: 'PLUMBER_PAYMENT', label: 'Plumber Payment', type: 'OUTFLOW', sortOrder: 34 },
  { key: 'TILES_PURCHASE', label: 'Tiles Purchase', type: 'OUTFLOW', sortOrder: 35 },
  { key: 'FOLDING_DOOR', label: 'Folding Door', type: 'OUTFLOW', sortOrder: 36 },
  { key: 'GLASS_PROFILE', label: 'Glass Profile', type: 'OUTFLOW', sortOrder: 37 },
  { key: 'CIVIL_WORK', label: 'Civil Work', type: 'OUTFLOW', sortOrder: 38 },
  { key: 'OTHERS', label: 'Other Expenses', type: 'OUTFLOW', sortOrder: 39 },
]

export const DEFAULT_INCOME_CATEGORIES: DefaultFinanceCategory[] = [
  { key: 'SITE_VISIT_PAYMENT', label: 'Site Visit Fee', type: 'INFLOW', sortOrder: 1 },
  { key: 'CLIENT_PAYMENT', label: 'Client Payment', type: 'INFLOW', sortOrder: 2 },
  { key: 'PROJECT_ADVANCE', label: 'Project Advance', type: 'INFLOW', sortOrder: 3 },
  { key: 'DESIGN_FEE', label: 'Design Fee', type: 'INFLOW', sortOrder: 4 },
  { key: 'CONSULTANCY_FEE', label: 'Consultancy Fee', type: 'INFLOW', sortOrder: 5 },
  { key: 'BANK_INTEREST', label: 'Bank Interest', type: 'INFLOW', sortOrder: 6 },
  { key: 'OTHER_INCOME', label: 'Other Income', type: 'INFLOW', sortOrder: 7 },
]

export const SYSTEM_CATEGORY_LABELS: Record<string, string> = {
  STAFF_ADVANCE: 'Staff Advance',
  ADVANCE_RETURN: 'Advance Return',
  INTER_ACCOUNT_TRANSFER: 'Inter-Account Transfer',
  OPENING_BALANCE: 'Opening Balance',
  UTILITIES: 'Utilities',
  MARKETING: 'Marketing / Ads',
  SITE_VISIT: 'Site Visit Expenses',
  CONVEYANCE: 'Conveyance',
}

export const DEFAULT_CATEGORY_LABELS: Record<string, string> = {
  ...SYSTEM_CATEGORY_LABELS,
  ...[...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES].reduce(
    (acc, item) => ({ ...acc, [item.key]: item.label }),
    {} as Record<string, string>,
  ),
}

export function buildCategoryKey(label: string, type: TransactionType, suffix?: string) {
  const slug = label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'CATEGORY'
  const base = `CUSTOM_${type}_${slug}`
  return suffix ? `${base}_${suffix}` : base
}

/**
 * Ensures predefined finance categories exist in the database if the table is empty.
 */
export async function ensureSeededFinanceCategories() {
  const count = await prisma.financeCategory.count()
  if (count > 0) {
    await prisma.financeCategory.upsert({
      where: { key: 'CONVEYANCE' },
      update: {},
      create: {
        key: 'CONVEYANCE',
        label: 'Conveyance',
        type: 'OUTFLOW',
        isPredefined: true,
        isActive: true,
        sortOrder: 2,
      },
    })
    return
  }

  const rows = [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES].map((cat) => ({
    key: cat.key,
    label: cat.label,
    type: cat.type,
    isPredefined: true,
    isActive: true,
    sortOrder: cat.sortOrder,
  }))

  await prisma.financeCategory.createMany({
    data: rows,
    skipDuplicates: true,
  })
}

/**
 * Returns a lookup map of category key -> label across all (active + archived) categories.
 */
export async function getAllCategoryLabelMap(): Promise<Record<string, string>> {
  const rows = await prisma.financeCategory.findMany({
    select: { key: true, label: true },
  })
  const map: Record<string, string> = { ...DEFAULT_CATEGORY_LABELS }
  for (const row of rows) {
    map[row.key] = row.label
  }
  return map
}
