"use client"

import React, { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { ArrowLeftRight, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
import { ParticularsAutoCorrectInput } from "@/components/finance/particulars-autocorrect-input"

export type TransferAccountOption = {
  id: string
  name: string
  isActive?: boolean
  balance: number
}

function fmtMoney(n: number) {
  return `৳${n.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`
}

function todayDateInput() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

interface InterAccountTransferDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  accounts: TransferAccountOption[]
  onSuccess?: () => void
}

export function InterAccountTransferDialog({
  open,
  onOpenChange,
  accounts,
  onSuccess,
}: InterAccountTransferDialogProps) {
  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive !== false),
    [accounts],
  )

  const [submitting, setSubmitting] = useState(false)
  const [fromAccountId, setFromAccountId] = useState("")
  const [toAccountId, setToAccountId] = useState("")
  const [amount, setAmount] = useState("")
  const [date, setDate] = useState(todayDateInput())
  const [particular, setParticular] = useState("")
  const [voucherNo, setVoucherNo] = useState("")
  const [note, setNote] = useState("")

  useEffect(() => {
    if (!open) return
    setFromAccountId(activeAccounts[0]?.id ?? "")
    setToAccountId(activeAccounts[1]?.id ?? "")
    setAmount("")
    setDate(todayDateInput())
    setParticular("")
    setVoucherNo("")
    setNote("")
  }, [open, activeAccounts])

  const fromAccount = useMemo(
    () => activeAccounts.find((a) => a.id === fromAccountId) ?? null,
    [activeAccounts, fromAccountId],
  )
  const toAccount = useMemo(
    () => activeAccounts.find((a) => a.id === toAccountId) ?? null,
    [activeAccounts, toAccountId],
  )

  const parsedAmount = Number(amount)
  const isAmountValid = Number.isFinite(parsedAmount) && parsedAmount > 0
  const hasInsufficientBalance =
    Boolean(fromAccount) && isAmountValid && parsedAmount > (fromAccount?.balance ?? 0)

  const handleSwapAccounts = () => {
    const prevFrom = fromAccountId
    setFromAccountId(toAccountId)
    setToAccountId(prevFrom)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fromAccountId || !toAccountId) {
      toast.error("Please select both source and destination accounts")
      return
    }
    if (fromAccountId === toAccountId) {
      toast.error("Source and destination accounts must be different")
      return
    }
    if (!isAmountValid) {
      toast.error("Please enter a valid positive amount")
      return
    }
    if (hasInsufficientBalance) {
      toast.error("Insufficient balance in the source account")
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch("/api/finance/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromAccountId,
          toAccountId,
          amount: parsedAmount,
          date,
          particular: particular.trim() || undefined,
          voucherNo: voucherNo.trim() || undefined,
          note: note.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!json.success) {
        toast.error(json.error || "Failed to record transfer")
        return
      }
      toast.success("Inter-account transfer recorded")
      onOpenChange(false)
      onSuccess?.()
    } catch {
      toast.error("Failed to record transfer")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-primary" />
            Inter-Account Transfer
          </DialogTitle>
          <DialogDescription>
            Move funds from one finance account to another. Both accounts will be updated atomically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-end">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">From Account *</label>
              <Select value={fromAccountId} onValueChange={setFromAccountId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  {activeAccounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id} disabled={acc.id === toAccountId}>
                      {acc.name} ({fmtMoney(acc.balance)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleSwapAccounts}
              title="Swap accounts"
              className="mb-0.5"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </Button>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">To Account *</label>
              <Select value={toAccountId} onValueChange={setToAccountId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select destination" />
                </SelectTrigger>
                <SelectContent>
                  {activeAccounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id} disabled={acc.id === fromAccountId}>
                      {acc.name} ({fmtMoney(acc.balance)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Amount (৳) *</label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              {fromAccount && (
                <p
                  className={`text-[11px] ${
                    hasInsufficientBalance ? "text-destructive font-medium" : "text-muted-foreground"
                  }`}
                >
                  Available: {fmtMoney(fromAccount.balance)}
                  {hasInsufficientBalance ? " (Insufficient balance)" : ""}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Transfer Date *</label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Particular / Description</label>
            <ParticularsAutoCorrectInput
              placeholder={
                fromAccount && toAccount
                  ? `Transfer from ${fromAccount.name} to ${toAccount.name}`
                  : "e.g., Cash deposit to Bank"
              }
              value={particular}
              onChange={setParticular}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Voucher / Ref No. (Optional)</label>
              <Input
                placeholder="Auto-generated if empty"
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Note (Optional)</label>
              <Input
                placeholder="Bank slip / cheque ref..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          {fromAccount && toAccount && isAmountValid && (
            <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1.5">
              <div className="font-medium text-muted-foreground">Balance Preview</div>
              <div className="flex items-center justify-between">
                <span>{fromAccount.name}</span>
                <span>
                  {fmtMoney(fromAccount.balance)} →{" "}
                  <span className={hasInsufficientBalance ? "text-destructive font-semibold" : "font-semibold"}>
                    {fmtMoney(fromAccount.balance - parsedAmount)}
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{toAccount.name}</span>
                <span>
                  {fmtMoney(toAccount.balance)} →{" "}
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    {fmtMoney(toAccount.balance + parsedAmount)}
                  </span>
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                submitting ||
                !fromAccountId ||
                !toAccountId ||
                fromAccountId === toAccountId ||
                !isAmountValid ||
                hasInsufficientBalance
              }
            >
              {submitting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Confirm Transfer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
