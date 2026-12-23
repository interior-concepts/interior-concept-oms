"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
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
  CheckCircle2,
  Clock,
  Link2,
  Loader2,
  Mail,
  Pencil,
  Phone,
  PlusCircle,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react"

type CrmUser = {
  id: string
  fullName: string
  email: string
  phone: string
  isActive: boolean
  clerkUserId: string | null
  created_at: string
  userDepartments?: Array<{
    department: { id: string; name: string }
  }>
  userRoles?: Array<{
    role: { id: string; name: string }
  }>
}

type DepartmentOption = {
  id: string
  name: string
}

const isPlaceholderEmail = (email?: string | null) =>
  Boolean(email && email.endsWith("@offline.local"))

export function FinanceUsersTab() {
  const [users, setUsers] = useState<CrmUser[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "connected" | "unlinked">("all")

  // Create / Edit User Dialog
  const [showUserDialog, setShowUserDialog] = useState(false)
  const [editingUser, setEditingUser] = useState<CrmUser | null>(null)
  const [savingUser, setSavingUser] = useState(false)
  const [formFullName, setFormFullName] = useState("")
  const [formEmail, setFormEmail] = useState("")
  const [formPhone, setFormPhone] = useState("")
  const [formIsActive, setFormIsActive] = useState(true)
  const [formDepartments, setFormDepartments] = useState<string[]>([])

  // Connect Existing Account Dialog
  const [connectSourceUser, setConnectSourceUser] = useState<CrmUser | null>(null)
  const [targetUserId, setTargetUserId] = useState("")
  const [targetSearch, setTargetSearch] = useState("")
  const [connecting, setConnecting] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [usersRes, deptRes] = await Promise.all([
        fetch("/api/user", { cache: "no-store" }),
        fetch("/api/department", { cache: "no-store" }),
      ])

      const usersJson = await usersRes.json()
      if (Array.isArray(usersJson)) {
        setUsers(usersJson)
      } else if (usersJson?.error) {
        toast.error(usersJson.error)
      }

      const deptJson = await deptRes.json()
      if (Array.isArray(deptJson)) {
        setDepartments(deptJson)
      } else if (Array.isArray(deptJson?.data)) {
        setDepartments(deptJson.data)
      }
    } catch {
      toast.error("Failed to load user list")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const connectedUsers = useMemo(
    () => users.filter((u) => Boolean(u.clerkUserId)),
    [users]
  )

  const unlinkedUsers = useMemo(
    () => users.filter((u) => !u.clerkUserId),
    [users]
  )

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return users.filter((u) => {
      if (statusFilter === "connected" && !u.clerkUserId) return false
      if (statusFilter === "unlinked" && u.clerkUserId) return false
      if (!q) return true
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        (u.userDepartments || []).some((d) => d.department.name.toLowerCase().includes(q))
      )
    })
  }, [users, searchTerm, statusFilter])

  const filteredTargetUsers = useMemo(() => {
    const q = targetSearch.trim().toLowerCase()
    return connectedUsers.filter((u) => {
      if (!q) return true
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
      )
    })
  }, [connectedUsers, targetSearch])

  const openCreateDialog = () => {
    setEditingUser(null)
    setFormFullName("")
    setFormEmail("")
    setFormPhone("")
    setFormIsActive(true)
    setFormDepartments([])
    setShowUserDialog(true)
  }

  const openEditDialog = (user: CrmUser) => {
    setEditingUser(user)
    setFormFullName(user.fullName)
    setFormEmail(isPlaceholderEmail(user.email) ? "" : user.email)
    setFormPhone(user.phone || "")
    setFormIsActive(user.isActive)
    setFormDepartments((user.userDepartments || []).map((d) => d.department.name))
    setShowUserDialog(true)
  }

  const toggleDepartment = (deptName: string) => {
    setFormDepartments((prev) =>
      prev.includes(deptName) ? prev.filter((d) => d !== deptName) : [...prev, deptName]
    )
  }

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formFullName.trim()) {
      toast.error("Full name is required")
      return
    }

    setSavingUser(true)
    try {
      const payload = {
        fullName: formFullName.trim(),
        email: formEmail.trim().toLowerCase(),
        phone: formPhone.trim(),
        isActive: formIsActive,
        departmentNames: formDepartments,
      }

      const url = editingUser ? `/api/user/${editingUser.id}` : "/api/user"
      const method = editingUser ? "PATCH" : "POST"
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json?.error || "Failed to save user")
        return
      }

      toast.success(
        editingUser
          ? "User updated!"
          : "User created! Future sign-ups with this email will connect automatically."
      )
      setShowUserDialog(false)
      void loadData()
    } catch {
      toast.error("Failed to save user")
    } finally {
      setSavingUser(false)
    }
  }

  const handleConnectAccount = async () => {
    if (!connectSourceUser || !targetUserId) {
      toast.error("Please select an existing connected account")
      return
    }

    setConnecting(true)
    try {
      const res = await fetch(`/api/user/${connectSourceUser.id}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json?.error || "Failed to connect accounts")
        return
      }

      toast.success(json.message || "Accounts connected!")
      setConnectSourceUser(null)
      setTargetUserId("")
      setTargetSearch("")
      void loadData()
    } catch {
      toast.error("Failed to connect accounts")
    } finally {
      setConnecting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Users</p>
              <p className="text-2xl font-bold tabular-nums">{users.length}</p>
            </div>
            <Users className="w-5 h-5 text-primary opacity-80" />
          </CardContent>
        </Card>
        <Card className="border border-emerald-500/20 bg-emerald-500/5">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Connected (Login Linked)</p>
              <p className="text-2xl font-bold tabular-nums">{connectedUsers.length}</p>
            </div>
            <UserCheck className="w-5 h-5 text-emerald-500" />
          </CardContent>
        </Card>
        <Card className="border border-amber-500/20 bg-amber-500/5">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">Not Connected (Pending Sign-Up)</p>
              <p className="text-2xl font-bold tabular-nums">{unlinkedUsers.length}</p>
            </div>
            <Clock className="w-5 h-5 text-amber-500" />
          </CardContent>
        </Card>
      </div>

      {/* Main User List Card */}
      <Card className="border border-border">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
          <div>
            <CardTitle className="text-lg">User List & Account Linking</CardTitle>
            <CardDescription className="text-xs">
              Create staff records for finance tracking. Users who sign up later with the same email connect automatically, or you can link them to an existing login manually.
            </CardDescription>
          </div>
          <Button onClick={openCreateDialog} size="sm" className="gap-1.5 shrink-0">
            <UserPlus className="w-4 h-4" />
            Add User
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, phone, or department..."
                className="pl-9 h-9 text-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as "all" | "connected" | "unlinked")}
            >
              <SelectTrigger className="w-full sm:w-48 h-9 text-sm">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Users ({users.length})</SelectItem>
                <SelectItem value="connected">Connected ({connectedUsers.length})</SelectItem>
                <SelectItem value="unlinked">Not Connected ({unlinkedUsers.length})</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              No users found matching your filter.
            </div>
          ) : (
            <div className="overflow-x-auto border border-border rounded-lg">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="bg-muted border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Name</th>
                    <th className="px-3 py-2.5">Email</th>
                    <th className="px-3 py-2.5">Phone</th>
                    <th className="px-3 py-2.5">Departments</th>
                    <th className="px-3 py-2.5">Account Link</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredUsers.map((u) => {
                    const isConnected = Boolean(u.clerkUserId)
                    return (
                      <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-3 py-2.5 font-medium">
                          <div className="flex items-center gap-2">
                            <span>{u.fullName}</span>
                            {!u.isActive && (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                Inactive
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3 h-3 shrink-0" />
                            {isPlaceholderEmail(u.email) ? "—" : u.email}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 shrink-0" />
                            {u.phone || "—"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {(u.userDepartments || []).length > 0 ? (
                              u.userDepartments!.map((d) => (
                                <Badge key={d.department.id} variant="secondary" className="text-[10px] px-1.5 py-0">
                                  {d.department.name}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-muted-foreground text-xs">Unassigned</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {isConnected ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 text-[11px]">
                              <CheckCircle2 className="w-3 h-3" />
                              Connected
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10 gap-1 text-[11px]">
                              <Clock className="w-3 h-3" />
                              Not Connected
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {!isConnected && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs gap-1 border-primary/40 text-primary hover:bg-primary/10"
                                onClick={() => {
                                  setConnectSourceUser(u)
                                  setTargetUserId("")
                                  setTargetSearch("")
                                }}
                              >
                                <Link2 className="w-3 h-3" />
                                Connect Existing
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1"
                              onClick={() => openEditDialog(u)}
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit User Dialog */}
      <Dialog open={showUserDialog} onOpenChange={setShowUserDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? "Edit User" : "Add New User"}</DialogTitle>
            <DialogDescription className="text-xs">
              {editingUser
                ? "Update user details. If this user has not signed up yet, changing their email lets them auto-connect when they sign up with the new email."
                : "Create a user record for finance tracking. When they sign up later with this email, their login will automatically connect to this record."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveUser} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Full Name *</Label>
              <Input
                placeholder="e.g. Md. Rahim Uddin"
                value={formFullName}
                onChange={(e) => setFormFullName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Email (Optional)</Label>
                <Input
                  type="email"
                  placeholder="rahim@company.com"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Phone (Optional)</Label>
                <Input
                  placeholder="01XXXXXXXXX"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                />
              </div>
            </div>

            {departments.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs">Departments (Optional)</Label>
                <div className="flex flex-wrap gap-1.5 p-2.5 rounded-lg border border-border bg-muted/20">
                  {departments.map((dept) => {
                    const selected = formDepartments.includes(dept.name)
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => toggleDepartment(dept.name)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                          selected
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-muted-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {dept.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <div>
                <Label className="text-xs font-semibold">Active User</Label>
                <p className="text-[11px] text-muted-foreground">Inactive users are hidden from active assignment lists.</p>
              </div>
              <Switch checked={formIsActive} onCheckedChange={setFormIsActive} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowUserDialog(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingUser} className="gap-1.5">
                {savingUser ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
                {editingUser ? "Save Changes" : "Create User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Connect Existing Account Dialog */}
      <Dialog
        open={Boolean(connectSourceUser)}
        onOpenChange={(open) => {
          if (!open) {
            setConnectSourceUser(null)
            setTargetUserId("")
            setTargetSearch("")
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-primary" />
              Connect to Existing Account
            </DialogTitle>
            <DialogDescription className="text-xs">
              Merge <strong>{connectSourceUser?.fullName}</strong> ({connectSourceUser?.email}) into an existing login-connected account. All finance records (transactions, advances, conveyance, stock, wallets) will be transferred to that account.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search connected accounts..."
                className="pl-8 h-8 text-xs"
                value={targetSearch}
                onChange={(e) => setTargetSearch(e.target.value)}
              />
            </div>

            <div className="max-h-56 overflow-y-auto border border-border rounded-lg divide-y divide-border">
              {filteredTargetUsers.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No connected accounts found.
                </p>
              ) : (
                filteredTargetUsers.map((target) => {
                  const selected = targetUserId === target.id
                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => setTargetUserId(target.id)}
                      className={`w-full text-left px-3 py-2 text-xs transition-colors flex items-center justify-between gap-2 ${
                        selected ? "bg-primary/10" : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{target.fullName}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {target.email} {target.phone ? `• ${target.phone}` : ""}
                        </p>
                      </div>
                      {selected && (
                        <Badge className="text-[10px] shrink-0">Selected</Badge>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConnectSourceUser(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!targetUserId || connecting}
              onClick={() => void handleConnectAccount()}
              className="gap-1.5"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              {connecting ? "Connecting..." : "Connect & Merge"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
