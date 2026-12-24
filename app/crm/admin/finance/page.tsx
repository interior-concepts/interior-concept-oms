"use client"

import React, { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { format } from "date-fns"
import { DateRangePicker, type DateRange } from "@/components/ui/date-range-picker"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import {
  PlusCircle,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Building,
  FileText,
  PieChart,
  Users,
  Calendar,
  Briefcase,
  Search,
  Filter,
  Tag,
  Receipt,
  Wallet,
  Landmark,
  HandCoins,
  Package,
  Wrench,
  Sparkles,
  MapPin,
  Phone,
  User,
  Image as ImageIcon,
  Upload,
  Loader2,
  FileDown,
  Pencil,
  Trash2,
  Warehouse,
  ArrowLeftRight,
  ArrowRight,
  AlertTriangle,
  ArrowUpDown,
  CreditCard,
  X,
  Columns3,
  Check,
  Save,
  RotateCcw,
} from "lucide-react"
import { InterAccountTransferDialog } from "@/components/finance/inter-account-transfer-dialog"
import { ParticularsAutoCorrectInput } from "@/components/finance/particulars-autocorrect-input"
import { uploadDirectGCSFile } from "@/lib/client-gcs-upload"
import { downloadMoneyReceiptPDF } from "@/lib/money-receipt-pdf"
import {
  CONVEYANCE_CATEGORIES,
  CONVEYANCE_MODES,
  FOOD_MEAL_TIMES,
  MOBILE_CONVEYANCE_TYPES,
  type ConveyanceCategoryValue,
} from "@/lib/conveyance-bills"

// Category display mapping
type TransactionCategoryType = "OUTFLOW" | "INFLOW"

type TransactionCategory = {
  key: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  isCustom?: boolean
}

const EXPENSE_CATEGORIES: TransactionCategory[] = [
  { key: "VENDOR_PAYMENT", label: "Vendor Payment", icon: Users },
  { key: "CONVEYANCE", label: "Conveyance", icon: Receipt },
  { key: "OFFICE_RENT", label: "Office Rent", icon: Building },
  { key: "SALARY", label: "Staff Salary", icon: HandCoins },
  { key: "SALARY_ADVANCE", label: "Salary Advance", icon: HandCoins },
  { key: "BONUS", label: "Bonus", icon: Sparkles },
  { key: "ELECTRICITY_BILL", label: "Electricity Bill", icon: Receipt },
  { key: "WATER_BILL", label: "Water Bill", icon: Receipt },
  { key: "INTERNET_BILL", label: "Internet Bill", icon: Receipt },
  { key: "FOOD_ALLOWANCE", label: "Food Allowance", icon: Receipt },
  { key: "CLIENT_ENTERTAINMENT", label: "Client Food & Entertainment", icon: Receipt },
  { key: "PROMOTION", label: "Marketing & Promotion", icon: TrendingUp },
  { key: "MOBILE_RECHARGE", label: "Mobile Recharge", icon: Receipt },
  { key: "OCTANE_FUEL", label: "Octane & Fuel", icon: Receipt },
  { key: "DONATION", label: "Donation", icon: HandCoins },
  { key: "BOARD_MATERIAL", label: "Board Material (Site/Factory)", icon: Package },
  { key: "PASTING_BILL", label: "Pasting Bill", icon: Wrench },
  { key: "FARING", label: "Faring", icon: Wrench },
  { key: "HPL", label: "HPL", icon: Package },
  { key: "LINER", label: "Liner", icon: Package },
  { key: "LUBER", label: "Luber", icon: Package },
  { key: "ACRYLIC", label: "Acrylic", icon: Package },
  { key: "HARDWARE", label: "Hardware", icon: Wrench },
  { key: "ELECTRIC_ITEM", label: "Electric Items", icon: Receipt },
  { key: "LIGHTING", label: "Lighting", icon: Sparkles },
  { key: "GLASS", label: "Glass", icon: Package },
  { key: "TRANSPORT_COST", label: "Transport & Labor Cost", icon: Receipt },
  { key: "SITE_EXPENSE", label: "Site Expense", icon: Receipt },
  { key: "FACTORY_PAYMENT", label: "Factory Payment", icon: Building },
  { key: "CARPENTER_PAYMENT", label: "Carpenter Payment", icon: Wrench },
  { key: "PAINT_MATERIALS", label: "Paint Materials", icon: Package },
  { key: "PAINT_PAYMENT", label: "Paint Payment", icon: Wrench },
  { key: "CEILING_PAYMENT", label: "Ceiling Payment", icon: Wrench },
  { key: "DOOR", label: "Door Purchase", icon: Package },
  { key: "PLUMBER_PAYMENT", label: "Plumber Payment", icon: Wrench },
  { key: "TILES_PURCHASE", label: "Tiles Purchase", icon: Package },
  { key: "FOLDING_DOOR", label: "Folding Door", icon: Package },
  { key: "GLASS_PROFILE", label: "Glass Profile", icon: Package },
  { key: "CIVIL_WORK", label: "Civil Work", icon: Wrench },
  { key: "OTHERS", label: "Other Expenses", icon: Tag },
]

const INCOME_CATEGORIES: TransactionCategory[] = [
  { key: "SITE_VISIT_PAYMENT", label: "Site Visit Fee", icon: MapPin },
  { key: "CLIENT_PAYMENT", label: "Client Payment", icon: Wallet },
  { key: "PROJECT_ADVANCE", label: "Project Advance", icon: HandCoins },
  { key: "DESIGN_FEE", label: "Design Fee", icon: FileText },
  { key: "CONSULTANCY_FEE", label: "Consultancy Fee", icon: Briefcase },
  { key: "BANK_INTEREST", label: "Bank Interest", icon: Landmark },
  { key: "OTHER_INCOME", label: "Other Income", icon: TrendingUp },
]

const CATEGORY_LABELS: Record<string, string> = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].reduce(
  (labels, item) => ({ ...labels, [item.key]: item.label }),
  { INTER_ACCOUNT_TRANSFER: "Inter-Account Transfer" } as Record<string, string>
)

const CUSTOM_CATEGORY_STORAGE_KEY = "finance-custom-transaction-categories"

const formatCustomCategoryKey = (name: string, type: TransactionCategoryType) =>
  `CUSTOM_${type}_${name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "")}`

// ── Date preset helpers ──────────────────────────────────────────────────────
type DatePreset = "today" | "yesterday" | "this_week" | "this_month" | "custom"

type JournalColumnKey =
  | "sl"
  | "voucher"
  | "date"
  | "particulars"
  | "project"
  | "category"
  | "account"
  | "user"
  | "recorder"
  | "receipt"
  | "inflow"
  | "outflow"

const JOURNAL_COLUMNS: Array<{ key: JournalColumnKey; label: string }> = [
  { key: "sl", label: "S/L" },
  { key: "voucher", label: "Voucher No." },
  { key: "date", label: "Date" },
  { key: "particulars", label: "Particulars" },
  { key: "project", label: "Allocated Project" },
  { key: "category", label: "Category" },
  { key: "account", label: "Account" },
  { key: "user", label: "User" },
  { key: "recorder", label: "Recorder" },
  { key: "receipt", label: "Receipt" },
  { key: "inflow", label: "Inflow (BDT)" },
  { key: "outflow", label: "Outflow (BDT)" },
]

const DEFAULT_JOURNAL_COLUMNS: JournalColumnKey[] = [
  "sl",
  "date",
  "project",
  "inflow",
  "outflow",
]

const JOURNAL_COLUMNS_STORAGE_KEY = "finance_journal_columns_v1"

function getTodayStr() {
  return new Date().toISOString().split("T")[0]
}

function getDateRange(preset: DatePreset, customStart: string, customEnd: string): { start: string; end: string } {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

  if (preset === "today") {
    const t = fmt(now)
    return { start: t, end: t }
  }
  if (preset === "yesterday") {
    const y = new Date(now)
    y.setDate(y.getDate() - 1)
    const s = fmt(y)
    return { start: s, end: s }
  }
  if (preset === "this_week") {
    const day = now.getDay() // 0=Sun
    const monday = new Date(now)
    monday.setDate(now.getDate() - ((day + 6) % 7))
    return { start: fmt(monday), end: fmt(now) }
  }
  if (preset === "this_month") {
    return { start: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`, end: fmt(now) }
  }
  // custom
  return { start: customStart, end: customEnd }
}

export default function FinanceDashboard() {
  const [transactions, setTransactions] = useState<any[]>([])
  const [transfers, setTransfers] = useState<any[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [allAccounts, setAllAccounts] = useState<any[]>([])
  const [isAssetsModalOpen, setIsAssetsModalOpen] = useState(false)
  const [isTransferOpen, setIsTransferOpen] = useState(false)
  const [dbCategories, setDbCategories] = useState<Array<{ id: string; key: string; label: string; type: TransactionCategoryType; isPredefined: boolean }>>([])
  const [dbLabelMap, setDbLabelMap] = useState<Record<string, string>>({})
  const topScrollRef = useRef<HTMLDivElement | null>(null)
  const tableScrollRef = useRef<HTMLDivElement | null>(null)
  const [tableScrollWidth, setTableScrollWidth] = useState(0)
  const isSyncingScrollRef = useRef(false)
  const [balances, setBalances] = useState({ cash: 0, bank: 0, total: 0 })
  const [loading, setLoading] = useState(true)
  const [activeTxId, setActiveTxId] = useState<string | null>(null)
  const [editingTxId, setEditingTxId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState<string | null>(null)

  // Column visibility states
  const [visibleColumns, setVisibleColumns] = useState<JournalColumnKey[]>(DEFAULT_JOURNAL_COLUMNS)
  const [savingColumns, setSavingColumns] = useState(false)
  const [sortConfig, setSortConfig] = useState<{
    key: "date" | "project" | "category" | "account" | "inflow" | "outflow"
    dir: "asc" | "desc"
  }>({ key: "date", dir: "desc" })

  // Journal date filter states
  const [datePreset, setDatePreset] = useState<DatePreset>("this_month")
  const [customStart, setCustomStart] = useState(getTodayStr())
  const [customEnd, setCustomEnd] = useState(getTodayStr())
  const [customRange, setCustomRange] = useState<DateRange | undefined>(undefined)

  // Transaction Log Form States
  const [isLogOpen, setIsLogOpen] = useState(false)
  const [type, setType] = useState<TransactionCategoryType>("OUTFLOW")
  const [category, setCategory] = useState<string>("OFFICE_RENT")
  const [isCategoryOpen, setIsCategoryOpen] = useState(false)
  const [categorySearch, setCategorySearch] = useState("")
  const [newCategoryName, setNewCategoryName] = useState("")
  const [customCategories, setCustomCategories] = useState<Record<TransactionCategoryType, TransactionCategory[]>>({
    OUTFLOW: [],
    INFLOW: [],
  })
  const [particular, setParticular] = useState("")
  const [amount, setAmount] = useState("")
  const [account, setAccount] = useState<string>("")
  const [paymentSource, setPaymentSource] = useState<"ACCOUNT" | "DEBIT_CARD">("ACCOUNT")
  const [debitCards, setDebitCards] = useState<any[]>([])
  const [selectedDebitCardId, setSelectedDebitCardId] = useState<string>("")
  const [leadId, setLeadId] = useState<string>("none")
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])

  // Visit Picker States (for SITE_VISIT_PAYMENT category)
  const [visitId, setVisitId] = useState<string | null>(null)
  const [visitSearch, setVisitSearch] = useState("")
  const [visitSearchResults, setVisitSearchResults] = useState<any[]>([])
  const [visitSearchLoading, setVisitSearchLoading] = useState(false)
  const [selectedVisit, setSelectedVisit] = useState<any | null>(null)
  const [isVisitPickerOpen, setIsVisitPickerOpen] = useState(false)

  // Collected-by (visit team leader) state
  const [collectedById, setCollectedById] = useState<string | null>(null)
  const [visitTeamMembers, setVisitTeamMembers] = useState<{ id: string; fullName: string }[]>([])

  // Vendor Payment Picker States (for VENDOR_PAYMENT category)
  const [vendorList, setVendorList] = useState<any[]>([])
  const [vendorListLoading, setVendorListLoading] = useState(false)
  const [selectedVendorId, setSelectedVendorId] = useState<string>("")
  const [vendorAgreements, setVendorAgreements] = useState<any[]>([])
  const [vendorAgreementsLoading, setVendorAgreementsLoading] = useState(false)
  const [selectedAgreementId, setSelectedAgreementId] = useState<string>("")
  const [vendorSearchQuery, setVendorSearchQuery] = useState<string>("")
  const [isEditingVendorPayment, setIsEditingVendorPayment] = useState(false)

  // Conveyance Picker States (for CONVEYANCE category)
  const [convUsers, setConvUsers] = useState<Array<{ id: string; fullName: string; email?: string }>>([])
  const [convUsersLoading, setConvUsersLoading] = useState(false)
  const [convUserId, setConvUserId] = useState<string>("")
  const [convType, setConvType] = useState<ConveyanceCategoryValue>("TRAVEL")
  const [convClientName, setConvClientName] = useState("")
  const [convProjectAddress, setConvProjectAddress] = useState("")
  const [convFrom, setConvFrom] = useState("")
  const [convTo, setConvTo] = useState("")
  const [convMode, setConvMode] = useState("CNG")
  const [convPurpose, setConvPurpose] = useState("")
  const [convMealTime, setConvMealTime] = useState("LUNCH")
  const [convPhone, setConvPhone] = useState("")
  const [convMobileType, setConvMobileType] = useState("CALL")

  // Project Picker Dialog States
  const [isProjectPickerOpen, setIsProjectPickerOpen] = useState(false)
  const [financeLeads, setFinanceLeads] = useState<any[]>([])
  const [srCrmOptions, setSrCrmOptions] = useState<{ id: string; name: string }[]>([])
  const [pickerSearch, setPickerSearch] = useState("")
  const [pickerSrCrmFilter, setPickerSrCrmFilter] = useState("all")
  const [financeLeadsLoading, setFinanceLeadsLoading] = useState(false)

  // Filter States
  const [filterLeadId, setFilterLeadId] = useState<string>("all")
  const [filterType, setFilterType] = useState<string>("all")
  const [filterCategories, setFilterCategories] = useState<string[]>([])
  const [filterAccountId, setFilterAccountId] = useState<string>("all")
  const [filterUser, setFilterUser] = useState<string>("all")
  const [searchTerm, setSearchTerm] = useState("")

  // Image Upload States
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)

  const loadJournalData = useCallback(async (
    preset: DatePreset,
    cStart: string,
    cEnd: string,
    overrides?: {
      type?: string
      leadId?: string
      categories?: string[]
      financeAccountId?: string
    }
  ) => {
    setLoading(true)
    try {
      const { start, end } = getDateRange(preset, cStart, cEnd)
      const activeType = overrides?.type ?? filterType
      const activeLeadId = overrides?.leadId ?? filterLeadId
      const activeCategories = overrides?.categories ?? filterCategories
      const activeAccountId = overrides?.financeAccountId ?? filterAccountId

      const params = new URLSearchParams({ startDate: start, endDate: end })
      if (activeType !== "all") params.set("type", activeType)
      if (activeLeadId !== "all") params.set("leadId", activeLeadId)
      if (activeCategories.length > 0) params.set("category", activeCategories.join(","))
      if (activeAccountId !== "all") params.set("financeAccountId", activeAccountId)

      // Load transactions
      const txRes = await fetch(`/api/finance/transactions?${params.toString()}`)
      const txData = await txRes.json()

      if (txData.success) {
        setTransactions(txData.data)
        setTransfers(txData.transfers || [])
        setBalances(txData.balances)
      }
    } catch (e: unknown) {
      toast.error("Failed to load journal: " + (e instanceof Error ? e.message : "Unknown error"))
    } finally {
      setLoading(false)
    }
  }, [filterType, filterLeadId, filterCategories, filterAccountId])

  // Keep old name as alias for places that still call loadData (e.g. after posting)
  const loadData = useCallback(() => {
    void loadAccounts()
    return loadJournalData(datePreset, customStart, customEnd)
  }, [loadJournalData, datePreset, customStart, customEnd])

  const loadAccounts = async () => {
    try {
      const res = await fetch('/api/finance/accounts')
      const data = await res.json()
      if (data.success) {
        const list = data.data || []
        setAllAccounts(list)
        const activeAccs = list.filter((a: any) => a.isActive)
        setAccounts(activeAccs)
        if (activeAccs.length > 0) {
          setAccount((prev) => (prev && prev !== "CASH" ? prev : activeAccs[0].id))
        }
      }

      const cardsRes = await fetch('/api/finance/debit-cards', { cache: 'no-store' })
      const cardsData = await cardsRes.json()
      if (cardsData?.success) {
        const activeCards = (cardsData.data || []).filter((c: any) => c.isActive)
        setDebitCards(activeCards)
        if (activeCards.length > 0) {
          setSelectedDebitCardId((prev) => prev || activeCards[0].id)
        }
      }
    } catch (e) {
      console.error("Failed to load accounts", e)
    }
  }

  const loadFinanceLeads = async (search = "", srCrmId = "all") => {
    setFinanceLeadsLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      if (srCrmId && srCrmId !== "all") params.set("srCrmId", srCrmId)
      const res = await fetch(`/api/finance/leads?${params.toString()}`)
      const data = await res.json()
      if (data.success) {
        setFinanceLeads(data.data || [])
        if (data.srCrms?.length) setSrCrmOptions(data.srCrms)
      }
    } catch (e: any) {
      toast.error("Failed to load projects: " + e.message)
    } finally {
      setFinanceLeadsLoading(false)
    }
  }

  const loadVisitSearch = async (query: string) => {
    if (query.trim().length < 2) {
      setVisitSearchResults([])
      return
    }
    setVisitSearchLoading(true)
    try {
      const res = await fetch(`/api/finance/visit-search?q=${encodeURIComponent(query)}`)
      const data = await res.json()
      if (data.success) {
        setVisitSearchResults(data.data || [])
      }
    } catch (e: any) {
      toast.error("Failed to load visits: " + e.message)
    } finally {
      setVisitSearchLoading(false)
    }
  }

  const loadVisitTeamMembers = async () => {
    try {
      const res = await fetch('/api/user?department=VISIT_TEAM')
      const data = await res.json()
      if (Array.isArray(data)) {
        setVisitTeamMembers(data)
      } else if (data.success && Array.isArray(data.data)) {
        setVisitTeamMembers(data.data)
      } else {
        setVisitTeamMembers([])
      }
    } catch (e) {
      console.error("Failed to load visit team members", e)
    }
  }

  const loadVendors = async () => {
    setVendorListLoading(true)
    try {
      const res = await fetch("/api/vendors")
      const data = await res.json()
      if (data.success) setVendorList(data.data ?? [])
    } catch {
      toast.error("Failed to load vendors")
    } finally {
      setVendorListLoading(false)
    }
  }

  const loadConvUsers = async () => {
    if (convUsers.length > 0) return
    setConvUsersLoading(true)
    try {
      const res = await fetch("/api/user", { cache: "no-store" })
      const data = await res.json()
      if (Array.isArray(data)) {
        setConvUsers(data.filter((u: any) => u.isActive !== false))
      }
    } catch {
      toast.error("Failed to load users")
    } finally {
      setConvUsersLoading(false)
    }
  }

  const loadVendorAgreements = async (vendorId: string) => {
    if (!vendorId) { setVendorAgreements([]); return }
    setVendorAgreementsLoading(true)
    try {
      const res = await fetch(`/api/vendors/${vendorId}/projects`)
      const data = await res.json()
      if (data.success) setVendorAgreements(data.data ?? [])
    } catch {
      toast.error("Failed to load vendor agreements")
    } finally {
      setVendorAgreementsLoading(false)
    }
  }

  const loadCategories = useCallback(async () => {
    try {
      const storedCategories = window.localStorage.getItem(CUSTOM_CATEGORY_STORAGE_KEY)
      if (storedCategories) {
        try {
          const parsedCategories = JSON.parse(storedCategories) as Record<string, Array<{ key?: string; label?: string }>>
          const legacyItems = [
            ...(parsedCategories.OUTFLOW || []).map((item) => ({ key: item.key, label: item.label, type: "OUTFLOW" as const })),
            ...(parsedCategories.INFLOW || []).map((item) => ({ key: item.key, label: item.label, type: "INFLOW" as const })),
          ]
          if (legacyItems.length > 0) {
            await fetch("/api/finance/categories", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ syncLegacy: legacyItems }),
            })
          }
          window.localStorage.removeItem(CUSTOM_CATEGORY_STORAGE_KEY)
        } catch (error) {
          console.error("Failed to sync custom finance categories", error)
        }
      }

      const res = await fetch("/api/finance/categories")
      const json = await res.json()
      if (json.success) {
        setDbCategories(json.data || [])
        setDbLabelMap(json.labelMap || {})
      }
    } catch (error) {
      console.error("Failed to load finance categories", error)
    }
  }, [])

  useEffect(() => {
    void loadJournalData(datePreset, customStart, customEnd)
    void loadVisitTeamMembers()
    void loadAccounts()
    void loadCategories()
    void loadFinanceLeads()
    void loadConvUsers()

    // Hydrate column preferences from localStorage first, then sync from DB
    const validSet = new Set<string>(JOURNAL_COLUMNS.map((c) => c.key))
    try {
      const cached = window.localStorage.getItem(JOURNAL_COLUMNS_STORAGE_KEY)
      if (cached) {
        const parsed = JSON.parse(cached)
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((k): k is JournalColumnKey => typeof k === "string" && validSet.has(k))
          if (valid.length > 0) setVisibleColumns(valid)
        }
      }
    } catch {}

    void (async () => {
      try {
        const res = await fetch("/api/finance/journal-columns")
        const json = await res.json()
        if (json.success && Array.isArray(json.columns) && json.columns.length > 0) {
          const valid = json.columns.filter((k: unknown): k is JournalColumnKey => typeof k === "string" && validSet.has(k))
          if (valid.length > 0) {
            setVisibleColumns(valid)
            try {
              window.localStorage.setItem(JOURNAL_COLUMNS_STORAGE_KEY, JSON.stringify(valid))
            } catch {}
          }
        }
      } catch {}
    })()
  }, [])

  useEffect(() => {
    if (!isProjectPickerOpen) return
    const timer = window.setTimeout(() => {
      void loadFinanceLeads(pickerSearch, pickerSrCrmFilter)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [pickerSearch, pickerSrCrmFilter, isProjectPickerOpen])

  useEffect(() => {
    if (!isVisitPickerOpen) return
    const timer = window.setTimeout(() => {
      void loadVisitSearch(visitSearch)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [visitSearch, isVisitPickerOpen])

  const ICON_BY_KEY = new Map<string, React.ComponentType<{ className?: string }>>(
    [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((c) => [c.key, c.icon])
  )

  const activeCategories: TransactionCategory[] = dbCategories.length > 0
    ? dbCategories
        .filter((c) => c.type === type)
        .map((c) => ({
          key: c.key,
          label: c.label,
          icon: ICON_BY_KEY.get(c.key) ?? Tag,
          isCustom: !c.isPredefined,
        }))
    : type === "OUTFLOW"
      ? [...customCategories.OUTFLOW, ...EXPENSE_CATEGORIES]
      : [...customCategories.INFLOW, ...INCOME_CATEGORIES]

  const resolveTxCategoryLabel = (tx: { category: string; categoryLabel?: string | null }) =>
    tx.categoryLabel || dbLabelMap[tx.category] || CATEGORY_LABELS[tx.category] || tx.category

  const filterProjectOptions = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const lead of financeLeads) {
      if (lead?.id && lead?.name) map.set(lead.id, lead.name)
    }
    for (const tx of transactions) {
      if (tx?.lead?.id && tx?.lead?.name && !map.has(tx.lead.id)) {
        map.set(tx.lead.id, tx.lead.name)
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [financeLeads, transactions])

  const filterCategoryOptions = React.useMemo(() => {
    const baseList: Array<{ key: string; label: string; type?: TransactionCategoryType }> =
      dbCategories.length > 0
        ? dbCategories.map((c) => ({ key: c.key, label: c.label, type: c.type }))
        : [
            ...EXPENSE_CATEGORIES.map((c) => ({ key: c.key, label: c.label, type: "OUTFLOW" as const })),
            ...INCOME_CATEGORIES.map((c) => ({ key: c.key, label: c.label, type: "INFLOW" as const })),
          ]

    const filtered =
      filterType === "INFLOW" || filterType === "OUTFLOW"
        ? baseList.filter((c) => c.type === filterType)
        : baseList

    const seen = new Set<string>()
    const result: Array<{ key: string; label: string }> = []
    for (const item of filtered) {
      if (!seen.has(item.key)) {
        seen.add(item.key)
        result.push({ key: item.key, label: item.label })
      }
    }
    if (!seen.has("INTER_ACCOUNT_TRANSFER") && filterType === "all") {
      result.push({ key: "INTER_ACCOUNT_TRANSFER", label: "Inter-Account Transfer" })
    }
    return result.sort((a, b) => a.label.localeCompare(b.label))
  }, [dbCategories, filterType])

  const selectedCategory = activeCategories.find((item) => item.key === category)

  const filteredCategories = activeCategories.filter((item) =>
    item.label.toLowerCase().includes(categorySearch.toLowerCase())
  )

  const persistCustomCategories = (nextCategories: Record<TransactionCategoryType, TransactionCategory[]>) => {
    const serializableCategories = {
      OUTFLOW: nextCategories.OUTFLOW.map(({ key, label, isCustom }) => ({ key, label, isCustom })),
      INFLOW: nextCategories.INFLOW.map(({ key, label, isCustom }) => ({ key, label, isCustom })),
    }
    window.localStorage.setItem(CUSTOM_CATEGORY_STORAGE_KEY, JSON.stringify(serializableCategories))
  }

  const handleTypeChange = (nextType: TransactionCategoryType) => {
    setType(nextType)
    if (nextType === "INFLOW") {
      setPaymentSource("ACCOUNT")
    }
    const nextList = dbCategories.filter((c) => c.type === nextType)
    setCategory(
      nextList.length > 0
        ? nextList[0].key
        : nextType === "OUTFLOW"
          ? EXPENSE_CATEGORIES[0].key
          : INCOME_CATEGORIES[0].key
    )
    setCategorySearch("")
    // Reset vendor picker state when switching type
    setSelectedVendorId("")
    setVendorAgreements([])
    setSelectedAgreementId("")
    setVendorSearchQuery("")
    setConvUserId("")
    setConvType("TRAVEL")
    setConvClientName("")
    setConvProjectAddress("")
    setConvFrom("")
    setConvTo("")
    setConvMode("CNG")
    setConvPurpose("")
    setConvMealTime("LUNCH")
    setConvPhone("")
    setConvMobileType("CALL")
  }

  const handleSelectCategory = (nextCategory: string) => {
    setCategory(nextCategory)
    setIsCategoryOpen(false)
    setCategorySearch("")
    // Load vendors list when VENDOR_PAYMENT is selected
    if (nextCategory === "VENDOR_PAYMENT") {
      setSelectedVendorId("")
      setVendorAgreements([])
      setSelectedAgreementId("")
      setVendorSearchQuery("")
      void loadVendors()
    }
    if (nextCategory === "CONVEYANCE") {
      void loadConvUsers()
    }
  }

  const handleAddCategory = async () => {
    const trimmedName = newCategoryName.trim()
    if (!trimmedName) {
      toast.error("Please enter a category name")
      return
    }

    try {
      const res = await fetch("/api/finance/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: trimmedName, type }),
      })
      const json = await res.json()
      if (!json.success) {
        toast.error(json.error || "Failed to add category")
        return
      }
      await loadCategories()
      setCategory(json.data.key)
      setNewCategoryName("")
      setIsCategoryOpen(false)
      toast.success("Category added")
    } catch {
      toast.error("Failed to add category")
    }
  }

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault()

    // ── Special path: creating a new CONVEYANCE ──────────────────────────────
    if (!editingTxId && category === "CONVEYANCE") {
      if (!convUserId) {
        toast.error("Please select a user for conveyance")
        return
      }
      const amt = parseFloat(amount)
      if (!amt || amt <= 0) {
        toast.error("Please enter a valid amount")
        return
      }
      const useCard = paymentSource === "DEBIT_CARD"
      if (useCard && !selectedDebitCardId) {
        toast.error("Please select a User Debit Card")
        return
      }
      if (!useCard && !account) {
        toast.error("Please select a Payment Account")
        return
      }

      let billPayload: Record<string, unknown>
      if (convType === "TRAVEL") {
        if (!convClientName.trim() || !convProjectAddress.trim() || !convFrom.trim() || !convTo.trim() || !convPurpose.trim()) {
          toast.error("Client Name, Project Address, Route, Purpose, and Amount are required for Travel Conveyance")
          return
        }
        billPayload = {
          date,
          from: convFrom.trim(),
          to: convTo.trim(),
          mode: convMode,
          purpose: convPurpose.trim(),
          amount: amt,
        }
      } else if (convType === "FOOD") {
        billPayload = {
          date,
          mealTime: convMealTime,
          purpose: particular.trim(),
          amount: amt,
        }
      } else {
        if (!convPhone.trim() || !convPurpose.trim()) {
          toast.error("Phone Number, Purpose of Call, and Amount are required for Mobile Bill Conveyance")
          return
        }
        billPayload = {
          date,
          phoneNumber: convPhone.trim(),
          purpose: convPurpose.trim(),
          mobileType: convMobileType,
          amount: amt,
        }
      }

      try {
        setIsUploading(true)
        const res = await fetch("/api/conveyance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requesterId: convUserId,
            financeAccountId: useCard ? undefined : account,
            debitCardId: useCard ? selectedDebitCardId : undefined,
            particulars: particular.trim() || undefined,
            category: convType,
            clientName: convType === "TRAVEL" ? convClientName.trim() : undefined,
            clientLocation: convType === "TRAVEL" ? convProjectAddress.trim() : undefined,
            bills: [billPayload],
          }),
        })
        const data = await res.json()
        if (res.ok && data.success) {
          toast.success("Conveyance recorded & logged on Finance!")
          setIsLogOpen(false)
          resetForm()
          loadData()
        } else {
          toast.error(data.error || "Failed to record conveyance")
        }
      } catch (err: any) {
        toast.error("Error: " + err.message)
      } finally {
        setIsUploading(false)
      }
      return
    }

    // ── Special path: creating a new VENDOR_PAYMENT ───────────────────────────
    if (!editingTxId && category === "VENDOR_PAYMENT") {
      if (!selectedAgreementId) {
        toast.error("Please select a vendor project / agreement")
        return
      }
      if (!amount || parseFloat(amount) <= 0) {
        toast.error("Please enter a valid amount")
        return
      }
      try {
        setIsUploading(true)
        const res = await fetch(`/api/vendors/agreements/${selectedAgreementId}/payments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: parseFloat(amount),
            paymentDate: date,
            financeAccountId: account || null,
            note: particular || null,
          }),
        })
        const data = await res.json()
        if (data.success) {
          toast.success("Vendor payment recorded & logged!")
          setIsLogOpen(false)
          resetForm()
          setSelectedVendorId("")
          setVendorAgreements([])
          setSelectedAgreementId("")
          setVendorSearchQuery("")
          loadData()
        } else {
          toast.error(data.error || "Failed to record vendor payment")
        }
      } catch (err: any) {
        toast.error("Error: " + err.message)
      } finally {
        setIsUploading(false)
      }
      return
    }
    // ── Normal path ───────────────────────────────────────────────────────────

    if (paymentSource === "DEBIT_CARD" && type === "OUTFLOW" && !editingTxId) {
      if (!selectedDebitCardId) {
        toast.error("Please select a User Debit Card")
        return
      }
    } else if (!account && !editingTxId) {
      toast.error("Please select a Payment Account")
      return
    }

    if (!particular || !amount) {
      toast.error("Please fill in all required fields")
      return
    }

    try {
      setIsUploading(true)
      let uploadedImageUrl = null
      
      if (imageFile) {
        const tempId = `receipt-${Date.now()}`
        const uploaded = await uploadDirectGCSFile({
          file: imageFile,
          context: 'transaction-receipt',
          ownerId: tempId,
        })
        uploadedImageUrl = uploaded.url
      }

      const method = editingTxId ? "PATCH" : "POST"
      const url = editingTxId ? `/api/finance/transactions/${editingTxId}` : "/api/finance/transactions"

      const useCard = !editingTxId && type === "OUTFLOW" && paymentSource === "DEBIT_CARD"
      const payload: any = {
        type,
        category,
        categoryLabel: selectedCategory?.label || category,
        particular,
        amount: parseFloat(amount),
        financeAccountId: useCard ? null : account,
        debitCardId: useCard ? selectedDebitCardId : null,
        leadId: leadId === "none" ? null : leadId,
        visitId,
        collectedById,
        date,
      }
      if (uploadedImageUrl) {
        payload.imageUrl = uploadedImageUrl
      }
      if (editingTxId && isEditingVendorPayment && selectedAgreementId) {
        payload.agreementId = selectedAgreementId
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const data = await res.json()
      if (data.success) {
        toast.success(editingTxId ? "Transaction updated successfully" : "Transaction logged successfully")
        setIsLogOpen(false)
        resetForm()
        loadData()
      } else {
        toast.error(data.error || "Failed to log transaction")
      }
    } catch (err: any) {
      toast.error("Error logging transaction: " + err.message)
    } finally {
      setIsUploading(false)
    }
  }

  const handleDeleteTransaction = async (id: string) => {
    if (!confirm("Are you sure you want to delete this transaction?")) return
    try {
      setIsDeleting(id)
      const res = await fetch(`/api/finance/transactions/${id}`, { method: "DELETE" })
      const data = await res.json()
      if (data.success) {
        toast.success("Transaction deleted")
        if (activeTxId === id) setActiveTxId(null)
        loadData()
      } else {
        toast.error(data.error || "Failed to delete transaction")
      }
    } catch (err: any) {
      toast.error("Error deleting transaction: " + err.message)
    } finally {
      setIsDeleting(null)
    }
  }

  const openEditTransaction = (tx: any) => {
    setEditingTxId(tx.id)
    setType(tx.type)
    setCategory(tx.category)
    setParticular(tx.particular)
    setAmount(tx.amount.toString())
    setAccount(tx.financeAccountId)
    setLeadId(tx.leadId || "none")
    setDate(new Date(tx.date).toISOString().split("T")[0])
    setPreviewUrl(tx.imageUrl || null)
    setImageFile(null)

    const isVendorTx = isVendorPaymentTx(tx)
    setIsEditingVendorPayment(isVendorTx)
    if (isVendorTx) {
      void loadVendors()
      const vId = tx.vendorPayment?.agreement?.vendor?.id || ""
      const agId = tx.vendorPayment?.agreementId || ""
      setSelectedVendorId(vId)
      setSelectedAgreementId(agId)
      if (vId) {
        void loadVendorAgreements(vId)
      } else {
        setVendorAgreements([])
      }
    } else {
      setSelectedVendorId("")
      setSelectedAgreementId("")
      setVendorAgreements([])
    }

    setIsLogOpen(true)
  }

  const resetForm = () => {
    setEditingTxId(null)
    setIsEditingVendorPayment(false)
    setPaymentSource("ACCOUNT")
    setParticular("")
    setAmount("")
    setImageFile(null)
    setPreviewUrl(null)
    setSelectedVendorId("")
    setVendorAgreements([])
    setSelectedAgreementId("")
    setVendorSearchQuery("")
    setConvUserId("")
    setConvType("TRAVEL")
    setConvClientName("")
    setConvProjectAddress("")
    setConvFrom("")
    setConvTo("")
    setConvMode("CNG")
    setConvPurpose("")
    setConvMealTime("LUNCH")
    setConvPhone("")
    setConvMobileType("CALL")
  }

  const getVendorNameForTx = (tx: any): string | null => {
    const linkedName = tx?.vendorPayment?.agreement?.vendor?.vendorName
    if (linkedName) return linkedName
    if (typeof tx?.particular === "string" && tx.particular.startsWith("Vendor Payment")) {
      const m = tx.particular.match(/^Vendor Payment\s*[–-]\s*([^(]+)/)
      if (m?.[1]?.trim()) return m[1].trim()
    }
    return null
  }

  const isVendorPaymentTx = (tx: any): boolean =>
    Boolean(tx?.vendorPayment) ||
    tx?.category === "VENDOR_PAYMENT" ||
    (typeof tx?.particular === "string" && tx.particular.startsWith("Vendor Payment"))

  const isDebitCardTx = (tx: any): boolean =>
    tx?.category === "VIRTUAL_DEBIT_CARD_LOAD" ||
    tx?.category === "VIRTUAL_DEBIT_CARD_RETURN" ||
    Boolean(tx?.virtualDebitCardTx)

  const isCardExpenseTx = (tx: any): boolean =>
    tx?.virtualDebitCardTx?.type === "EXPENSE"

  const getTxUserId = (tx: any): string | null =>
    tx?.virtualDebitCardTx?.card?.user?.id ||
    tx?.advanceTransaction?.user?.id ||
    tx?.conveyanceRequest?.requester?.id ||
    tx?.collectedBy?.id ||
    tx?.recordedBy?.id ||
    null

  const getTxUserName = (tx: any): string =>
    tx?.virtualDebitCardTx?.card?.user?.fullName ||
    tx?.advanceTransaction?.user?.fullName ||
    tx?.advanceTransaction?.staffMember?.name ||
    tx?.conveyanceRequest?.requester?.fullName ||
    tx?.collectedBy?.fullName ||
    getVendorNameForTx(tx) ||
    tx?.recordedBy?.fullName ||
    "—"

  const filterUserOptions = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const u of convUsers) {
      if (u?.id && u?.fullName) map.set(`id:${u.id}`, u.fullName)
    }
    for (const tx of transactions) {
      const uid = getTxUserId(tx)
      const uname = getTxUserName(tx)
      if (uid && uname && uname !== "—") {
        if (!map.has(`id:${uid}`)) map.set(`id:${uid}`, uname)
      } else if (uname && uname !== "—") {
        const nameKey = `name:${uname.toLowerCase()}`
        if (!map.has(nameKey)) map.set(nameKey, uname)
      }
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [convUsers, transactions])

  const getTxAccountLabel = (tx: any): string => {
    if (tx?.financeAccount?.name) return tx.financeAccount.name
    if (tx?.virtualDebitCardTx?.card) {
      return `Card: ${tx.virtualDebitCardTx.card.cardName}`
    }
    return "Unknown"
  }

  // Client-side search & user filter
  const filteredTransactions = transactions.filter((tx) => {
    if (filterUser !== "all") {
      if (filterUser.startsWith("id:")) {
        const targetId = filterUser.slice(3)
        const txUid = getTxUserId(tx)
        const selectedLabel = filterUserOptions.find((o) => o.value === filterUser)?.label
        if (txUid !== targetId && (!selectedLabel || getTxUserName(tx) !== selectedLabel)) {
          return false
        }
      } else if (filterUser.startsWith("name:")) {
        const targetName = filterUser.slice(5)
        if (getTxUserName(tx).toLowerCase() !== targetName) {
          return false
        }
      }
    }
    if (!searchTerm) return true
    const q = searchTerm.toLowerCase().trim()
    const vNum = (tx.voucherNo || "").toLowerCase()
    const sNum = String(tx.serialNo || "")
    const vendorName = (getVendorNameForTx(tx) || "").toLowerCase()
    const userName = getTxUserName(tx).toLowerCase()
    return (
      tx.particular.toLowerCase().includes(q) ||
      (tx.lead?.name || "").toLowerCase().includes(q) ||
      vendorName.includes(q) ||
      userName.includes(q) ||
      vNum.includes(q) ||
      sNum.includes(q) ||
      `mr-${vNum}`.includes(q) ||
      `mr-${sNum}`.includes(q) ||
      `vch-${sNum}`.includes(q)
    )
  })

  const handleDownloadMoneyReceipt = (tx: any) => {
    void downloadMoneyReceiptPDF({
      receiptNo: tx.voucherNo ? `MR-${tx.voucherNo}` : `MR-${tx.serialNo || tx.id.slice(-6).toUpperCase()}`,
      voucherNo: tx.voucherNo,
      serialNo: tx.serialNo,
      date: tx.date,
      payerName: tx.lead?.name || tx.particular,
      payerPhone: tx.lead?.phone || null,
      payerAddress: tx.lead?.location || null,
      paymentMethod: tx.category === "SITE_VISIT_PAYMENT" ? "CASH" : "BANK_TRANSFER",
      referenceNo: tx.voucherNo || (tx.serialNo ? `VCH-${tx.serialNo}` : undefined),
      purpose: resolveTxCategoryLabel(tx) || tx.particular,
      amount: tx.amount,
    })
  }

  const totalInflow = filteredTransactions
    .filter((tx) => tx.type === "INFLOW")
    .reduce((sum, tx) => sum + tx.amount, 0)

  const totalOutflow = filteredTransactions
    .filter((tx) => tx.type === "OUTFLOW" && !isCardExpenseTx(tx))
    .reduce((sum, tx) => sum + tx.amount, 0)

  const netProfit = totalInflow - totalOutflow

  const filteredTransfers = transfers.filter((tr) => {
    if (!searchTerm) return true
    const q = searchTerm.toLowerCase().trim()
    return (
      (tr.fromAccount?.name || "").toLowerCase().includes(q) ||
      (tr.toAccount?.name || "").toLowerCase().includes(q) ||
      (tr.particular || "").toLowerCase().includes(q) ||
      String(tr.amount || "").includes(q) ||
      (tr.voucherNo || "").toLowerCase().includes(q)
    )
  })

  type JournalTimelineItem =
    | { kind: "tx"; tx: any; slIndex: number; sortDate: number; sortTie: number }
    | { kind: "transfer"; transfer: any; sortDate: number; sortTie: number }

  const toggleSort = (key: "date" | "project" | "category" | "account" | "inflow" | "outflow") => {
    setSortConfig((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "desc" ? "asc" : "desc" }
        : { key, dir: key === "date" || key === "inflow" || key === "outflow" ? "desc" : "asc" }
    )
  }

  const journalTimeline: JournalTimelineItem[] = (() => {
    const merged: JournalTimelineItem[] = [
      ...filteredTransactions.map((tx) => ({
        kind: "tx" as const,
        tx,
        slIndex: 0,
        sortDate: new Date(tx.date).getTime(),
        sortTie: Number(tx.serialNo) || 0,
      })),
      ...filteredTransfers.map((transfer) => ({
        kind: "transfer" as const,
        transfer,
        sortDate: new Date(transfer.date).getTime(),
        sortTie: new Date(transfer.createdAt || transfer.date).getTime(),
      })),
    ].sort((a, b) => {
      if (sortConfig.key === "date") {
        const diff = sortConfig.dir === "desc" ? b.sortDate - a.sortDate : a.sortDate - b.sortDate
        if (diff !== 0) return diff
        return sortConfig.dir === "desc" ? b.sortTie - a.sortTie : a.sortTie - b.sortTie
      }

      // Keep transfers ordered by date when sorting by tx-specific columns
      if (a.kind !== b.kind) {
        return b.sortDate - a.sortDate
      }
      if (a.kind === "transfer" && b.kind === "transfer") {
        return b.sortDate - a.sortDate
      }
      const txA = (a as { kind: "tx"; tx: any }).tx
      const txB = (b as { kind: "tx"; tx: any }).tx
      const mul = sortConfig.dir === "asc" ? 1 : -1

      if (sortConfig.key === "inflow") {
        const vA = txA.type === "INFLOW" ? txA.amount : 0
        const vB = txB.type === "INFLOW" ? txB.amount : 0
        if (vA !== vB) return (vA - vB) * mul
      } else if (sortConfig.key === "outflow") {
        const vA = txA.type === "OUTFLOW" ? txA.amount : 0
        const vB = txB.type === "OUTFLOW" ? txB.amount : 0
        if (vA !== vB) return (vA - vB) * mul
      } else if (sortConfig.key === "project") {
        const sA = (txA.lead?.name || "Office").toLowerCase()
        const sB = (txB.lead?.name || "Office").toLowerCase()
        const cmp = sA.localeCompare(sB)
        if (cmp !== 0) return cmp * mul
      } else if (sortConfig.key === "category") {
        const sA = resolveTxCategoryLabel(txA).toLowerCase()
        const sB = resolveTxCategoryLabel(txB).toLowerCase()
        const cmp = sA.localeCompare(sB)
        if (cmp !== 0) return cmp * mul
      } else if (sortConfig.key === "account") {
        const sA = (txA.financeAccount?.name || "").toLowerCase()
        const sB = (txB.financeAccount?.name || "").toLowerCase()
        const cmp = sA.localeCompare(sB)
        if (cmp !== 0) return cmp * mul
      }

      return b.sortDate - a.sortDate
    })

    let seq = 0
    for (const item of merged) {
      if (item.kind === "tx") {
        seq += 1
        item.slIndex = seq
      }
    }
    return merged
  })()

  const isCol = (key: JournalColumnKey) => visibleColumns.includes(key)

  const nonAmountVisibleCount = JOURNAL_COLUMNS.filter(
    (c) => c.key !== "inflow" && c.key !== "outflow" && visibleColumns.includes(c.key)
  ).length

  const toggleColumn = (key: JournalColumnKey) => {
    setVisibleColumns((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) {
          toast.error("At least one column must stay visible")
          return prev
        }
        return prev.filter((k) => k !== key)
      }
      // Keep canonical column order
      const nextSet = new Set([...prev, key])
      return JOURNAL_COLUMNS.map((c) => c.key).filter((k) => nextSet.has(k))
    })
  }

  const handleSaveDefaultColumns = async () => {
    setSavingColumns(true)
    try {
      const res = await fetch("/api/finance/journal-columns", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ columns: visibleColumns }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to save default columns")
        return
      }
      try {
        window.localStorage.setItem(JOURNAL_COLUMNS_STORAGE_KEY, JSON.stringify(visibleColumns))
      } catch {}
      toast.success("Default columns saved!")
    } catch {
      toast.error("Failed to save default columns")
    } finally {
      setSavingColumns(false)
    }
  }

  const handleResetDefaultColumns = async () => {
    setVisibleColumns(DEFAULT_JOURNAL_COLUMNS)
    try {
      window.localStorage.removeItem(JOURNAL_COLUMNS_STORAGE_KEY)
      await fetch("/api/finance/journal-columns", { method: "DELETE" })
    } catch {}
    toast.success("Reset to default columns")
  }

  const handleDownloadPDF = async (mode: "PROJECT" | "CATEGORY") => {
    const { default: jsPDF } = await import("jspdf")
    const { default: autoTable } = await import("jspdf-autotable")

    const doc = new jsPDF({ orientation: "landscape" })
    const pageW = doc.internal.pageSize.getWidth()
    const { start, end } = getDateRange(datePreset, customStart, customEnd)

    // Format dates nicely for display: e.g. "01 Aug 2026"
    const fmtDisplayDate = (dateStr: string) => {
      if (!dateStr) return "—"
      const d = new Date(dateStr)
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    }
    const displayStart = fmtDisplayDate(start)
    const displayEnd = fmtDisplayDate(end)

    const logoImg = new Image()
    logoImg.src = "/Logo/interior-concept-logobg-removed.png"
    await new Promise((resolve) => {
      logoImg.onload = resolve
      logoImg.onerror = resolve
    })
    doc.addImage(logoImg, "PNG", 14, 8, 43.2, 8)

    const dateText = `${displayStart}   →   ${displayEnd}`
    doc.setFontSize(7.5)
    doc.setFont("helvetica", "bold")
    const dateW = doc.getTextWidth(dateText)
    
    // Draw background badge for date
    doc.setFillColor(241, 245, 249)
    doc.roundedRect(14, 17.5, dateW + 8, 5, 1, 1, 'F')
    doc.setTextColor(71, 85, 105)
    doc.text(dateText, 18, 21.2)

    // Report title & generated date — right aligned
    const reportTitle = mode === "PROJECT" ? "Project Wise Finance Report" : "Category Wise Finance Report"
    doc.setFontSize(10)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(30, 41, 59)
    doc.text(reportTitle, pageW - 14, 14, { align: "right" })
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    doc.text(`Generated: ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`, pageW - 14, 21, { align: "right" })

    // Summary bar background
    doc.setFillColor(248, 250, 252)
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.5)
    doc.roundedRect(14, 26, pageW - 28, 8, 1.5, 1.5, 'FD')

    // Summary text
    doc.setFontSize(7.5)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(100, 116, 139)
    doc.text(`TRANSACTIONS: ${filteredTransactions.length}`, 18, 31.5)
    
    doc.setTextColor(5, 150, 105)
    doc.text(`INFLOW: ${totalInflow.toLocaleString()} BDT`, 70, 31.5)
    
    doc.setTextColor(220, 38, 38)
    doc.text(`OUTFLOW: ${totalOutflow.toLocaleString()} BDT`, 140, 31.5)
    
    const pc: [number, number, number] = netProfit >= 0 ? [5, 150, 105] : [220, 38, 38]
    doc.setTextColor(...pc)
    doc.text(`NET: ${netProfit.toLocaleString()} BDT`, 210, 31.5)
    doc.setTextColor(0, 0, 0)

    // Build groups
    const groups: Record<string, { inflow: number; outflow: number }> = {}
    filteredTransactions.forEach(tx => {
      let key = ""
      if (mode === "PROJECT") {
        key = tx.lead?.name || "Office"
      } else {
        key = resolveTxCategoryLabel(tx) || "—"
      }
      if (!groups[key]) groups[key] = { inflow: 0, outflow: 0 }
      if (tx.type === "INFLOW") groups[key].inflow += tx.amount
      else groups[key].outflow += tx.amount
    })

    // Each group gets two rows: one for Inflow, one for Outflow
    const bodyRows: any[] = []
    Object.entries(groups).forEach(([name, data], idx) => {
      const bgColor: [number, number, number] = idx % 2 === 0 ? [255, 255, 255] : [248, 250, 252];
      
      // Inflow row
      bodyRows.push([
        { content: idx + 1, rowSpan: 2, styles: { fillColor: bgColor, valign: "middle", halign: "center", textColor: [148, 163, 184] } },
        { content: name, rowSpan: 2, styles: { fillColor: bgColor, valign: "middle", fontStyle: "bold", textColor: [30, 41, 59] } },
        { content: "Inflow", styles: { fillColor: bgColor, textColor: [5, 150, 105], fontStyle: "italic", fontSize: 8 } },
        { content: data.inflow > 0 ? data.inflow.toLocaleString() : "—", styles: { fillColor: bgColor, halign: "right", textColor: [5, 150, 105], fontStyle: "bold" } },
        { content: "—", styles: { fillColor: bgColor, halign: "right", textColor: [148, 163, 184] } },
      ])

      // Outflow row
      bodyRows.push([
        { content: "Outflow", styles: { fillColor: bgColor, textColor: [220, 38, 38], fontStyle: "italic", fontSize: 8 } },
        { content: "—", styles: { fillColor: bgColor, halign: "right", textColor: [148, 163, 184] } },
        { content: data.outflow > 0 ? data.outflow.toLocaleString() : "—", styles: { fillColor: bgColor, halign: "right", textColor: [220, 38, 38], fontStyle: "bold" } },
      ])
    })

    autoTable(doc, {
      startY: 38,
      head: [["#", mode === "PROJECT" ? "Project Name" : "Category Name", "Type", "Inflow (BDT)", "Outflow (BDT)"]],
      body: bodyRows as any[],
      theme: 'grid',
      styles: {
        lineWidth: 0.1,
        lineColor: [226, 232, 240],
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [71, 85, 105],
        fontStyle: "bold",
        fontSize: 9,
      },
      bodyStyles: { fontSize: 9 },
      columnStyles: {
        0: { cellWidth: 15, halign: "center" },
        1: { cellWidth: "auto" },
        2: { cellWidth: 25 },
        3: { cellWidth: 40, halign: "right" },
        4: { cellWidth: 40, halign: "right" },
      },
      didDrawPage: () => {
        const pageNum = (doc as any).internal.getCurrentPageInfo().pageNumber
        if (pageNum > 1) {
          doc.setFontSize(8)
          doc.setFont("helvetica", "bold")
          doc.setTextColor(30, 41, 59)
          doc.text(`Aesthetic Interior — ${reportTitle}`, 14, 7)
          doc.setFont("helvetica", "normal")
          doc.setTextColor(100, 116, 139)
          doc.text(`${displayStart} → ${displayEnd}  |  Page ${pageNum}`, pageW - 14, 7, { align: "right" })
          doc.setDrawColor(226, 232, 240)
          doc.setLineWidth(0.4)
          doc.line(14, 9, pageW - 14, 9)
        }
      },
    })

    // Footer summary row — Inflow | Outflow | Net Margin as columns
    const finalY = (doc as any).lastAutoTable.finalY + 6

    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.4)
    doc.line(14, finalY, pageW - 14, finalY)

    autoTable(doc, {
      startY: finalY + 2,
      head: [["Total Inflow (BDT)", "Total Outflow (BDT)", "Net Margin (BDT)"]],
      body: [[
        { content: totalInflow.toLocaleString(), styles: { textColor: [5, 150, 105], fontStyle: "bold", halign: "center" } },
        { content: totalOutflow.toLocaleString(), styles: { textColor: [220, 38, 38], fontStyle: "bold", halign: "center" } },
        { content: netProfit.toLocaleString(), styles: { fontStyle: "bold", halign: "center", textColor: netProfit >= 0 ? [5, 150, 105] : [220, 38, 38] } },
      ]],
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 9,
        halign: "center",
      },
      bodyStyles: { fontSize: 10 },
      columnStyles: {
        0: { halign: "center" },
        1: { halign: "center" },
        2: { halign: "center" },
      },
      tableWidth: pageW - 28,
      margin: { left: 14 },
    })

    doc.setTextColor(0, 0, 0)
    const fileName = mode === "PROJECT" ? `project-wise-finance-${start}-to-${end}.pdf` : `category-wise-finance-${start}-to-${end}.pdf`
    doc.save(fileName)
  }

  const handlePresetChange = (preset: DatePreset) => {
    setDatePreset(preset)
    setCustomRange(undefined)
    void loadJournalData(preset, customStart, customEnd)
  }

  const handleDateRangeChange = (range: DateRange | undefined) => {
    setCustomRange(range)
    if (!range?.from) {
      setDatePreset("this_month")
      void loadJournalData("this_month", customStart, customEnd)
      return
    }
    if (range.from && range.to) {
      const nextStart = format(range.from, "yyyy-MM-dd")
      const nextEnd = format(range.to, "yyyy-MM-dd")
      setCustomStart(nextStart)
      setCustomEnd(nextEnd)
      setDatePreset("custom")
      void loadJournalData("custom", nextStart, nextEnd)
    }
  }

  return (
    <div className="p-2.5 lg:p-3 2xl:p-6 w-full space-y-2.5 lg:space-y-3 2xl:space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-3">
        <div className="min-w-0">
          <h1 className="text-lg lg:text-xl 2xl:text-3xl font-extrabold tracking-tight text-foreground">Finance & Accounts</h1>
          <p className="text-[11px] 2xl:text-sm text-muted-foreground mt-0.5">Manage cash flow, project budgets, and office overheads.</p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Link href="/crm/admin/finance/stock" prefetch={false}>
            <Button size="sm" variant="outline" className="gap-1 h-7 px-2 text-[11px] 2xl:h-9 2xl:px-3 2xl:text-sm">
              <Warehouse className="w-3 h-3 2xl:w-4 2xl:h-4 text-emerald-600 shrink-0" /> Stock & Office Goods
            </Button>
          </Link>
          <Link href="/crm/admin/finance/vendors" prefetch={false}>
            <Button size="sm" variant="outline" className="gap-1 h-7 px-2 text-[11px] 2xl:h-9 2xl:px-3 2xl:text-sm">
              <Users className="w-3 h-3 2xl:w-4 2xl:h-4 text-primary shrink-0" /> Vendor AP Dashboard
            </Button>
          </Link>
          <Link href="/crm/accounts/debit-cards" prefetch={false}>
            <Button size="sm" variant="outline" className="gap-1 h-7 px-2 text-[11px] 2xl:h-9 2xl:px-3 2xl:text-sm">
              <CreditCard className="w-3 h-3 2xl:w-4 2xl:h-4 text-cyan-500 shrink-0" /> Debit Cards
            </Button>
          </Link>
          <Button
            size="sm"
            variant="outline"
            className="gap-1 h-7 px-2 text-[11px] 2xl:h-9 2xl:px-3 2xl:text-sm"
            onClick={() => {
              resetForm()
              setType("OUTFLOW")
              setCategory("CONVEYANCE")
              void loadConvUsers()
              setIsLogOpen(true)
            }}
          >
            <Receipt className="w-3 h-3 2xl:w-4 2xl:h-4 text-amber-500 shrink-0" /> Conveyance
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1 h-7 px-2 text-[11px] 2xl:h-9 2xl:px-3 2xl:text-sm"
            onClick={() => {
              if (accounts.length < 2) {
                toast.error("You need at least 2 active finance accounts to transfer balances")
                return
              }
              setIsTransferOpen(true)
            }}
          >
            <ArrowLeftRight className="w-3 h-3 2xl:w-4 2xl:h-4 text-blue-600 shrink-0" /> Inter-Account Transfer
          </Button>
          <InterAccountTransferDialog
            open={isTransferOpen}
            onOpenChange={setIsTransferOpen}
            accounts={accounts}
            onSuccess={() => {
              void loadAccounts()
              void loadData()
            }}
          />

          {/* LOG TRANSACTION TRIGGER */}
        <Dialog open={isLogOpen} onOpenChange={(open) => {
          setIsLogOpen(open)
          if (!open) {
            resetForm()
            setLeadId("none")
            setPickerSearch("")
            setPickerSrCrmFilter("all")
            setVisitId(null)
            setSelectedVisit(null)
            setCollectedById(null)
            setVisitSearch("")
            setVisitSearchResults([])
          }
        }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1 h-7 px-2 text-[11px] 2xl:h-9 2xl:px-3 2xl:text-sm">
              <PlusCircle className="w-3 h-3 2xl:w-4 2xl:h-4 shrink-0" /> Log Transaction
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto bg-card border border-border">
            <DialogHeader>
              <DialogTitle>{editingTxId ? "Edit Transaction" : "Log New Transaction"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateTransaction} className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={type === "OUTFLOW" ? "default" : "outline"}
                  onClick={() => handleTypeChange("OUTFLOW")}
                  className="w-full"
                >
                  <TrendingDown className="w-4 h-4 mr-2" /> Outflow (Expense)
                </Button>
                <Button
                  type="button"
                  variant={type === "INFLOW" ? "default" : "outline"}
                  onClick={() => handleTypeChange("INFLOW")}
                  className="w-full"
                >
                  <TrendingUp className="w-4 h-4 mr-2" /> Inflow (Income)
                </Button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">Payment Account</label>
                  {!editingTxId && type === "OUTFLOW" && (
                    <div className="inline-flex rounded-md border border-border p-0.5 bg-muted/40 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPaymentSource("ACCOUNT")}
                        className={`px-2 py-0.5 rounded font-medium transition-colors ${
                          paymentSource === "ACCOUNT"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Cash / Bank
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentSource("DEBIT_CARD")}
                        className={`px-2 py-0.5 rounded font-medium transition-colors ${
                          paymentSource === "DEBIT_CARD"
                            ? "bg-cyan-600 text-white shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        User Debit Card
                      </button>
                    </div>
                  )}
                </div>

                {!editingTxId && type === "OUTFLOW" && paymentSource === "DEBIT_CARD" ? (
                  <div className="space-y-1">
                    <Select value={selectedDebitCardId} onValueChange={setSelectedDebitCardId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select user debit card..." />
                      </SelectTrigger>
                      <SelectContent>
                        {debitCards.length === 0 ? (
                          <div className="px-2 py-3 text-xs text-muted-foreground text-center">
                            No active debit cards found. Issue one in Debit Cards.
                          </div>
                        ) : (
                          debitCards.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.cardName} — {c.user?.fullName} (৳{Number(c.balance || 0).toLocaleString()})
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-cyan-600 dark:text-cyan-400">
                      Deducts from the selected card balance without double-counting Cash/Bank.
                    </p>
                  </div>
                ) : (
                  <Select value={account} onValueChange={setAccount} disabled={Boolean(editingTxId && isCardExpenseTx(transactions.find((t) => t.id === editingTxId)))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select account" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map(acc => (
                        <SelectItem key={acc.id} value={acc.id}>{acc.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">{type === "OUTFLOW" ? "Expense Category" : "Income Category"}</label>
                  <Dialog open={isCategoryOpen} onOpenChange={(open) => {
                    setIsCategoryOpen(open)
                    if (open) {
                      void loadCategories()
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button type="button" variant="outline" className="w-full justify-between h-auto min-h-10 px-3 py-2">
                        <span className="flex items-center gap-2 text-left">
                          {selectedCategory ? (
                            <>
                              {React.createElement(selectedCategory.icon, { className: "w-4 h-4 text-muted-foreground" })}
                              <span>{selectedCategory.label}</span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">Select category</span>
                          )}
                        </span>
                        <Search className="w-4 h-4 text-muted-foreground" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-[95vw] md:max-w-4xl lg:max-w-5xl bg-card border border-border h-[80vh] md:h-auto flex flex-col">
                      <DialogHeader className="shrink-0">
                        <DialogTitle>{type === "OUTFLOW" ? "Choose Expense Category" : "Choose Income Category"}</DialogTitle>
                      </DialogHeader>

                      <div className="space-y-4 pt-2 flex-1 flex flex-col min-h-0">
                        <div className="relative shrink-0">
                          <Search className="absolute left-3 top-1/2 w-4 h-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            className="pl-9"
                            placeholder="Search category..."
                            value={categorySearch}
                            onChange={(event) => setCategorySearch(event.target.value)}
                          />
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 overflow-y-auto pr-1 flex-1 min-h-0 max-h-[55vh] pb-4">
                          {filteredCategories.map((item) => (
                            <Button
                              key={item.key}
                              type="button"
                              variant={category === item.key ? "default" : "outline"}
                              onClick={() => handleSelectCategory(item.key)}
                              className="h-24 flex-col items-start justify-between gap-2 whitespace-normal p-3 text-left w-full transition duration-200"
                            >
                              {React.createElement(item.icon, { className: "w-5 h-5" })}
                              <span className="text-sm font-medium leading-tight">{item.label}</span>
                              {item.isCustom && <Badge variant="secondary" className="text-[10px]">Custom</Badge>}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
              </div>

              {category !== "VENDOR_PAYMENT" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Project/Client Allocation (Optional)</label>
                  {/* Project Picker Trigger Button */}
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-between h-auto min-h-10 px-3 py-2"
                    onClick={() => {
                      setIsProjectPickerOpen(true)
                      loadFinanceLeads(pickerSearch, pickerSrCrmFilter)
                    }}
                  >
                    <span className="flex items-center gap-2 text-left">
                      {leadId === "none" ? (
                        <span className="text-muted-foreground">Office (Overhead / General)</span>
                      ) : (
                        <span>{financeLeads.find((l) => l.id === leadId)?.name ?? leads.find((l: any) => l.id === leadId)?.name ?? leadId}</span>
                      )}
                    </span>
                    <Search className="w-4 h-4 text-muted-foreground" />
                  </Button>

                  {/* Project Picker Dialog */}
                  <Dialog open={isProjectPickerOpen} onOpenChange={setIsProjectPickerOpen}>
                    <DialogContent className="max-w-[95vw] md:max-w-4xl lg:max-w-5xl bg-card border border-border flex flex-col h-[85vh] md:h-[75vh]">
                      <DialogHeader className="shrink-0">
                        <DialogTitle>Select Project / Client Allocation</DialogTitle>
                      </DialogHeader>

                      {/* Search + Filter bar */}
                      <div className="flex flex-col gap-2 sm:flex-row shrink-0 pt-1">
                        <div className="relative flex-1">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            className="pl-9"
                            placeholder="Search by name, location, phone..."
                            value={pickerSearch}
                            onChange={(e) => {
                              setPickerSearch(e.target.value)
                            }}
                          />
                        </div>
                        {srCrmOptions.length > 0 && (
                          <Select
                            value={pickerSrCrmFilter}
                            onValueChange={(val) => {
                              setPickerSrCrmFilter(val)
                            }}
                          >
                            <SelectTrigger className="w-full sm:w-52">
                              <SelectValue placeholder="Filter by Sr. CRM" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All Sr. CRM</SelectItem>
                              {srCrmOptions.map((sr) => (
                                <SelectItem key={sr.id} value={sr.id}>{sr.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>

                      {/* Cards grid */}
                      <div className="flex-1 overflow-y-auto min-h-0 pr-1">
                        {financeLeadsLoading ? (
                          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">Loading projects...</div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pb-4">
                            {/* Office / General overhead card */}
                            <button
                              type="button"
                              onClick={() => { setLeadId("none"); setIsProjectPickerOpen(false) }}
                              className={`group text-left rounded-xl border-2 p-4 transition-all duration-200 hover:shadow-md ${
                                leadId === "none"
                                  ? "border-primary bg-primary/5"
                                  : "border-border bg-card hover:border-primary/50"
                              }`}
                            >
                              <div className="flex items-start justify-between mb-3">
                                <div className="p-2 rounded-lg bg-muted">
                                  <Building className="w-5 h-5 text-muted-foreground" />
                                </div>
                                {leadId === "none" && (
                                  <Badge className="text-[10px] bg-primary text-primary-foreground">Selected</Badge>
                                )}
                              </div>
                              <p className="font-semibold text-sm text-foreground">Office / General Overhead</p>
                              <p className="text-xs text-muted-foreground mt-1">Not project-specific</p>
                            </button>

                            {financeLeads.map((lead) => (
                              <button
                                key={lead.id}
                                type="button"
                                onClick={() => { setLeadId(lead.id); setIsProjectPickerOpen(false) }}
                                className={`group text-left rounded-xl border-2 p-4 transition-all duration-200 hover:shadow-md ${
                                  leadId === lead.id
                                    ? "border-primary bg-primary/5"
                                    : "border-border bg-card hover:border-primary/50"
                                }`}
                              >
                                <div className="flex items-start justify-between mb-3">
                                  <Badge
                                    variant="secondary"
                                    className={`text-[10px] font-semibold ${
                                      lead.stage === "CONVERSION" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" :
                                      lead.stage === "QUOTATION_PHASE" ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200" :
                                      lead.stage === "BUDGET_PHASE" ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" :
                                      lead.stage === "VISUALIZATION_PHASE" ? "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200" :
                                      lead.stage === "CLOSED" ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" :
                                      ""
                                    }`}
                                  >
                                    {lead.stage === "QUOTATION_PHASE" ? "Quotation" :
                                     lead.stage === "BUDGET_PHASE" ? "Budget" :
                                     lead.stage === "VISUALIZATION_PHASE" ? "Visualization" :
                                     lead.stage === "CONVERSION" ? "Conversion" :
                                     lead.stage === "CLOSED" ? "Closed" : lead.stage}
                                  </Badge>
                                  {leadId === lead.id && (
                                    <Badge className="text-[10px] bg-primary text-primary-foreground">Selected</Badge>
                                  )}
                                </div>
                                <p className="font-semibold text-sm text-foreground leading-snug mb-2">{lead.name}</p>
                                <div className="space-y-1">
                                  {lead.location && (
                                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                                      <MapPin className="w-3 h-3 shrink-0" />
                                      <span className="truncate">{lead.location}</span>
                                    </p>
                                  )}
                                  {lead.phone && (
                                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                                      <Phone className="w-3 h-3 shrink-0" />
                                      {lead.phone}
                                    </p>
                                  )}
                                  {lead.srCrm && (
                                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                                      <User className="w-3 h-3 shrink-0" />
                                      {lead.srCrm}
                                    </p>
                                  )}
                                </div>
                              </button>
                            ))}

                            {!financeLeadsLoading && financeLeads.length === 0 && (
                              <div className="col-span-full text-center py-10 text-sm text-muted-foreground">
                                No projects found matching your search.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              )}

              {category === "SITE_VISIT_PAYMENT" && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Select Site Visit</label>
                    <Dialog open={isVisitPickerOpen} onOpenChange={setIsVisitPickerOpen}>
                      <DialogTrigger asChild>
                        <Button type="button" variant="outline" className="w-full justify-between h-auto min-h-10 px-3 py-2">
                          <span className="flex items-center gap-2 text-left">
                            {selectedVisit ? (
                              <span>
                                {selectedVisit.lead.name} - {new Date(selectedVisit.scheduledAt).toLocaleDateString()}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Search and select a visit</span>
                            )}
                          </span>
                          <Search className="w-4 h-4 text-muted-foreground" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-[95vw] md:max-w-2xl bg-card flex flex-col h-[70vh]">
                        <DialogHeader className="shrink-0">
                          <DialogTitle>Select Visit to Pay For</DialogTitle>
                        </DialogHeader>
                        <div className="p-1 shrink-0">
                          <Input
                            placeholder="Search by Lead Name or Phone (min 2 chars)..."
                            value={visitSearch}
                            onChange={(e) => {
                              setVisitSearch(e.target.value)
                            }}
                          />
                        </div>
                        <div className="flex-1 overflow-y-auto pr-1">
                          {visitSearchLoading ? (
                            <div className="flex items-center justify-center h-20 text-muted-foreground text-sm">Searching...</div>
                          ) : visitSearchResults.length === 0 ? (
                            <div className="text-center py-10 text-sm text-muted-foreground">
                              {visitSearch.length < 2 ? "Type at least 2 characters to search" : "No visits found with a fee."}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {visitSearchResults.map((v) => (
                                <button
                                  key={v.id}
                                  type="button"
                                  className="w-full text-left rounded-xl border-2 p-3 transition-all duration-200 bg-card hover:border-primary/50"
                                  onClick={() => {
                                    setVisitId(v.id)
                                    setSelectedVisit(v)
                                    setLeadId(v.lead.id) // Auto-fill lead
                                    if (v.visitFee && !amount) {
                                      // Suggest remaining amount
                                      const remaining = v.visitFee - v.feePaidAmount
                                      if (remaining > 0) setAmount(remaining.toString())
                                    }
                                    if (v.assignedTo?.id && visitTeamMembers.some(m => m.id === v.assignedTo.id)) {
                                      setCollectedById(v.assignedTo.id) // Auto-fill collectedBy
                                    }
                                    setIsVisitPickerOpen(false)
                                  }}
                                >
                                  <div className="flex justify-between items-start mb-1">
                                    <p className="font-semibold">{v.lead.name}</p>
                                    <div className="text-right flex items-center gap-2">
                                      <span className="text-sm font-medium">{v.visitFee} BDT</span>
                                      {v.feeIsPaid ? (
                                        <Badge className="bg-success text-success-foreground">Paid</Badge>
                                      ) : v.feeIsPartiallyPaid ? (
                                        <Badge className="bg-warning text-warning-foreground">Partial ({v.feePaidAmount})</Badge>
                                      ) : (
                                        <Badge variant="destructive">Unpaid</Badge>
                                      )}
                                    </div>
                                  </div>
                                  <div className="text-xs text-muted-foreground flex justify-between">
                                    <span>{new Date(v.scheduledAt).toLocaleDateString()}</span>
                                    <span>Team: {v.assignedTo?.fullName || 'Unassigned'}</span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Collected By (Visit Team)</label>
                    <Select value={collectedById || "none"} onValueChange={(val) => setCollectedById(val === "none" ? null : val)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select team member" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Not Applicable / None</SelectItem>
                        {visitTeamMembers.map((member) => (
                          <SelectItem key={member.id} value={member.id}>{member.fullName}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {/* ── CONVEYANCE inline picker ────────────────────────── */}
              {!editingTxId && category === "CONVEYANCE" && (
                <div className="space-y-2.5 rounded-lg border border-sky-500/30 bg-sky-500/5 p-3 text-xs">
                  <p className="font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5" /> Conveyance Bill Details
                  </p>

                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Select User *</label>
                    {convUsersLoading ? (
                      <div className="flex items-center gap-2 text-muted-foreground py-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading users...
                      </div>
                    ) : (
                      <Select value={convUserId} onValueChange={setConvUserId}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Choose user..." />
                        </SelectTrigger>
                        <SelectContent>
                          {convUsers.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.fullName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Conveyance Type *</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {CONVEYANCE_CATEGORIES.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => setConvType(c.value)}
                          className={`rounded border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                            convType === c.value
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-muted-foreground border-border hover:bg-muted"
                          }`}
                        >
                          {c.value === "TRAVEL" ? "Travel" : c.value === "FOOD" ? "Food" : "Mobile Bill"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {convType === "TRAVEL" && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          className="h-8 text-xs"
                          placeholder="Client Name *"
                          value={convClientName}
                          onChange={(e) => setConvClientName(e.target.value)}
                          required
                        />
                        <Input
                          className="h-8 text-xs"
                          placeholder="Project Address *"
                          value={convProjectAddress}
                          onChange={(e) => setConvProjectAddress(e.target.value)}
                          required
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          className="h-8 text-xs"
                          placeholder="From (e.g. Office) *"
                          value={convFrom}
                          onChange={(e) => setConvFrom(e.target.value)}
                          required
                        />
                        <Input
                          className="h-8 text-xs"
                          placeholder="To (e.g. Site) *"
                          value={convTo}
                          onChange={(e) => setConvTo(e.target.value)}
                          required
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Select value={convMode} onValueChange={setConvMode}>
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CONVEYANCE_MODES.map((m) => (
                              <SelectItem key={m.value} value={m.value}>
                                {m.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          className="h-8 text-xs"
                          placeholder="Purpose *"
                          value={convPurpose}
                          onChange={(e) => setConvPurpose(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {convType === "FOOD" && (
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">Time (Breakfast / Lunch / Dinner / Snacks) *</label>
                      <Select value={convMealTime} onValueChange={setConvMealTime}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FOOD_MEAL_TIMES.map((m) => (
                            <SelectItem key={m.value} value={m.value}>
                              {m.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {convType === "MOBILE_BILL" && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          className="h-8 text-xs"
                          placeholder="Phone Number *"
                          value={convPhone}
                          onChange={(e) => setConvPhone(e.target.value)}
                          required
                        />
                        <Select value={convMobileType} onValueChange={setConvMobileType}>
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {MOBILE_CONVEYANCE_TYPES.map((t) => (
                              <SelectItem key={t.value} value={t.value}>
                                {t.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Input
                        className="h-8 text-xs"
                        placeholder="Purpose of the Call *"
                        value={convPurpose}
                        onChange={(e) => setConvPurpose(e.target.value)}
                        required
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ── VENDOR PAYMENT inline picker ─────────────────────── */}
              {(category === "VENDOR_PAYMENT" || isEditingVendorPayment) && (
                <div className="space-y-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
                  <p className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> Vendor Payment Details
                  </p>

                  {/* Step 1 — Pick Vendor */}
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">1. Select Vendor</label>
                    {vendorListLoading ? (
                      <div className="flex items-center gap-2 text-muted-foreground py-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading vendors...
                      </div>
                    ) : (
                      <Select
                        value={selectedVendorId}
                        onValueChange={(v) => {
                          setSelectedVendorId(v)
                          setSelectedAgreementId("")
                          void loadVendorAgreements(v)
                        }}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Choose a vendor..." />
                        </SelectTrigger>
                        <SelectContent>
                          {vendorList.map((v) => (
                            <SelectItem key={v.id} value={v.id}>
                              {v.vendorName} {v.vendorCompanyName ? `(${v.vendorCompanyName})` : ''} [{v.vendorId}]
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {/* Step 2 — Pick Project Agreement */}
                  {selectedVendorId && (
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">2. Select Project Agreement</label>
                      {vendorAgreementsLoading ? (
                        <div className="flex items-center gap-2 text-muted-foreground py-1">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading agreements...
                        </div>
                      ) : vendorAgreements.length === 0 ? (
                        <p className="text-muted-foreground py-1">No project agreements found for this vendor.</p>
                      ) : (
                        <Select
                          value={selectedAgreementId}
                          onValueChange={(agId) => {
                            setSelectedAgreementId(agId)
                            const ag = vendorAgreements.find((a) => a.id === agId)
                            if (ag) {
                              setLeadId(ag.lead?.id ?? "none")
                              if (ag.balance > 0 && !amount) setAmount(String(ag.balance))
                            }
                          }}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Choose project agreement..." />
                          </SelectTrigger>
                          <SelectContent>
                            {vendorAgreements.map((ag) => (
                              <SelectItem key={ag.id} value={ag.id}>
                                {ag.lead?.name ?? (ag.leadId ? "Unknown Project" : "Office (Overhead)")}
                                {ag.workScope ? ` — ${ag.workScope}` : ""} — Due: ৳{(ag.balance ?? 0).toLocaleString()}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  )}

                  {/* Compact Agreement Summary */}
                  {selectedAgreementId && (() => {
                    const selectedAg = vendorAgreements.find((a) => a.id === selectedAgreementId)
                    if (!selectedAg) return null
                    return (
                      <div className="flex justify-between items-center bg-background/80 rounded px-2.5 py-1.5 border border-border text-[11px] text-muted-foreground">
                        <span>Contract: <strong className="text-foreground">৳{(selectedAg.agreementValue ?? 0).toLocaleString()}</strong></span>
                        <span>Paid: <strong className="text-emerald-600">৳{(selectedAg.totalPaid ?? 0).toLocaleString()}</strong></span>
                        <span>Due: <strong className="text-amber-600">৳{(selectedAg.balance ?? 0).toLocaleString()}</strong></span>
                      </div>
                    )
                  })()}

                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Amount (BDT)</label>
                  <Input
                    type="number"
                    placeholder="e.g. 5000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Date</label>
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">
                  Particulars / Description {category === "VENDOR_PAYMENT" ? "(Optional Note)" : ""}
                </label>
                <ParticularsAutoCorrectInput
                  multiline
                  placeholder={category === "VENDOR_PAYMENT" ? "Optional note (e.g. Stage 1 payment)" : "Details of the payment (e.g. Chowkath purchase, Eid Bonus)"}
                  value={particular}
                  onChange={setParticular}
                  rows={2}
                  required={category !== "VENDOR_PAYMENT"}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold">Attachment / Receipt (Optional)</label>
                {previewUrl ? (
                  <div className="flex flex-col gap-2">
                    <div className="w-full h-48 border rounded-lg overflow-hidden relative bg-muted flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewUrl} alt="Preview" className="max-w-full max-h-full object-contain" />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1"
                        onClick={() => document.getElementById('receipt-upload')?.click()}
                      >
                        Change Image
                      </Button>
                      <Button 
                        type="button" 
                        variant="destructive"
                        className="flex-1"
                        onClick={() => {
                          setImageFile(null)
                          setPreviewUrl(null)
                          const el = document.getElementById('receipt-upload') as HTMLInputElement
                          if (el) el.value = ''
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-24 border-dashed flex flex-col gap-2 bg-muted/20"
                    onClick={() => document.getElementById('receipt-upload')?.click()}
                  >
                    <Upload className="w-6 h-6 text-muted-foreground" />
                    <span className="text-muted-foreground">Click to upload image</span>
                  </Button>
                )}
                <input
                  id="receipt-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setImageFile(e.target.files[0])
                      setPreviewUrl(URL.createObjectURL(e.target.files[0]))
                    }
                  }}
                />
              </div>

              <Button type="submit" className="w-full mt-4" disabled={isUploading}>
                {isUploading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading & Saving...</> : "Confirm Entry"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* STATS HEADER */}
      {(() => {
        const totalAssets =
          allAccounts.length > 0
            ? allAccounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0)
            : balances.total
        const cashAccount =
          allAccounts.find((a) => a.name?.trim().toLowerCase() === "cash") ?? allAccounts[0]
        const bankAccount =
          allAccounts.find((a) => a.name?.trim().toLowerCase() === "bank") ?? allAccounts[1]
        const cashDrawerBalance = cashAccount ? Number(cashAccount.balance) || 0 : balances.cash
        const bankAccountBalance = bankAccount ? Number(bankAccount.balance) || 0 : balances.bank

        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 lg:gap-3 2xl:gap-4">
            <Card
              role="button"
              tabIndex={0}
              onClick={() => setIsAssetsModalOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  setIsAssetsModalOpen(true)
                }
              }}
              className="hover:ring-2 hover:ring-indigo-500/50 transition-all cursor-pointer bg-gradient-to-br from-indigo-500/10 via-indigo-600/5 to-transparent border border-indigo-500/20 backdrop-blur-md h-full"
            >
              <CardHeader className="flex flex-row items-center justify-between pb-0.5 px-3 pt-2.5 2xl:px-5 2xl:pt-4">
                <CardTitle className="text-[11px] 2xl:text-xs font-medium text-indigo-400">Total Assets</CardTitle>
                <DollarSign className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-indigo-400 shrink-0" />
              </CardHeader>
              <CardContent className="px-3 pb-2.5 2xl:px-5 2xl:pb-4">
                <div className="text-base lg:text-lg 2xl:text-2xl font-extrabold text-foreground tabular-nums">
                  {totalAssets.toLocaleString("en-US")} BDT
                </div>
                <p className="text-[10px] 2xl:text-xs text-muted-foreground mt-0.5">
                  All {allAccounts.length || ""} accounts combined. Click to view breakdown.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-emerald-500/10 via-emerald-600/5 to-transparent border border-emerald-500/20 backdrop-blur-md">
              <CardHeader className="flex flex-row items-center justify-between pb-0.5 px-3 pt-2.5 2xl:px-5 2xl:pt-4">
                <CardTitle className="text-[11px] 2xl:text-xs font-medium text-emerald-400">Cash Drawer Balance</CardTitle>
                <Building className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-emerald-400 shrink-0" />
              </CardHeader>
              <CardContent className="px-3 pb-2.5 2xl:px-5 2xl:pb-4">
                <div className="text-base lg:text-lg 2xl:text-2xl font-extrabold text-foreground tabular-nums">
                  {cashDrawerBalance.toLocaleString("en-US")} BDT
                </div>
                <p className="text-[10px] 2xl:text-xs text-muted-foreground mt-0.5">
                  {cashAccount ? `${cashAccount.name} account balance` : "Ready cash available in office vault"}
                </p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-sky-500/10 via-sky-600/5 to-transparent border border-sky-500/20 backdrop-blur-md">
              <CardHeader className="flex flex-row items-center justify-between pb-0.5 px-3 pt-2.5 2xl:px-5 2xl:pt-4">
                <CardTitle className="text-[11px] 2xl:text-xs font-medium text-sky-400">Bank Accounts Valuation</CardTitle>
                <Building className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-sky-400 shrink-0" />
              </CardHeader>
              <CardContent className="px-3 pb-2.5 2xl:px-5 2xl:pb-4">
                <div className="text-base lg:text-lg 2xl:text-2xl font-extrabold text-foreground tabular-nums">
                  {bankAccountBalance.toLocaleString("en-US")} BDT
                </div>
                <p className="text-[10px] 2xl:text-xs text-muted-foreground mt-0.5">
                  {bankAccount ? `${bankAccount.name} account balance` : "Bank account balance"}
                </p>
              </CardContent>
            </Card>
          </div>
        )
      })()}

      {/* TOTAL ASSETS ACCOUNT BREAKDOWN DIALOG */}
      <Dialog open={isAssetsModalOpen} onOpenChange={setIsAssetsModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-indigo-400" />
              Total Assets Breakdown
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {allAccounts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No accounts found.</p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                {allAccounts.map((acc) => {
                  const bal = Number(acc.balance) || 0
                  return (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between px-4 py-3 bg-card hover:bg-muted/40 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-sm truncate">{acc.name}</span>
                        {!acc.isActive && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground">
                            Disabled
                          </Badge>
                        )}
                      </div>
                      <span
                        className={`font-semibold text-sm tabular-nums ${
                          bal < 0 ? "text-rose-500" : "text-foreground"
                        }`}
                      >
                        ৳{bal.toLocaleString("en-US")}
                      </span>
                    </div>
                  )
                })}
                <div className="flex items-center justify-between px-4 py-3 bg-muted/60 font-bold">
                  <span className="text-sm">Total Assets</span>
                  <span className="text-sm text-indigo-400 tabular-nums">
                    ৳{allAccounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0).toLocaleString("en-US")}
                  </span>
                </div>
              </div>
            )}
            <div className="flex justify-end pt-1">
              <Link href="/crm/admin/finance/settings/accounts" prefetch={false}>
                <Button type="button" variant="outline" size="sm">
                  Manage Accounts
                </Button>
              </Link>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* EXCEL-STYLE DAILY JOURNAL SHEET */}
      <Card className="overflow-hidden border border-border shadow-sm">
        <CardHeader className="flex flex-col gap-2 px-3 py-2.5 bg-muted/30 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary shrink-0" />
              <div>
                <CardTitle className="text-sm lg:text-base font-bold leading-tight">Daily Journal Sheet</CardTitle>
                <CardDescription className="text-[11px] leading-tight">Click any column header to sort • Click any row to edit, delete, or download receipt.</CardDescription>
              </div>
            </div>
            {/* Search + Columns + Download */}
            <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0 flex-wrap">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search sheet..."
                  className="pl-8 w-full sm:w-44 lg:w-52 h-7 text-xs bg-background"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1 shrink-0 h-7 2xl:h-8 px-2 text-[11px] 2xl:text-xs"
                      >
                        <Columns3 className="w-3.5 h-3.5" />
                        Columns ({visibleColumns.length}/{JOURNAL_COLUMNS.length})
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-60 p-2.5 space-y-2">
                      <div className="flex items-center justify-between border-b border-border pb-1.5">
                        <span className="text-xs font-semibold">Show Columns</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setVisibleColumns(JOURNAL_COLUMNS.map((c) => c.key))}
                            className="text-[11px] text-primary hover:underline px-1"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleResetDefaultColumns()}
                            title="Reset to system default"
                            className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5 px-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset
                          </button>
                        </div>
                      </div>
                      <div className="space-y-0.5 max-h-64 overflow-y-auto pr-0.5">
                        {JOURNAL_COLUMNS.map((col) => {
                          const checked = isCol(col.key)
                          return (
                            <button
                              key={col.key}
                              type="button"
                              onClick={() => toggleColumn(col.key)}
                              className="w-full flex items-center justify-between px-2 py-1.5 rounded text-xs hover:bg-muted/60 transition-colors text-left"
                            >
                              <span className={checked ? "font-medium text-foreground" : "text-muted-foreground"}>
                                {col.label}
                              </span>
                              <span
                                className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                                  checked
                                    ? "bg-primary border-primary text-primary-foreground"
                                    : "border-border bg-background"
                                }`}
                              >
                                {checked && <Check className="w-3 h-3" />}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      <div className="pt-1.5 border-t border-border">
                        <Button
                          type="button"
                          size="sm"
                          className="w-full h-7 text-xs gap-1.5"
                          disabled={savingColumns}
                          onClick={() => void handleSaveDefaultColumns()}
                        >
                          {savingColumns ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Save className="w-3 h-3" />
                          )}
                          {savingColumns ? "Saving..." : "Save as Default"}
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1 shrink-0 h-7 2xl:h-8 px-2 text-[11px] 2xl:text-xs"
                        disabled={loading || filteredTransactions.length === 0}
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        Download PDF
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => void handleDownloadPDF("PROJECT")}>
                        Project Wise
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => void handleDownloadPDF("CATEGORY")}>
                        Category Wise
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* DATE FILTER TAGS */}
              <div className="flex flex-wrap items-center gap-2">
                {([
                  { key: "today", label: "Today" },
                  { key: "yesterday", label: "Yesterday" },
                  { key: "this_week", label: "This Week" },
                  { key: "this_month", label: "This Month" },
                ] as { key: DatePreset; label: string }[]).map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => handlePresetChange(key)}
                    className={`rounded-full px-2.5 py-1 text-[11px] 2xl:text-xs font-semibold border transition-all ${
                      datePreset === key
                        ? "bg-foreground text-background border-foreground shadow-sm"
                        : "bg-muted text-muted-foreground border-border hover:bg-accent hover:text-accent-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}

                {/* Custom Date Range Picker */}
                <div className="w-full sm:w-48 lg:w-52 2xl:w-60">
                  <DateRangePicker
                    value={customRange}
                    onChange={handleDateRangeChange}
                    placeholder="Custom date range"
                    className={`h-7 lg:h-8 text-[11px] lg:text-xs ${
                      datePreset === "custom" ? "border-foreground ring-1 ring-foreground" : ""
                    }`}
                  />
                </div>

                {/* Type filter */}
                <Select
                  value={filterType}
                  onValueChange={(v) => {
                    let nextCategories = filterCategories
                    if (nextCategories.length > 0 && (v === "INFLOW" || v === "OUTFLOW")) {
                      const source =
                        dbCategories.length > 0
                          ? dbCategories
                          : [
                              ...EXPENSE_CATEGORIES.map((c) => ({ key: c.key, type: "OUTFLOW" as const })),
                              ...INCOME_CATEGORIES.map((c) => ({ key: c.key, type: "INFLOW" as const })),
                            ]
                      const validKeys = new Set(source.filter((c) => c.type === v).map((c) => c.key))
                      nextCategories = nextCategories.filter((k) => validKeys.has(k))
                      if (nextCategories.length !== filterCategories.length) {
                        setFilterCategories(nextCategories)
                      }
                    }
                    setFilterType(v)
                    void loadJournalData(datePreset, customStart, customEnd, {
                      type: v,
                      categories: nextCategories,
                    })
                  }}
                >
                  <SelectTrigger className="h-7 lg:h-8 w-[calc(50%-0.25rem)] sm:w-28 text-[11px] lg:text-xs">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="INFLOW">Inflow Only</SelectItem>
                    <SelectItem value="OUTFLOW">Outflow Only</SelectItem>
                  </SelectContent>
                </Select>

                {/* Project filter */}
                <Select
                  value={filterLeadId}
                  onValueChange={(v) => {
                    setFilterLeadId(v)
                    void loadJournalData(datePreset, customStart, customEnd, { leadId: v })
                  }}
                >
                  <SelectTrigger className="h-7 lg:h-8 w-[calc(50%-0.25rem)] sm:w-36 2xl:w-44 text-[11px] lg:text-xs">
                    <SelectValue placeholder="All Projects" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Projects</SelectItem>
                    <SelectItem value="__unallocated__">Office / Unallocated</SelectItem>
                    {filterProjectOptions.map((proj) => (
                      <SelectItem key={proj.id} value={proj.id}>
                        {proj.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Multi-select Category filter */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 lg:h-8 w-[calc(50%-0.25rem)] sm:w-40 2xl:w-44 justify-between text-[11px] lg:text-xs font-normal px-2.5"
                    >
                      <span className="truncate">
                        {filterCategories.length === 0
                          ? "All Categories"
                          : filterCategories.length === 1
                          ? filterCategoryOptions.find((c) => c.key === filterCategories[0])?.label || filterCategories[0]
                          : `Categories (${filterCategories.length})`}
                      </span>
                      <Filter className="w-3 h-3 ml-1 shrink-0 opacity-60" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-60 p-2 space-y-1.5">
                    <div className="flex items-center justify-between border-b border-border pb-1.5 px-1">
                      <span className="text-xs font-semibold">Filter Categories</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const allKeys = filterCategoryOptions.map((c) => c.key)
                            setFilterCategories(allKeys)
                            void loadJournalData(datePreset, customStart, customEnd, { categories: allKeys })
                          }}
                          className="text-[11px] text-primary hover:underline"
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFilterCategories([])
                            void loadJournalData(datePreset, customStart, customEnd, { categories: [] })
                          }}
                          className="text-[11px] text-muted-foreground hover:text-foreground"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    <div className="max-h-60 overflow-y-auto space-y-0.5 pr-0.5">
                      {filterCategoryOptions.map((cat) => {
                        const checked = filterCategories.includes(cat.key)
                        return (
                          <button
                            key={cat.key}
                            type="button"
                            onClick={() => {
                              const next = checked
                                ? filterCategories.filter((k) => k !== cat.key)
                                : [...filterCategories, cat.key]
                              setFilterCategories(next)
                              void loadJournalData(datePreset, customStart, customEnd, { categories: next })
                            }}
                            className="w-full flex items-center justify-between px-2 py-1.5 rounded text-xs hover:bg-muted/60 transition-colors text-left"
                          >
                            <span className={`truncate pr-2 ${checked ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                              {cat.label}
                            </span>
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                checked
                                  ? "bg-primary border-primary text-primary-foreground"
                                  : "border-border bg-background"
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Account filter */}
                <Select
                  value={filterAccountId}
                  onValueChange={(v) => {
                    setFilterAccountId(v)
                    void loadJournalData(datePreset, customStart, customEnd, { financeAccountId: v })
                  }}
                >
                  <SelectTrigger className="h-7 lg:h-8 w-[calc(50%-0.25rem)] sm:w-32 2xl:w-40 text-[11px] lg:text-xs">
                    <SelectValue placeholder="All Accounts" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Accounts</SelectItem>
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* User filter */}
                <Select value={filterUser} onValueChange={setFilterUser}>
                  <SelectTrigger className="h-7 lg:h-8 w-[calc(50%-0.25rem)] sm:w-36 2xl:w-44 text-[11px] lg:text-xs">
                    <SelectValue placeholder="All Users" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users</SelectItem>
                    {filterUserOptions.map((u) => (
                      <SelectItem key={u.value} value={u.value}>
                        {u.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {(filterType !== "all" ||
                  filterLeadId !== "all" ||
                  filterCategories.length > 0 ||
                  filterAccountId !== "all" ||
                  filterUser !== "all" ||
                  searchTerm !== "") && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1"
                    onClick={() => {
                      setFilterType("all")
                      setFilterLeadId("all")
                      setFilterCategories([])
                      setFilterAccountId("all")
                      setFilterUser("all")
                      setSearchTerm("")
                      void loadJournalData(datePreset, customStart, customEnd, {
                        type: "all",
                        leadId: "all",
                        categories: [],
                        financeAccountId: "all",
                      })
                    }}
                  >
                    <X className="w-3.5 h-3.5" />
                    Clear
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {loading ? (
                // ── Skeleton ────────────────────────────────────────────────
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-muted/50 border-b border-border text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {isCol("sl") && <th className="p-3">S/L</th>}
                        {isCol("voucher") && <th className="p-3">Voucher No.</th>}
                        {isCol("date") && <th className="p-3">Date</th>}
                        {isCol("particulars") && <th className="p-3">Particulars</th>}
                        {isCol("project") && <th className="p-3">Allocated Project</th>}
                        {isCol("category") && <th className="p-3">Category</th>}
                        {isCol("account") && <th className="p-3">Account</th>}
                        {isCol("user") && <th className="p-3">User</th>}
                        {isCol("recorder") && <th className="p-3">Recorder</th>}
                        {isCol("receipt") && <th className="p-3 text-center">Receipt</th>}
                        {isCol("inflow") && <th className="p-3 text-right">Inflow (BDT)</th>}
                        {isCol("outflow") && <th className="p-3 text-right">Outflow (BDT)</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {Array.from({ length: 7 }).map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          {isCol("sl") && <td className="p-3"><div className="h-3 w-8 rounded bg-muted" /></td>}
                          {isCol("voucher") && <td className="p-3"><div className="h-3 w-16 rounded bg-muted" /></td>}
                          {isCol("date") && <td className="p-3"><div className="h-3 w-20 rounded bg-muted" /></td>}
                          {isCol("particulars") && <td className="p-3"><div className="h-3 w-40 rounded bg-muted" /></td>}
                          {isCol("project") && <td className="p-3"><div className="h-3 w-24 rounded bg-muted" /></td>}
                          {isCol("category") && <td className="p-3"><div className="h-3 w-28 rounded bg-muted" /></td>}
                          {isCol("account") && <td className="p-3"><div className="h-5 w-16 rounded-full bg-muted" /></td>}
                          {isCol("user") && <td className="p-3"><div className="h-3 w-20 rounded bg-muted" /></td>}
                          {isCol("recorder") && <td className="p-3"><div className="h-3 w-20 rounded bg-muted" /></td>}
                          {isCol("receipt") && <td className="p-3"><div className="h-6 w-6 rounded bg-muted mx-auto" /></td>}
                          {isCol("inflow") && <td className="p-3"><div className="h-3 w-16 rounded bg-muted ml-auto" /></td>}
                          {isCol("outflow") && <td className="p-3"><div className="h-3 w-16 rounded bg-muted ml-auto" /></td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : filteredTransactions.length === 0 && filteredTransfers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
                  <Calendar className="w-10 h-10 opacity-30" />
                  <p className="text-sm">No transactions found for this period.</p>
                </div>
              ) : (
                <>
                  {/* Mobile Card View (< md) */}
                  <div className="md:hidden space-y-2.5">
                    <div className="rounded-lg border border-border bg-muted/60 p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between font-semibold">
                        <span className="uppercase tracking-wider text-muted-foreground">
                          Total ({filteredTransactions.length}{" "}
                          {filteredTransactions.length === 1 ? "tx" : "txs"})
                        </span>
                        <span
                          className={
                            netProfit >= 0
                              ? "text-emerald-600 dark:text-emerald-400 font-bold"
                              : "text-rose-600 dark:text-rose-400 font-bold"
                          }
                        >
                          Net: {netProfit >= 0 ? "+" : ""}
                          {netProfit.toLocaleString()} BDT
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-border/60">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          Inflow: {totalInflow.toLocaleString()} BDT
                        </span>
                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                          Outflow: {totalOutflow.toLocaleString()} BDT
                        </span>
                      </div>
                    </div>

                    {journalTimeline.map((item) => {
                      if (item.kind === "transfer") {
                        const tr = item.transfer
                        return (
                          <div
                            key={`transfer-${tr.id}`}
                            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                              <div className="min-w-0">
                                <p className="font-semibold text-amber-700 dark:text-amber-300 flex flex-wrap items-center gap-1">
                                  <span>{Number(tr.amount).toLocaleString()} tk transferred:</span>
                                  <span>{tr.fromAccount?.name || "Unknown"}</span>
                                  <ArrowRight className="w-3.5 h-3.5 inline shrink-0" />
                                  <span>{tr.toAccount?.name || "Unknown"}</span>
                                </p>
                                <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
                                  {new Date(tr.date).toLocaleDateString("en-US", {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                  })}
                                </p>
                              </div>
                            </div>
                            <Link
                              href="/crm/accounts/transfers"
                              prefetch={false}
                              className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline shrink-0 whitespace-nowrap"
                            >
                              Transfers →
                            </Link>
                          </div>
                        )
                      }
                      const tx = item.tx
                      const idx = item.slIndex - 1
                      const isActive = activeTxId === tx.id
                      const isDeletingThis = isDeleting === tx.id
                      const isVendorTx = isVendorPaymentTx(tx)
                      const isCardTx = isDebitCardTx(tx)
                      const vendorName = isVendorTx ? getVendorNameForTx(tx) : null
                      return (
                        <div
                          key={tx.id}
                          onClick={() => setActiveTxId(isActive ? null : tx.id)}
                          className={`rounded-lg border p-3 space-y-2 cursor-pointer transition-colors ${
                            isActive
                              ? "bg-primary/5 border-primary/40"
                              : isCardTx
                              ? "bg-cyan-500/10 border-cyan-500/30 hover:bg-cyan-500/15"
                              : isVendorTx
                              ? "bg-violet-500/10 border-violet-500/30 hover:bg-violet-500/15"
                              : "bg-card border-border hover:bg-muted/20"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                <span className="font-semibold">#{idx + 1}</span>
                                <span className="font-mono">{tx.voucherNo || "-"}</span>
                                <span>•</span>
                                <span>
                                  {new Date(tx.date).toLocaleDateString("en-US", {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                  })}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-foreground break-words">
                                {tx.particular}
                              </p>
                            </div>
                            <span
                              className={`text-sm font-bold whitespace-nowrap tabular-nums ${
                                tx.type === "INFLOW" ? "text-emerald-500" : "text-rose-500"
                              }`}
                            >
                              {tx.type === "INFLOW" ? "+" : "-"}
                              {tx.amount.toLocaleString()} BDT
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            {tx.lead ? (
                              <Badge variant="secondary" className="font-semibold text-[11px]">
                                {tx.lead.name}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[11px] text-muted-foreground">
                                Office (Overhead)
                              </Badge>
                            )}
                            <Badge variant="outline" className="text-[11px]">
                              {getTxAccountLabel(tx)}
                            </Badge>
                            <Badge variant="outline" className="text-[11px] text-muted-foreground">
                              {getTxUserName(tx)}
                            </Badge>
                            {isVendorTx && vendorName ? (
                              <span className="inline-flex items-center gap-1 rounded border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-[11px]">
                                <strong className="font-bold text-violet-700 dark:text-violet-300">{vendorName}</strong>
                                <span className="text-muted-foreground">• {resolveTxCategoryLabel(tx)}</span>
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">
                                {resolveTxCategoryLabel(tx)}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/50">
                            <span>By {tx.recordedBy?.fullName || "—"}</span>
                            {tx.imageUrl && (
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 text-primary font-medium"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setLightboxImage(tx.imageUrl)
                                }}
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                Receipt
                              </button>
                            )}
                          </div>

                          {isActive && (
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1.5"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openEditTransaction(tx)
                                }}
                              >
                                <Pencil className="w-3 h-3" />
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-7 text-xs gap-1.5"
                                disabled={isDeletingThis}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDeleteTransaction(tx.id)
                                }}
                              >
                                <Trash2 className="w-3 h-3" />
                                {isDeletingThis ? "Deleting..." : "Delete"}
                              </Button>
                              {tx.type === "INFLOW" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs gap-1.5 border-emerald-500/50 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleDownloadMoneyReceipt(tx)
                                  }}
                                >
                                  <FileDown className="w-3.5 h-3.5" />
                                  Money Receipt PDF
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {/* Desktop / Laptop / Tablet Spreadsheet View (md+) */}
                  <div className="hidden md:block">
                    <div
                      ref={(el) => {
                        tableScrollRef.current = el
                        if (el) {
                          const nextWidth = el.scrollWidth
                          if (nextWidth !== tableScrollWidth) {
                            setTableScrollWidth(nextWidth)
                          }
                        }
                      }}
                      className="overflow-x-auto border-t border-border"
                    >
                      <table className="w-full table-auto text-left border-collapse">
                        <thead className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_0_hsl(var(--border))]">
                          <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wide text-muted-foreground bg-muted">
                            {isCol("sl") && (
                              <th className="w-10 px-2 py-1.5 border-r border-border text-center whitespace-nowrap">
                                S/L
                              </th>
                            )}
                            {isCol("voucher") && (
                              <th className="px-2 py-1.5 border-r border-border whitespace-nowrap">
                                Voucher
                              </th>
                            )}
                            {isCol("date") && (
                              <th
                                onClick={() => toggleSort("date")}
                                className="px-2 py-1.5 border-r border-border whitespace-nowrap cursor-pointer hover:bg-accent/50 select-none"
                              >
                                <span className="inline-flex items-center gap-1">
                                  Date <ArrowUpDown className="w-3 h-3 opacity-60" />
                                </span>
                              </th>
                            )}
                            {isCol("particulars") && (
                              <th className="px-2 py-1.5 border-r border-border">
                                Particulars
                              </th>
                            )}
                            {isCol("project") && (
                              <th
                                onClick={() => toggleSort("project")}
                                className="px-2 py-1.5 border-r border-border whitespace-nowrap cursor-pointer hover:bg-accent/50 select-none"
                              >
                                <span className="inline-flex items-center gap-1">
                                  Project <ArrowUpDown className="w-3 h-3 opacity-60" />
                                </span>
                              </th>
                            )}
                            {isCol("category") && (
                              <th
                                onClick={() => toggleSort("category")}
                                className="px-2 py-1.5 border-r border-border whitespace-nowrap cursor-pointer hover:bg-accent/50 select-none"
                              >
                                <span className="inline-flex items-center gap-1">
                                  Category <ArrowUpDown className="w-3 h-3 opacity-60" />
                                </span>
                              </th>
                            )}
                            {isCol("account") && (
                              <th
                                onClick={() => toggleSort("account")}
                                className="px-2 py-1.5 border-r border-border whitespace-nowrap cursor-pointer hover:bg-accent/50 select-none"
                              >
                                <span className="inline-flex items-center gap-1">
                                  Account <ArrowUpDown className="w-3 h-3 opacity-60" />
                                </span>
                              </th>
                            )}
                            {isCol("user") && (
                              <th className="px-2 py-1.5 border-r border-border whitespace-nowrap">
                                User
                              </th>
                            )}
                            {isCol("recorder") && (
                              <th className="px-2 py-1.5 border-r border-border whitespace-nowrap">
                                Recorder
                              </th>
                            )}
                            {isCol("receipt") && (
                              <th className="w-12 px-2 py-1.5 border-r border-border text-center whitespace-nowrap">
                                Rcpt
                              </th>
                            )}
                            {isCol("inflow") && (
                              <th
                                onClick={() => toggleSort("inflow")}
                                className="px-2.5 py-1.5 border-r border-border text-right whitespace-nowrap cursor-pointer hover:bg-accent/50 select-none"
                              >
                                <span className="inline-flex items-center justify-end gap-1">
                                  Inflow (BDT) <ArrowUpDown className="w-3 h-3 opacity-60" />
                                </span>
                              </th>
                            )}
                            {isCol("outflow") && (
                              <th
                                onClick={() => toggleSort("outflow")}
                                className="px-2.5 py-1.5 text-right whitespace-nowrap cursor-pointer hover:bg-accent/50 select-none"
                              >
                                <span className="inline-flex items-center justify-end gap-1">
                                  Outflow (BDT) <ArrowUpDown className="w-3 h-3 opacity-60" />
                                </span>
                              </th>
                            )}
                          </tr>
                          {/* Freeze-pane Summary Row */}
                          <tr className="bg-muted/95 border-b-2 border-border font-semibold text-xs">
                            {nonAmountVisibleCount > 0 && (
                              <td colSpan={nonAmountVisibleCount} className="px-2.5 py-1.5 border-r border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                                Total ({filteredTransactions.length}{" "}
                                {filteredTransactions.length === 1 ? "row" : "rows"})
                                <span className="ml-3 font-normal normal-case">
                                  Net:{" "}
                                  <span
                                    className={
                                      netProfit >= 0
                                        ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                        : "text-rose-600 dark:text-rose-400 font-bold"
                                    }
                                  >
                                    {netProfit >= 0 ? "+" : ""}
                                    {netProfit.toLocaleString()} BDT
                                  </span>
                                </span>
                              </td>
                            )}
                            {isCol("inflow") && (
                              <td className="px-2.5 py-1.5 border-r border-border text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                                {totalInflow.toLocaleString()}
                              </td>
                            )}
                            {isCol("outflow") && (
                              <td className="px-2.5 py-1.5 text-right font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap tabular-nums">
                                {totalOutflow.toLocaleString()}
                              </td>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-xs">
                          {journalTimeline.map((item) => {
                            if (item.kind === "transfer") {
                              const tr = item.transfer
                              return (
                                <tr
                                  key={`transfer-${tr.id}`}
                                  className="bg-amber-500/10 hover:bg-amber-500/15 border-y border-amber-500/30 transition-colors"
                                >
                                  <td colSpan={visibleColumns.length} className="px-2.5 py-1.5">
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                        <span className="font-semibold text-amber-700 dark:text-amber-300 inline-flex flex-wrap items-center gap-1">
                                          <span>{Number(tr.amount).toLocaleString()} tk transferred:</span>
                                          <span>{tr.fromAccount?.name || "Unknown"}</span>
                                          <ArrowRight className="w-3 h-3 inline shrink-0" />
                                          <span>{tr.toAccount?.name || "Unknown"}</span>
                                        </span>
                                        <span className="text-amber-700/75 dark:text-amber-300/75 whitespace-nowrap">
                                          (
                                          {new Date(tr.date).toLocaleDateString("en-US", {
                                            year: "2-digit",
                                            month: "short",
                                            day: "numeric",
                                          })}
                                          )
                                        </span>
                                      </div>
                                      <Link
                                        href="/crm/accounts/transfers"
                                        prefetch={false}
                                        className="font-semibold text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0"
                                      >
                                        View in Transfers →
                                      </Link>
                                    </div>
                                  </td>
                                </tr>
                              )
                            }
                            const tx = item.tx
                            const idx = item.slIndex - 1
                            const isActive = activeTxId === tx.id
                            const isDeletingThis = isDeleting === tx.id
                            const isVendorTx = isVendorPaymentTx(tx)
                            const isCardTx = isDebitCardTx(tx)
                            const vendorName = isVendorTx ? getVendorNameForTx(tx) : null
                            return (
                              <React.Fragment key={tx.id}>
                                <tr
                                  className={`cursor-pointer transition-colors ${
                                    isActive
                                      ? "bg-primary/10 ring-1 ring-inset ring-primary/40"
                                      : isCardTx
                                      ? "bg-cyan-500/10 hover:bg-cyan-500/15"
                                      : isVendorTx
                                      ? "bg-violet-500/10 hover:bg-violet-500/15"
                                      : "even:bg-muted/20 hover:bg-muted/40"
                                  }`}
                                  onClick={() => setActiveTxId(isActive ? null : tx.id)}
                                >
                                  {isCol("sl") && (
                                    <td className="px-2 py-1.5 border-r border-border text-center text-[11px] font-medium text-muted-foreground whitespace-nowrap tabular-nums">
                                      {idx + 1}
                                    </td>
                                  )}
                                  {isCol("voucher") && (
                                    <td className="px-2 py-1.5 border-r border-border font-mono text-[11px] whitespace-nowrap" title={tx.voucherNo || "-"}>
                                      {tx.voucherNo || "-"}
                                    </td>
                                  )}
                                  {isCol("date") && (
                                    <td className="px-2 py-1.5 border-r border-border whitespace-nowrap tabular-nums">
                                      {new Date(tx.date).toLocaleDateString("en-US", {
                                        year: "2-digit",
                                        month: "short",
                                        day: "numeric",
                                      })}
                                    </td>
                                  )}
                                  {isCol("particulars") && (
                                    <td className="px-2 py-1.5 border-r border-border max-w-[220px] truncate font-medium" title={tx.particular}>
                                      {tx.particular}
                                    </td>
                                  )}
                                  {isCol("project") && (
                                    <td className="px-2 py-1.5 border-r border-border max-w-[180px] truncate" title={tx.lead?.name || "Office (Overhead)"}>
                                      {tx.lead ? (
                                        <span className="font-medium text-foreground">{tx.lead.name}</span>
                                      ) : (
                                        <span className="text-muted-foreground">Office</span>
                                      )}
                                    </td>
                                  )}
                                  {isCol("category") && (
                                    <td
                                      className={`border-r border-border max-w-[170px] ${
                                        isVendorTx ? "p-0 align-middle" : "px-2 py-1.5 truncate"
                                      }`}
                                      title={
                                        isVendorTx && vendorName
                                          ? `${vendorName} — ${resolveTxCategoryLabel(tx)}`
                                          : resolveTxCategoryLabel(tx)
                                      }
                                    >
                                      {isVendorTx && vendorName ? (
                                        <div className="divide-y divide-violet-500/25">
                                          <div className="px-2 py-0.5 font-bold text-violet-700 dark:text-violet-300 truncate">
                                            {vendorName}
                                          </div>
                                          <div className="px-2 py-0.5 text-[11px] text-muted-foreground truncate">
                                            {resolveTxCategoryLabel(tx)}
                                          </div>
                                        </div>
                                      ) : (
                                        resolveTxCategoryLabel(tx)
                                      )}
                                    </td>
                                  )}
                                  {isCol("account") && (
                                    <td className="px-2 py-1.5 border-r border-border whitespace-nowrap" title={getTxAccountLabel(tx)}>
                                      {getTxAccountLabel(tx)}
                                    </td>
                                  )}
                                  {isCol("user") && (
                                    <td className="px-2 py-1.5 border-r border-border max-w-[140px] truncate font-medium" title={getTxUserName(tx)}>
                                      {getTxUserName(tx)}
                                    </td>
                                  )}
                                  {isCol("recorder") && (
                                    <td className="px-2 py-1.5 border-r border-border max-w-[130px] truncate" title={tx.recordedBy?.fullName || ""}>
                                      {tx.recordedBy?.fullName}
                                    </td>
                                  )}
                                  {isCol("receipt") && (
                                    <td className="px-2 py-1.5 border-r border-border text-center">
                                      {tx.imageUrl ? (
                                        <button
                                          type="button"
                                          className="inline-flex items-center justify-center w-6 h-6 rounded hover:bg-muted transition-colors text-primary"
                                          onClick={(e) => { e.stopPropagation(); setLightboxImage(tx.imageUrl) }}
                                          title="View Receipt"
                                        >
                                          <ImageIcon className="w-3.5 h-3.5" />
                                        </button>
                                      ) : (
                                        <span className="text-muted-foreground/30">-</span>
                                      )}
                                    </td>
                                  )}
                                  {isCol("inflow") && (
                                    <td className="px-2.5 py-1.5 border-r border-border text-right font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                                      {tx.type === "INFLOW" ? tx.amount.toLocaleString() : "-"}
                                    </td>
                                  )}
                                  {isCol("outflow") && (
                                    <td className="px-2.5 py-1.5 text-right font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap tabular-nums">
                                      {tx.type === "OUTFLOW" ? (
                                        <span className="inline-flex items-center justify-end gap-1">
                                          {isCardExpenseTx(tx) && (
                                            <span className="text-[9px] font-medium px-1 py-0 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300" title="Paid from User Debit Card (not double-counted in Total Outflow)">
                                              Card
                                            </span>
                                          )}
                                          {tx.amount.toLocaleString()}
                                        </span>
                                      ) : "-"}
                                    </td>
                                  )}
                                </tr>
                                {isActive && (
                                  <tr className="bg-primary/5 border-t-0">
                                    <td colSpan={visibleColumns.length} className="px-3 py-1.5 border-b border-border">
                                      <div className="flex flex-wrap items-center gap-2 justify-end">
                                        <span className="text-xs text-muted-foreground mr-auto">
                                          Row #{idx + 1} ({tx.voucherNo || tx.id.slice(0, 8)}) — Actions
                                        </span>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-7 text-xs gap-1.5"
                                          onClick={(e) => { e.stopPropagation(); openEditTransaction(tx) }}
                                        >
                                          <Pencil className="w-3 h-3" />
                                          Edit
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="destructive"
                                          className="h-7 text-xs gap-1.5"
                                          disabled={isDeletingThis}
                                          onClick={(e) => { e.stopPropagation(); handleDeleteTransaction(tx.id) }}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          {isDeletingThis ? "Deleting..." : "Delete"}
                                        </Button>
                                        {tx.type === "INFLOW" && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 text-xs gap-1.5 border-emerald-500/50 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                            onClick={(e) => { e.stopPropagation(); handleDownloadMoneyReceipt(tx) }}
                                          >
                                            <FileDown className="w-3.5 h-3.5" />
                                            Money Receipt PDF
                                          </Button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

      {/* Lightbox for Receipt Image */}
      <Dialog open={!!lightboxImage} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-3xl bg-transparent border-none p-0 overflow-hidden flex flex-col items-center justify-center">
          <DialogTitle className="sr-only">Receipt Image View</DialogTitle>
          {lightboxImage && (
            <div className="relative w-full max-h-[85vh] flex items-center justify-center bg-black/40 rounded-xl overflow-hidden backdrop-blur-sm p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxImage}
                alt="Receipt Full View"
                className="max-w-full max-h-[80vh] object-contain rounded-md shadow-2xl"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
