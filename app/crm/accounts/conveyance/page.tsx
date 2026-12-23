'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  CONVEYANCE_CATEGORIES,
  CONVEYANCE_MODES,
  FOOD_MEAL_TIMES,
  MOBILE_CONVEYANCE_TYPES,
  type ConveyanceCategoryValue,
} from '@/lib/conveyance-bills'
import { CalendarDays, Car, FileDown, Loader2, Phone, PlusCircle, RefreshCw, Trash2, Utensils, Wallet } from 'lucide-react'

type ConveyanceBill = {
  id: string
  requestId: string
  category: ConveyanceCategoryValue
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
  clientName: string
  clientLocation: string
  submittedAt: string
  requester: {
    id: string
    fullName: string
    email: string
    userDepartments: Array<{ department: { name: string } }>
  }
  status: string
  voucherNo: string | null
  accountsNote: string | null
  reviewedBy: { fullName: string } | null
  financeAccount?: { id: string; name: string } | null
  transactionId?: string | null
}

type ConveyanceRow = {
  id: string
  category: ConveyanceCategoryValue
  amount: number
  amountInWords: string
  clientName: string
  clientLocation: string
  createdAt: string
  status: string
  voucherNo: string | null
  accountsNote: string | null
  bills: Array<{
    id: string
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
  }>
  requester: ConveyanceBill['requester']
  reviewedBy: { fullName: string } | null
}

type DateGroup = {
  date: string
  count: number
  requestCount: number
  amount: number
  approvedAmount: number
  paidAmount: number
  bills: ConveyanceBill[]
}

type Payload = {
  requests: ConveyanceRow[]
  users: Array<{ id: string; fullName: string; email?: string }>
  totals: { count: number; billCount: number; amount: number; approvedAmount: number; paidAmount: number }
  categoryTotals?: Record<ConveyanceCategoryValue, { count: number; amount: number }>
  userTotals: Array<{ userId: string; name: string; count: number; requestCount: number; amount: number; approvedAmount: number; paidAmount: number }>
  dateGroups: DateGroup[]
  monthGroups: Array<{ month: string; dates: DateGroup[] }>
}

const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const initialRange = () => {
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - 6)
  return { start: isoDate(start), end: isoDate(end) }
}
const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
const formatMonth = (month: string) =>
  new Date(`${month}-01T00:00:00.000Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const money = (amount: number) => `৳${amount.toLocaleString('en-BD', { maximumFractionDigits: 2 })}`

const statusStyle: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-blue-100 text-blue-800',
  PAID: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-800',
}

const categoryStyle: Record<ConveyanceCategoryValue, string> = {
  TRAVEL: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
  FOOD: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
  MOBILE_BILL: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30',
}

const categoryLabel = (cat: string) =>
  CONVEYANCE_CATEGORIES.find((c) => c.value === cat)?.label ?? cat
const modeLabel = (mode: string) =>
  CONVEYANCE_MODES.find((option) => option.value === mode)?.label ?? mode
const mealLabel = (meal?: string | null) =>
  FOOD_MEAL_TIMES.find((m) => m.value === meal)?.label ?? meal ?? ''
const mobileTypeLabel = (t?: string | null) =>
  MOBILE_CONVEYANCE_TYPES.find((m) => m.value === t)?.label ?? t ?? ''

export default function AccountsConveyancePage() {
  const [range, setRange] = useState(initialRange)
  const [receivedBy, setReceivedBy] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ConveyanceCategoryValue>('ALL')
  const [voucher, setVoucher] = useState('')
  const [status, setStatus] = useState('ALL')
  const [payload, setPayload] = useState<Payload | null>(null)
  const [loading, setLoading] = useState(true)
  const [workingId, setWorkingId] = useState('')
  const [exporting, setExporting] = useState(false)

  // Record Conveyance Modal State
  const [accounts, setAccounts] = useState<Array<{ id: string; name: string; isActive: boolean }>>([])
  const [showRecordDialog, setShowRecordDialog] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [entryUserId, setEntryUserId] = useState('')
  const [entryAccountId, setEntryAccountId] = useState('')
  const [entryParticulars, setEntryParticulars] = useState('')
  const [entryCategory, setEntryCategory] = useState<ConveyanceCategoryValue>('TRAVEL')
  const [entryDate, setEntryDate] = useState(() => isoDate(new Date()))
  const [entryAmount, setEntryAmount] = useState('')

  // Travel fields
  const [clientName, setClientName] = useState('')
  const [projectAddress, setProjectAddress] = useState('')
  const [travelFrom, setTravelFrom] = useState('')
  const [travelTo, setTravelTo] = useState('')
  const [travelMode, setTravelMode] = useState('CNG')
  const [travelPurpose, setTravelPurpose] = useState('')

  // Food fields
  const [mealTime, setMealTime] = useState('LUNCH')

  // Mobile Bill fields
  const [phoneNumber, setPhoneNumber] = useState('')
  const [callPurpose, setCallPurpose] = useState('')
  const [mobileType, setMobileType] = useState('CALL')

  const params = useMemo(
    () =>
      new URLSearchParams({
        view: 'accounts',
        startDate: range.start,
        endDate: range.end,
        status,
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
        ...(receivedBy !== 'ALL' ? { receivedBy } : {}),
        ...(voucher.trim() ? { voucher: voucher.trim() } : {}),
      }),
    [range, receivedBy, categoryFilter, voucher, status],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/conveyance?${params}`, { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not load conveyance bills')
      setPayload(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load conveyance bills')
    } finally {
      setLoading(false)
    }
  }, [params])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/finance/accounts', { cache: 'no-store' })
        const json = await res.json()
        if (json?.success) {
          const active = (json.data || []).filter((a: { id: string; name: string; isActive: boolean }) => a.isActive)
          setAccounts(active)
          if (active.length > 0) {
            setEntryAccountId((prev) => prev || active[0].id)
          }
        }
      } catch {}
    })()
  }, [])

  const resetRecordForm = () => {
    setEntryDate(isoDate(new Date()))
    setEntryAmount('')
    setEntryParticulars('')
    setClientName('')
    setProjectAddress('')
    setTravelFrom('')
    setTravelTo('')
    setTravelMode('CNG')
    setTravelPurpose('')
    setMealTime('LUNCH')
    setPhoneNumber('')
    setCallPurpose('')
    setMobileType('CALL')
  }

  const handleRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!entryUserId) {
      toast.error('Please select a user')
      return
    }
    if (!entryAccountId) {
      toast.error('Please select a Payment Account (Cash / Bank)')
      return
    }
    const amt = Number(entryAmount)
    if (!amt || amt <= 0) {
      toast.error('Please enter a valid amount')
      return
    }

    let billPayload: Record<string, unknown>
    if (entryCategory === 'TRAVEL') {
      if (!clientName.trim() || !projectAddress.trim() || !travelFrom.trim() || !travelTo.trim() || !travelPurpose.trim()) {
        toast.error('Client Name, Project Address, Route, Purpose, and Amount are required for Travel Conveyance')
        return
      }
      billPayload = {
        date: entryDate,
        from: travelFrom.trim(),
        to: travelTo.trim(),
        mode: travelMode,
        purpose: travelPurpose.trim(),
        amount: amt,
      }
    } else if (entryCategory === 'FOOD') {
      if (!mealTime) {
        toast.error('Meal Time and Amount are required for Food Conveyance')
        return
      }
      billPayload = {
        date: entryDate,
        mealTime,
        purpose: entryParticulars.trim(),
        amount: amt,
      }
    } else {
      if (!phoneNumber.trim() || !callPurpose.trim() || !mobileType) {
        toast.error('Phone Number, Purpose of Call, Type, and Amount are required for Mobile Bill Conveyance')
        return
      }
      billPayload = {
        date: entryDate,
        phoneNumber: phoneNumber.trim(),
        purpose: callPurpose.trim(),
        mobileType,
        amount: amt,
      }
    }

    setSubmitting(true)
    try {
      const response = await fetch('/api/conveyance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterId: entryUserId,
          financeAccountId: entryAccountId,
          particulars: entryParticulars.trim() || undefined,
          category: entryCategory,
          clientName: entryCategory === 'TRAVEL' ? clientName.trim() : undefined,
          clientLocation: entryCategory === 'TRAVEL' ? projectAddress.trim() : undefined,
          bills: [billPayload],
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Could not record conveyance')
      }
      toast.success(`${categoryLabel(entryCategory)} recorded & logged on Finance!`)
      setShowRecordDialog(false)
      resetRecordForm()
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not record conveyance')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteConveyance = async (requestId: string) => {
    if (!confirm('Delete this conveyance and its linked Finance transaction?')) return
    setWorkingId(requestId)
    try {
      const response = await fetch(`/api/conveyance/${requestId}`, { method: 'DELETE' })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not delete conveyance')
      toast.success('Conveyance deleted from all places')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete conveyance')
    } finally {
      setWorkingId('')
    }
  }

  const update = async (requestId: string, nextStatus: 'APPROVED' | 'REJECTED' | 'PAID') => {
    setWorkingId(requestId)
    try {
      const response = await fetch(`/api/conveyance/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not update request')
      toast.success(
        nextStatus === 'APPROVED'
          ? `Approved · voucher ${data.request.voucherNo}`
          : nextStatus === 'PAID'
          ? 'Marked as paid'
          : 'Request rejected',
      )
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update request')
    } finally {
      setWorkingId('')
    }
  }

  const exportPdf = async () => {
    setExporting(true)
    try {
      const response = await fetch(`/api/conveyance/report?${params}`)
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(data?.error || 'Could not generate PDF')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'conveyance-report.pdf'
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not generate PDF')
    } finally {
      setExporting(false)
    }
  }

  const grouped = payload?.monthGroups ?? []
  const requestRows = payload?.requests ?? []
  const requestById = new Map(requestRows.map((row) => [row.id, row]))

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Conveyance Bills</h1>
          <p className="text-sm text-muted-foreground">
            Manage Travel, Food, and Mobile Bill conveyances by user, review disbursements, and export reports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => {
              resetRecordForm()
              setShowRecordDialog(true)
            }}
            className="gap-1.5"
          >
            <PlusCircle className="h-4 w-4" />
            Record Conveyance
          </Button>
          <Button variant="outline" onClick={() => void exportPdf()} disabled={exporting || loading}>
            {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
            Export PDF
          </Button>
        </div>
      </div>

      {/* Category Quick Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter('ALL')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all ${
            categoryFilter === 'ALL'
              ? 'bg-foreground text-background border-foreground shadow-sm'
              : 'bg-muted text-muted-foreground border-border hover:bg-accent'
          }`}
        >
          All Categories ({payload?.totals?.billCount ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setCategoryFilter('TRAVEL')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all inline-flex items-center gap-1.5 ${
            categoryFilter === 'TRAVEL'
              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
              : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30 hover:bg-sky-500/20'
          }`}
        >
          <Car className="w-3.5 h-3.5" />
          Travel ({payload?.categoryTotals?.TRAVEL?.count ?? 0}) · {money(payload?.categoryTotals?.TRAVEL?.amount ?? 0)}
        </button>
        <button
          type="button"
          onClick={() => setCategoryFilter('FOOD')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all inline-flex items-center gap-1.5 ${
            categoryFilter === 'FOOD'
              ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
          }`}
        >
          <Utensils className="w-3.5 h-3.5" />
          Food ({payload?.categoryTotals?.FOOD?.count ?? 0}) · {money(payload?.categoryTotals?.FOOD?.amount ?? 0)}
        </button>
        <button
          type="button"
          onClick={() => setCategoryFilter('MOBILE_BILL')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all inline-flex items-center gap-1.5 ${
            categoryFilter === 'MOBILE_BILL'
              ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
              : 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30 hover:bg-violet-500/20'
          }`}
        >
          <Phone className="w-3.5 h-3.5" />
          Mobile Bill ({payload?.categoryTotals?.MOBILE_BILL?.count ?? 0}) · {money(payload?.categoryTotals?.MOBILE_BILL?.amount ?? 0)}
        </button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <label className="space-y-1 text-xs">
            Bill date from
            <Input type="date" value={range.start} onChange={(e) => setRange((r) => ({ ...r, start: e.target.value }))} />
          </label>
          <label className="space-y-1 text-xs">
            Bill date to
            <Input type="date" value={range.end} onChange={(e) => setRange((r) => ({ ...r, end: e.target.value }))} />
          </label>
          <label className="space-y-1 text-xs">
            User
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={receivedBy}
              onChange={(e) => setReceivedBy(e.target.value)}
            >
              <option value="ALL">All users</option>
              {payload?.users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.fullName}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            Voucher no.
            <Input placeholder="Search voucher" value={voucher} onChange={(e) => setVoucher(e.target.value)} />
          </label>
          <label className="space-y-1 text-xs">
            Status
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="PAID">Paid</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </label>
          <div className="flex items-end">
            <Button className="w-full" variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Requests</div>
            <div className="mt-1 text-2xl font-semibold">{payload?.totals?.count ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Bill rows</div>
            <div className="mt-1 text-2xl font-semibold">{payload?.totals?.billCount ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Requested total</div>
            <div className="mt-1 text-2xl font-semibold">{money(payload?.totals?.amount ?? 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-muted-foreground">Paid total</div>
            <div className="mt-1 text-2xl font-semibold">{money(payload?.totals?.paidAmount ?? 0)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="requests">
        <TabsList>
          <TabsTrigger value="requests">Requests & history</TabsTrigger>
          <TabsTrigger value="transactions">Transaction view</TabsTrigger>
          <TabsTrigger value="users">User summary</TabsTrigger>
        </TabsList>

        <TabsContent value="requests">
          <Card>
            <CardHeader>
              <CardTitle>Conveyance request history</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {loading ? (
                <div className="flex justify-center p-10">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : grouped.length ? (
                grouped.map((month) => (
                  <section key={month.month} className="space-y-4">
                    <h2 className="border-b pb-2 text-lg font-semibold">{formatMonth(month.month)}</h2>
                    {month.dates.map((day) => (
                      <div key={day.date}>
                        <div className="mb-2 flex items-center justify-between border-b pb-2">
                          <h3 className="font-medium">{formatDate(day.date)}</h3>
                          <span className="text-sm text-muted-foreground">
                            {day.count} bills · {money(day.amount)}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {day.bills.map((bill) => {
                            const requestRow = requestById.get(bill.requestId)
                            const firstBillForRequest = requestRow?.bills[0]?.id === bill.id
                            const cat = (bill.category || 'TRAVEL') as ConveyanceCategoryValue
                            return (
                              <div key={bill.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
                                <div className="min-w-[240px] flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium">{bill.requester.fullName}</span>
                                    <Badge variant="outline" className={categoryStyle[cat] ?? ''}>
                                      {categoryLabel(cat)}
                                    </Badge>
                                    <Badge className={statusStyle[bill.status] ?? ''}>{bill.status}</Badge>
                                  </div>

                                  {cat === 'TRAVEL' && (
                                    <>
                                      <div className="mt-1 text-sm font-medium">
                                        {bill.clientName} · {bill.clientLocation}
                                      </div>
                                      <p className="mt-1 text-sm">
                                        {bill.from} → {bill.to} · {modeLabel(bill.mode)} · {bill.purpose}
                                      </p>
                                    </>
                                  )}

                                  {cat === 'FOOD' && (
                                    <p className="mt-1.5 text-sm">
                                      <strong>Time:</strong> {mealLabel(bill.mealTime) || bill.from}
                                      {bill.purpose && bill.purpose !== (mealLabel(bill.mealTime) || bill.from)
                                        ? ` · ${bill.purpose}`
                                        : ''}
                                    </p>
                                  )}

                                  {cat === 'MOBILE_BILL' && (
                                    <p className="mt-1.5 text-sm">
                                      <strong>Phone:</strong> {bill.phoneNumber || bill.from} ·{' '}
                                      <strong>Type:</strong> {mobileTypeLabel(bill.mobileType) || bill.to} ·{' '}
                                      <strong>Purpose:</strong> {bill.purpose}
                                    </p>
                                  )}

                                  <p className="mt-1 text-xs text-muted-foreground">
                                    Bill {money(bill.amount)} · Submitted {formatDate(bill.submittedAt)}
                                    {bill.financeAccount?.name ? ` · Paid from ${bill.financeAccount.name}` : ''}
                                    {bill.voucherNo ? ` · Voucher ${bill.voucherNo}` : ''}
                                  </p>
                                  {bill.accountsNote && (
                                    <p className="mt-1 text-xs text-muted-foreground">Accounts note: {bill.accountsNote}</p>
                                  )}
                                </div>

                                <div className="flex flex-wrap gap-2">
                                  {firstBillForRequest && bill.status === 'PENDING' && (
                                    <>
                                      <Button
                                        size="sm"
                                        disabled={workingId === bill.requestId}
                                        onClick={() => void update(bill.requestId, 'APPROVED')}
                                      >
                                        {workingId === bill.requestId ? (
                                          <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                          'Approve request'
                                        )}
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={workingId === bill.requestId}
                                        onClick={() => void update(bill.requestId, 'REJECTED')}
                                      >
                                        Reject
                                      </Button>
                                    </>
                                  )}
                                  {firstBillForRequest && bill.status === 'APPROVED' && (
                                    <Button
                                      size="sm"
                                      disabled={workingId === bill.requestId}
                                      onClick={() => void update(bill.requestId, 'PAID')}
                                    >
                                      {workingId === bill.requestId ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        'Mark paid'
                                      )}
                                    </Button>
                                  )}
                                  {firstBillForRequest && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="text-destructive hover:bg-destructive/10"
                                      disabled={workingId === bill.requestId}
                                      onClick={() => void handleDeleteConveyance(bill.requestId)}
                                      title="Delete conveyance"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </section>
                ))
              ) : (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No conveyance bills match these filters.
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5" />
                Bills by date
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : payload?.dateGroups.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left">
                        <th className="p-3">Bill date</th>
                        <th className="p-3">Bills</th>
                        <th className="p-3">Requests</th>
                        <th className="p-3">Requested</th>
                        <th className="p-3">Approved</th>
                        <th className="p-3">Paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.dateGroups.map((group) => (
                        <tr key={group.date} className="border-b">
                          <td className="p-3">{formatDate(group.date)}</td>
                          <td className="p-3">{group.count}</td>
                          <td className="p-3">{group.requestCount}</td>
                          <td className="p-3">{money(group.amount)}</td>
                          <td className="p-3">{money(group.approvedAmount)}</td>
                          <td className="p-3">{money(group.paidAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">No conveyance bills in this period.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5" />
                User totals for filtered period
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : payload?.userTotals.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left">
                        <th className="p-3">User</th>
                        <th className="p-3">Bills</th>
                        <th className="p-3">Requests</th>
                        <th className="p-3">Requested</th>
                        <th className="p-3">Approved</th>
                        <th className="p-3">Paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.userTotals.map((user) => (
                        <tr key={user.userId} className="border-b">
                          <td className="p-3 font-medium">{user.name}</td>
                          <td className="p-3">{user.count}</td>
                          <td className="p-3">{user.requestCount}</td>
                          <td className="p-3">{money(user.amount)}</td>
                          <td className="p-3">{money(user.approvedAmount)}</td>
                          <td className="p-3">{money(user.paidAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">No user totals in this period.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Record Conveyance Dialog */}
      <Dialog open={showRecordDialog} onOpenChange={setShowRecordDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Conveyance by User</DialogTitle>
            <DialogDescription className="text-xs">
              Select a user and choose the conveyance category (Travel, Food, or Mobile Bill).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRecordSubmit} className="space-y-4 pt-2">
            {/* User & Payment Account Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Select User *</Label>
                <select
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  value={entryUserId}
                  onChange={(e) => setEntryUserId(e.target.value)}
                  required
                >
                  <option value="">Choose a user...</option>
                  {payload?.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} {u.email ? `(${u.email})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Payment Account *</Label>
                <select
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                  value={entryAccountId}
                  onChange={(e) => setEntryAccountId(e.target.value)}
                  required
                >
                  <option value="">Choose account...</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Selection */}
            <div className="space-y-1.5">
              <Label className="text-xs">Conveyance Category *</Label>
              <div className="grid grid-cols-3 gap-2">
                {CONVEYANCE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setEntryCategory(cat.value)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-all text-center ${
                      entryCategory === cat.value
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-muted/40 text-muted-foreground border-border hover:bg-muted'
                    }`}
                  >
                    {cat.value === 'TRAVEL' ? 'Travel' : cat.value === 'FOOD' ? 'Food' : 'Mobile Bill'}
                  </button>
                ))}
              </div>
            </div>

            {/* Date & Amount */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Date *</Label>
                <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Amount (BDT) *</Label>
                <Input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="0"
                  value={entryAmount}
                  onChange={(e) => setEntryAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* TRAVEL FIELDS */}
            {entryCategory === 'TRAVEL' && (
              <div className="space-y-3 rounded-lg border border-sky-500/30 bg-sky-500/5 p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-xs">Client Name *</Label>
                    <Input
                      placeholder="e.g. Mr. Hasan"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Project Address *</Label>
                    <Input
                      placeholder="e.g. Gulshan-2, Road 45"
                      value={projectAddress}
                      onChange={(e) => setProjectAddress(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-xs">From *</Label>
                    <Input
                      placeholder="e.g. Office"
                      value={travelFrom}
                      onChange={(e) => setTravelFrom(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">To *</Label>
                    <Input
                      placeholder="e.g. Site"
                      value={travelTo}
                      onChange={(e) => setTravelTo(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-xs">Transport Mode *</Label>
                    <select
                      className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                      value={travelMode}
                      onChange={(e) => setTravelMode(e.target.value)}
                    >
                      {CONVEYANCE_MODES.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Purpose *</Label>
                    <Input
                      placeholder="e.g. Site visit / measurement"
                      value={travelPurpose}
                      onChange={(e) => setTravelPurpose(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {/* FOOD FIELDS */}
            {entryCategory === 'FOOD' && (
              <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Time (Breakfast / Lunch / Dinner / Snacks) *</Label>
                  <select
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                    value={mealTime}
                    onChange={(e) => setMealTime(e.target.value)}
                    required
                  >
                    {FOOD_MEAL_TIMES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* MOBILE BILL FIELDS */}
            {entryCategory === 'MOBILE_BILL' && (
              <div className="space-y-3 rounded-lg border border-violet-500/30 bg-violet-500/5 p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-xs">Phone Number *</Label>
                    <Input
                      placeholder="e.g. 01XXXXXXXXX"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Type (Internet / Others / Call) *</Label>
                    <select
                      className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                      value={mobileType}
                      onChange={(e) => setMobileType(e.target.value)}
                      required
                    >
                      {MOBILE_CONVEYANCE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Purpose of the Call *</Label>
                  <Input
                    placeholder="e.g. Client follow-up / Site coordination"
                    value={callPurpose}
                    onChange={(e) => setCallPurpose(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            {/* Particulars */}
            <div className="space-y-1.5">
              <Label className="text-xs">Particulars *</Label>
              <Input
                placeholder="e.g. Lunch for site team / Conveyance details"
                value={entryParticulars}
                onChange={(e) => setEntryParticulars(e.target.value)}
                required
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowRecordDialog(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="gap-1.5">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Conveyance
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
