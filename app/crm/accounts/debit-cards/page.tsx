"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  ChevronLeft,
  CreditCard,
  History,
  Loader2,
  PlusCircle,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
} from "lucide-react"

type CardUser = {
  id: string
  fullName: string
  email: string
  phone: string
  clerkUserId: string | null
  userDepartments?: Array<{ department: { id: string; name: string } }>
}

type DebitCard = {
  id: string
  cardNumber: string
  cardName: string
  userId: string
  isActive: boolean
  balance: number
  totalLoaded: number
  totalSpent: number
  totalReturned: number
  notes: string | null
  createdAt: string
  user: CardUser
  _count?: { transactions: number }
}

type CardTx = {
  id: string
  type: "LOAD" | "EXPENSE" | "RETURN"
  amount: number
  date: string
  particular: string
  category: string | null
  categoryLabel: string | null
  lead?: { id: string; name: string } | null
  financeAccount?: { id: string; name: string } | null
  recordedBy?: { id: string; fullName: string } | null
  transaction?: { id: string; voucherNo: string | null } | null
}

type FinanceAccountOption = { id: string; name: string; isActive: boolean }
type LeadOption = { id: string; name: string }
type CategoryOption = { key: string; label: string; type: "INFLOW" | "OUTFLOW" }

export default function VirtualDebitCardsPage() {
  const [cards, setCards] = useState<DebitCard[]>([])
  const [users, setUsers] = useState<CardUser[]>([])
  const [accounts, setAccounts] = useState<FinanceAccountOption[]>([])
  const [leads, setLeads] = useState<LeadOption[]>([])
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">("active")

  // Create Card Dialog
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [creatingCard, setCreatingCard] = useState(false)
  const [newUserId, setNewUserId] = useState("")
  const [newCardName, setNewCardName] = useState("")
  const [newInitialLoad, setNewInitialLoad] = useState("")
  const [newLoadAccountId, setNewLoadAccountId] = useState("")
  const [newLoadDate, setNewLoadDate] = useState(new Date().toISOString().split("T")[0])

  // Action Dialog (LOAD / EXPENSE / RETURN)
  const [actionCard, setActionCard] = useState<DebitCard | null>(null)
  const [actionType, setActionType] = useState<"LOAD" | "EXPENSE" | "RETURN">("LOAD")
  const [actionAmount, setActionAmount] = useState("")
  const [actionDate, setActionDate] = useState(new Date().toISOString().split("T")[0])
  const [actionParticular, setActionParticular] = useState("")
  const [actionAccountId, setActionAccountId] = useState("")
  const [actionCategory, setActionCategory] = useState("")
  const [actionLeadId, setActionLeadId] = useState("none")
  const [submittingAction, setSubmittingAction] = useState(false)

  // Card Ledger Dialog
  const [ledgerCard, setLedgerCard] = useState<DebitCard | null>(null)
  const [ledgerTxs, setLedgerTxs] = useState<CardTx[]>([])
  const [loadingLedger, setLoadingLedger] = useState(false)
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [cardsRes, usersRes, accRes, leadsRes, catRes] = await Promise.all([
        fetch("/api/finance/debit-cards", { cache: "no-store" }),
        fetch("/api/user", { cache: "no-store" }),
        fetch("/api/finance/accounts", { cache: "no-store" }),
        fetch("/api/finance/leads?limit=300", { cache: "no-store" }),
        fetch("/api/finance/categories", { cache: "no-store" }),
      ])

      const cardsJson = await cardsRes.json()
      if (cardsJson?.success) setCards(cardsJson.data || [])

      const usersJson = await usersRes.json()
      if (Array.isArray(usersJson)) setUsers(usersJson)

      const accJson = await accRes.json()
      if (accJson?.success) {
        const activeAccs = (accJson.data || []).filter((a: FinanceAccountOption) => a.isActive)
        setAccounts(activeAccs)
        if (activeAccs.length > 0) {
          setNewLoadAccountId((prev) => prev || activeAccs[0].id)
          setActionAccountId((prev) => prev || activeAccs[0].id)
        }
      }

      const leadsJson = await leadsRes.json()
      if (leadsJson?.success && Array.isArray(leadsJson.data)) {
        setLeads(leadsJson.data)
      }

      const catJson = await catRes.json()
      if (catJson?.success && Array.isArray(catJson.data)) {
        const outflowCats = catJson.data.filter((c: CategoryOption) => c.type === "OUTFLOW")
        setCategories(outflowCats)
        if (outflowCats.length > 0) {
          setActionCategory((prev) => prev || outflowCats[0].key)
        }
      }
    } catch {
      toast.error("Failed to load virtual debit cards")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const openLedger = async (card: DebitCard) => {
    setLedgerCard(card)
    setLoadingLedger(true)
    try {
      const res = await fetch(`/api/finance/debit-cards/${card.id}`, { cache: "no-store" })
      const json = await res.json()
      if (json?.success) {
        setLedgerCard(json.data)
        setLedgerTxs(json.data.transactions || [])
      }
    } catch {
      toast.error("Failed to load card ledger")
    } finally {
      setLoadingLedger(false)
    }
  }

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newUserId) {
      toast.error("Please select a user")
      return
    }
    setCreatingCard(true)
    try {
      const res = await fetch("/api/finance/debit-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: newUserId,
          cardName: newCardName.trim(),
          initialLoadAmount: newInitialLoad ? Number(newInitialLoad) : 0,
          financeAccountId: newLoadAccountId,
          date: newLoadDate,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json?.error || "Failed to create card")
        return
      }
      toast.success("Virtual Debit Card created!")
      setShowCreateDialog(false)
      setNewUserId("")
      setNewCardName("")
      setNewInitialLoad("")
      void loadAll()
    } catch {
      toast.error("Failed to create card")
    } finally {
      setCreatingCard(false)
    }
  }

  const openActionModal = (card: DebitCard, type: "LOAD" | "EXPENSE" | "RETURN") => {
    setActionCard(card)
    setActionType(type)
    setActionAmount("")
    setActionDate(new Date().toISOString().split("T")[0])
    setActionParticular("")
    setActionLeadId("none")
    if (accounts.length > 0 && !actionAccountId) {
      setActionAccountId(accounts[0].id)
    }
  }

  const handleSubmitAction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!actionCard) return
    const amt = Number(actionAmount)
    if (!amt || amt <= 0) {
      toast.error("Enter a valid amount")
      return
    }
    if (actionType === "EXPENSE" && !actionParticular.trim()) {
      toast.error("Please enter particulars / expense description")
      return
    }

    setSubmittingAction(true)
    try {
      const selectedCat = categories.find((c) => c.key === actionCategory)
      const res = await fetch(`/api/finance/debit-cards/${actionCard.id}/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: actionType,
          amount: amt,
          date: actionDate,
          particular: actionParticular.trim(),
          financeAccountId: actionAccountId,
          category: actionType === "EXPENSE" ? actionCategory : null,
          categoryLabel: actionType === "EXPENSE" ? selectedCat?.label : null,
          leadId: actionType === "EXPENSE" ? actionLeadId : null,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json?.error || "Failed to record card transaction")
        return
      }

      toast.success(
        actionType === "LOAD"
          ? "Card loaded & logged as Outflow on Finance!"
          : actionType === "EXPENSE"
          ? "Expense calculated from card balance!"
          : "Balance returned to Finance account!"
      )
      setActionCard(null)
      void loadAll()
    } catch {
      toast.error("Failed to record card transaction")
    } finally {
      setSubmittingAction(false)
    }
  }

  const handleToggleActive = async (card: DebitCard) => {
    try {
      const res = await fetch(`/api/finance/debit-cards/${card.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !card.isActive }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json?.error || "Failed to update card")
        return
      }
      toast.success(card.isActive ? "Card disabled" : "Card enabled")
      void loadAll()
    } catch {
      toast.error("Failed to update card")
    }
  }

  const handleDeleteCardTx = async (txId: string) => {
    if (!confirm("Reverse and delete this card transaction?")) return
    setDeletingTxId(txId)
    try {
      const res = await fetch(`/api/finance/debit-cards/transactions/${txId}`, {
        method: "DELETE",
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json?.error || "Failed to delete transaction")
        return
      }
      toast.success("Transaction reversed")
      if (ledgerCard) {
        await openLedger(ledgerCard)
      }
      void loadAll()
    } catch {
      toast.error("Failed to delete transaction")
    } finally {
      setDeletingTxId(null)
    }
  }

  const filteredCards = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return cards.filter((c) => {
      if (statusFilter === "active" && !c.isActive) return false
      if (statusFilter === "disabled" && c.isActive) return false
      if (!q) return true
      return (
        c.cardName.toLowerCase().includes(q) ||
        c.cardNumber.toLowerCase().includes(q) ||
        c.user.fullName.toLowerCase().includes(q) ||
        c.user.email.toLowerCase().includes(q) ||
        (c.user.userDepartments || []).some((d) => d.department.name.toLowerCase().includes(q))
      )
    })
  }, [cards, searchTerm, statusFilter])

  const totals = useMemo(() => {
    return cards.reduce(
      (acc, c) => ({
        balance: acc.balance + c.balance,
        loaded: acc.loaded + c.totalLoaded,
        spent: acc.spent + c.totalSpent,
        activeCount: acc.activeCount + (c.isActive ? 1 : 0),
      }),
      { balance: 0, loaded: 0, spent: 0, activeCount: 0 }
    )
  }, [cards])

  return (
    <div className="p-4 lg:p-6 w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            <Link href="/crm/admin/finance" prefetch={false} className="hover:text-foreground inline-flex items-center gap-1">
              <ChevronLeft className="w-3.5 h-3.5" /> Finance & Accounts
            </Link>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-cyan-500" />
            Virtual Debit Cards
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Prepaid cards issued to staff. Loading a card logs an Outflow on Finance; expenses are deducted from the card balance.
          </p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)} className="gap-1.5 shrink-0">
          <PlusCircle className="w-4 h-4" />
          Issue New Card
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border border-cyan-500/25 bg-cyan-500/5">
          <CardContent className="p-4">
            <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">Available Card Balance</p>
            <p className="text-xl lg:text-2xl font-extrabold tabular-nums mt-1">
              {totals.balance.toLocaleString()} BDT
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground font-medium">Total Loaded (Outflow)</p>
            <p className="text-xl lg:text-2xl font-extrabold tabular-nums mt-1">
              {totals.loaded.toLocaleString()} BDT
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground font-medium">Total Card Expenses</p>
            <p className="text-xl lg:text-2xl font-extrabold tabular-nums mt-1 text-rose-500">
              {totals.spent.toLocaleString()} BDT
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground font-medium">Active Cards</p>
            <p className="text-xl lg:text-2xl font-extrabold tabular-nums mt-1">
              {totals.activeCount} / {cards.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by cardholder, card number, or department..."
            className="pl-9 h-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as "all" | "active" | "disabled")}
        >
          <SelectTrigger className="w-full sm:w-44 h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active Cards</SelectItem>
            <SelectItem value="all">All Cards</SelectItem>
            <SelectItem value="disabled">Disabled Cards</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading cards...
        </div>
      ) : filteredCards.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center text-muted-foreground text-sm space-y-2">
            <CreditCard className="w-10 h-10 mx-auto opacity-30" />
            <p>No Virtual Debit Cards found.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCards.map((card) => (
            <Card
              key={card.id}
              className={`border transition-all ${
                card.isActive
                  ? "border-cyan-500/30 bg-gradient-to-br from-cyan-500/5 via-card to-card"
                  : "border-border opacity-70"
              }`}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400 font-semibold">
                      {card.cardNumber}
                    </p>
                    <CardTitle className="text-base truncate">{card.cardName}</CardTitle>
                    <CardDescription className="text-xs truncate">
                      {card.user.fullName} • {card.user.email}
                    </CardDescription>
                  </div>
                  <Badge variant={card.isActive ? "default" : "outline"} className="text-[10px] shrink-0">
                    {card.isActive ? "Active" : "Disabled"}
                  </Badge>
                </div>
                {(card.user.userDepartments || []).length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {card.user.userDepartments!.map((d) => (
                      <Badge key={d.department.id} variant="secondary" className="text-[10px] px-1.5 py-0">
                        {d.department.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="rounded-lg border border-border bg-muted/40 p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Remaining Balance</p>
                    <p className="text-xl font-extrabold tabular-nums text-cyan-600 dark:text-cyan-400">
                      {card.balance.toLocaleString()} BDT
                    </p>
                  </div>
                  <div className="text-right text-[11px] text-muted-foreground space-y-0.5 tabular-nums">
                    <p>Loaded: {card.totalLoaded.toLocaleString()}</p>
                    <p>Spent: {card.totalSpent.toLocaleString()}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1 border-cyan-500/40 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/10"
                    disabled={!card.isActive}
                    onClick={() => openActionModal(card, "LOAD")}
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    Load
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    className="h-8 text-xs gap-1"
                    disabled={!card.isActive || card.balance <= 0}
                    onClick={() => openActionModal(card, "EXPENSE")}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Expense
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1"
                    disabled={card.balance <= 0}
                    onClick={() => openActionModal(card, "RETURN")}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Return
                  </Button>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-border/60">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs gap-1"
                    onClick={() => void openLedger(card)}
                  >
                    <History className="w-3.5 h-3.5" />
                    Ledger ({card._count?.transactions ?? 0})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs gap-1 text-muted-foreground"
                    onClick={() => void handleToggleActive(card)}
                  >
                    {card.isActive ? (
                      <>
                        <Ban className="w-3 h-3" /> Disable
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Enable
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Issue New Card Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Issue Virtual Debit Card</DialogTitle>
            <DialogDescription className="text-xs">
              Select any staff member from the User List. Optionally load an initial balance from Cash/Bank (counts as Outflow on Finance).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCard} className="space-y-3.5 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Cardholder (User) *</Label>
              <Select value={newUserId} onValueChange={setNewUserId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select user..." />
                </SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.fullName} ({u.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Card Name / Label (Optional)</Label>
              <Input
                placeholder="e.g. Procurement Card - Rahim"
                value={newCardName}
                onChange={(e) => setNewCardName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Initial Load (BDT)</Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={newInitialLoad}
                  onChange={(e) => setNewInitialLoad(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Load Date</Label>
                <Input
                  type="date"
                  value={newLoadDate}
                  onChange={(e) => setNewLoadDate(e.target.value)}
                />
              </div>
            </div>

            {Number(newInitialLoad) > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs">Source Finance Account *</Label>
                <Select value={newLoadAccountId} onValueChange={setNewLoadAccountId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Cash / Bank..." />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creatingCard} className="gap-1.5">
                {creatingCard ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                Create Card
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Card Action Dialog (LOAD / EXPENSE / RETURN) */}
      <Dialog open={Boolean(actionCard)} onOpenChange={(open) => !open && setActionCard(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {actionType === "LOAD"
                ? "Load Value to Card"
                : actionType === "EXPENSE"
                ? "Log Expense from Card"
                : "Return Unused Balance"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {actionCard?.cardName} ({actionCard?.user.fullName}) • Available:{" "}
              <strong>{actionCard?.balance.toLocaleString()} BDT</strong>
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitAction} className="space-y-3.5 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Amount (BDT) *</Label>
                <Input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={actionAmount}
                  onChange={(e) => setActionAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Date *</Label>
                <Input
                  type="date"
                  required
                  value={actionDate}
                  onChange={(e) => setActionDate(e.target.value)}
                />
              </div>
            </div>

            {(actionType === "LOAD" || actionType === "RETURN") && (
              <div className="space-y-1.5">
                <Label className="text-xs">
                  {actionType === "LOAD" ? "Source Account (Deduct from) *" : "Return To Account *"}
                </Label>
                <Select value={actionAccountId} onValueChange={setActionAccountId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select account..." />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {actionType === "LOAD" && (
                  <p className="text-[11px] text-cyan-600 dark:text-cyan-400">
                    This load will appear on the Finance Daily Journal and count as Outflow.
                  </p>
                )}
              </div>
            )}

            {actionType === "EXPENSE" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs">Expense Category</Label>
                  <Select value={actionCategory} onValueChange={setActionCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.key} value={cat.key}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Project Allocation (Optional)</Label>
                  <Select value={actionLeadId} onValueChange={setActionLeadId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Office / General" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Office (General / Overhead)</SelectItem>
                      {leads.map((lead) => (
                        <SelectItem key={lead.id} value={lead.id}>
                          {lead.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs">
                {actionType === "EXPENSE" ? "Particulars / Expense Details *" : "Note (Optional)"}
              </Label>
              <Input
                placeholder={
                  actionType === "EXPENSE"
                    ? "e.g. Hardware items for Site A"
                    : "Optional reference note"
                }
                required={actionType === "EXPENSE"}
                value={actionParticular}
                onChange={(e) => setActionParticular(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setActionCard(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submittingAction} className="gap-1.5">
                {submittingAction && <Loader2 className="w-4 h-4 animate-spin" />}
                Confirm
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Card Ledger Dialog */}
      <Dialog open={Boolean(ledgerCard)} onOpenChange={(open) => !open && setLedgerCard(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-cyan-500" />
              {ledgerCard?.cardName} ({ledgerCard?.cardNumber})
            </DialogTitle>
            <DialogDescription className="text-xs">
              Cardholder: {ledgerCard?.user.fullName} • Remaining Balance:{" "}
              <strong>{ledgerCard?.balance.toLocaleString()} BDT</strong>
            </DialogDescription>
          </DialogHeader>

          {loadingLedger ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading ledger...
            </div>
          ) : ledgerTxs.length === 0 ? (
            <p className="text-center py-10 text-sm text-muted-foreground">
              No transactions recorded on this card yet.
            </p>
          ) : (
            <div className="overflow-x-auto border border-border rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-muted border-b border-border text-[11px] font-bold uppercase text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-2">Date</th>
                    <th className="px-2.5 py-2">Type</th>
                    <th className="px-2.5 py-2">Particulars</th>
                    <th className="px-2.5 py-2">Project / Account</th>
                    <th className="px-2.5 py-2 text-right">Amount</th>
                    <th className="px-2.5 py-2 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {ledgerTxs.map((tx) => (
                    <tr key={tx.id} className="hover:bg-muted/30">
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        {new Date(tx.date).toLocaleDateString("en-US", {
                          year: "2-digit",
                          month: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={
                            tx.type === "LOAD"
                              ? "border-cyan-500/40 text-cyan-600 dark:text-cyan-400 bg-cyan-500/10"
                              : tx.type === "EXPENSE"
                              ? "border-rose-500/40 text-rose-600 dark:text-rose-400 bg-rose-500/10"
                              : "border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                          }
                        >
                          {tx.type}
                        </Badge>
                      </td>
                      <td className="px-2.5 py-2 max-w-[220px] truncate" title={tx.particular}>
                        {tx.particular}
                        {tx.categoryLabel && (
                          <span className="block text-[10px] text-muted-foreground">{tx.categoryLabel}</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-muted-foreground whitespace-nowrap">
                        {tx.type === "EXPENSE"
                          ? tx.lead?.name || "Office"
                          : tx.financeAccount?.name || "—"}
                      </td>
                      <td className="px-2.5 py-2 text-right font-semibold tabular-nums whitespace-nowrap">
                        {tx.type === "LOAD" ? "+" : "-"}
                        {tx.amount.toLocaleString()} BDT
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-destructive hover:bg-destructive/10"
                          disabled={deletingTxId === tx.id}
                          onClick={() => void handleDeleteCardTx(tx.id)}
                          title="Reverse & Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
