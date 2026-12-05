"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  ArrowLeftRight,
  ArrowRight,
  Banknote,
  ChevronLeft,
  Landmark,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { DateRangePicker, type DateRange } from "@/components/ui/date-range-picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { InterAccountTransferDialog } from "@/components/finance/inter-account-transfer-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type FinanceAccount = {
  id: string
  name: string
  isActive: boolean
  balance: number
}

type TransferRow = {
  id: string
  date: string
  amount: number
  fromAccountId: string
  toAccountId: string
  particular: string
  voucherNo: string | null
  note: string | null
  imageUrl: string | null
  fromAccount: { id: string; name: string; isActive: boolean }
  toAccount: { id: string; name: string; isActive: boolean }
  recordedBy: { id: string; fullName: string }
  outflowTransaction: { id: string; voucherNo: string | null; serialNo: number }
  inflowTransaction: { id: string; voucherNo: string | null; serialNo: number }
}

type TransfersPayload = {
  transfers: TransferRow[]
  accounts: FinanceAccount[]
  summary: {
    totalTransfersCount: number
    totalTransferredAmount: number
  }
}

function fmtMoney(n: number) {
  return `৳${n.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export default function InterAccountTransfersPage() {
  const [data, setData] = useState<TransfersPayload>({
    transfers: [],
    accounts: [],
    summary: { totalTransfersCount: 0, totalTransferredAmount: 0 },
  })
  const [loading, setLoading] = useState(true)

  // Filters
  const [search, setSearch] = useState("")
  const [accountFilter, setAccountFilter] = useState("ALL")
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined)

  // New transfer dialog
  const [createOpen, setCreateOpen] = useState(false)

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<TransferRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchTransfers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set("search", search.trim())
      if (accountFilter !== "ALL") params.set("accountId", accountFilter)
      if (dateRange?.from) params.set("startDate", dateRange.from.toISOString())
      if (dateRange?.to) params.set("endDate", dateRange.to.toISOString())

      const res = await fetch(`/api/finance/transfers?${params.toString()}`)
      const json = await res.json()
      if (!json.success) {
        toast.error(json.error || "Failed to load transfers")
        return
      }
      setData(json.data)
    } catch {
      toast.error("Failed to load inter-account transfers")
    } finally {
      setLoading(false)
    }
  }, [search, accountFilter, dateRange])

  useEffect(() => {
    fetchTransfers()
  }, [fetchTransfers])

  const activeAccounts = useMemo(
    () => data.accounts.filter((a) => a.isActive),
    [data.accounts],
  )

  const totalCompanyBalance = useMemo(
    () => activeAccounts.reduce((sum, a) => sum + a.balance, 0),
    [activeAccounts],
  )

  const openCreateModal = () => {
    if (activeAccounts.length < 2) {
      toast.error("You need at least 2 active finance accounts to transfer balances")
      return
    }
    setCreateOpen(true)
  }

  const handleDeleteTransfer = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/finance/transfers/${deleteTarget.id}`, {
        method: "DELETE",
      })
      const json = await res.json()
      if (!json.success) {
        toast.error(json.error || "Failed to delete transfer")
        return
      }
      toast.success("Transfer deleted and both account balances restored")
      setDeleteTarget(null)
      fetchTransfers()
    } catch {
      toast.error("Failed to delete transfer")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/crm/accounts/dashboard" className="hover:underline flex items-center gap-1">
              <ChevronLeft className="w-3.5 h-3.5" />
              Accounts
            </Link>
            <span>/</span>
            <span>Inter-Account Transfers</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <ArrowLeftRight className="w-6 h-6 text-primary" />
            Inter-Account Transfers
          </h1>
          <p className="text-sm text-muted-foreground">
            Transfer balances between Cash, Bank, and other Finance Accounts without affecting company income or expense totals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchTransfers} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="w-4 h-4 mr-1.5" />
            New Transfer
          </Button>
        </div>
      </div>

      {/* Account Balances Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Active Balance</p>
              <p className="text-xl font-bold mt-1">{fmtMoney(totalCompanyBalance)}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {activeAccounts.length} active accounts
              </p>
            </div>
            <Wallet className="w-8 h-8 text-primary/70" />
          </CardContent>
        </Card>

        {activeAccounts.map((acc) => {
          const isBank = acc.name.toUpperCase().includes("BANK")
          return (
            <Card key={acc.id}>
              <CardContent className="p-4 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground truncate">{acc.name}</p>
                  <p
                    className={`text-xl font-bold mt-1 ${
                      acc.balance < 0 ? "text-destructive" : ""
                    }`}
                  >
                    {fmtMoney(acc.balance)}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {isBank ? "Bank Account" : "Cash / Wallet"}
                  </p>
                </div>
                {isBank ? (
                  <Landmark className="w-7 h-7 text-muted-foreground/60 shrink-0" />
                ) : (
                  <Banknote className="w-7 h-7 text-muted-foreground/60 shrink-0" />
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Filters & History */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <CardTitle className="text-base">Transfer History</CardTitle>
              <CardDescription>
                {data.summary.totalTransfersCount} transfer{data.summary.totalTransfersCount === 1 ? "" : "s"} totaling{" "}
                <span className="font-semibold text-foreground">
                  {fmtMoney(data.summary.totalTransferredAmount)}
                </span>
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                <Input
                  placeholder="Search voucher, note..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9 text-sm"
                />
              </div>

              <Select value={accountFilter} onValueChange={setAccountFilter}>
                <SelectTrigger className="w-48 h-9 text-sm">
                  <SelectValue placeholder="All Accounts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Accounts</SelectItem>
                  {data.accounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id}>
                      {acc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <DateRangePicker value={dateRange} onChange={setDateRange} />

              {(search || accountFilter !== "ALL" || dateRange) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch("")
                    setAccountFilter("ALL")
                    setDateRange(undefined)
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="py-12 flex items-center justify-center text-muted-foreground gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              Loading transfers...
            </div>
          ) : data.transfers.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <ArrowLeftRight className="w-10 h-10 text-muted-foreground/40 mx-auto" />
              <p className="text-sm font-medium">No inter-account transfers found</p>
              <p className="text-xs text-muted-foreground">
                Click &ldquo;New Transfer&rdquo; to move funds from one account to another.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2.5 pr-3 font-medium">Date</th>
                    <th className="py-2.5 px-3 font-medium">Voucher</th>
                    <th className="py-2.5 px-3 font-medium">From → To</th>
                    <th className="py-2.5 px-3 font-medium">Particular / Note</th>
                    <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                    <th className="py-2.5 px-3 font-medium">Recorded By</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.transfers.map((tr) => (
                    <tr key={tr.id} className="hover:bg-muted/40">
                      <td className="py-3 pr-3 whitespace-nowrap text-xs text-muted-foreground">
                        {formatDate(tr.date)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <Badge variant="outline" className="font-mono text-xs">
                          {tr.voucherNo || "—"}
                        </Badge>
                        <div className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                          {tr.outflowTransaction.voucherNo} → {tr.inflowTransaction.voucherNo}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge variant="secondary" className="font-normal">
                            {tr.fromAccount.name}
                          </Badge>
                          <ArrowRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <Badge className="font-normal bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/20 border-0">
                            {tr.toAccount.name}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-medium truncate">{tr.particular}</div>
                        {tr.note && (
                          <div className="text-xs text-muted-foreground truncate">{tr.note}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold whitespace-nowrap">
                        {fmtMoney(tr.amount)}
                      </td>
                      <td className="py-3 px-3 text-xs text-muted-foreground whitespace-nowrap">
                        {tr.recordedBy.fullName}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleteTarget(tr)}
                          title="Delete & reverse transfer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* New Transfer Dialog */}
      <InterAccountTransferDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        accounts={activeAccounts}
        onSuccess={fetchTransfers}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Inter-Account Transfer?</DialogTitle>
            <DialogDescription>
              This will remove transfer{" "}
              <span className="font-mono font-semibold">{deleteTarget?.voucherNo}</span> of{" "}
              <span className="font-semibold">{deleteTarget ? fmtMoney(deleteTarget.amount) : ""}</span>{" "}
              and reverse both the outflow from{" "}
              <span className="font-semibold">{deleteTarget?.fromAccount.name}</span> and the inflow into{" "}
              <span className="font-semibold">{deleteTarget?.toAccount.name}</span>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteTransfer} disabled={deleting}>
              {deleting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Delete & Reverse
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
