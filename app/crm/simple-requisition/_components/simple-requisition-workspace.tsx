'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Trash2,
  Edit3,
  Loader2,
  Layers,
  Package,
  User,
  MapPin,
  Phone,
  CheckCircle2,
  FileText,
  X,
  Send,
  Save,
} from 'lucide-react'
import { toast } from 'sonner'

type SimpleRequisitionCategory = 'WALL_PANELLING' | 'CABINETS'
type SimpleRequisitionStatus = 'DRAFT' | 'SUBMITTED' | 'FULFILLED' | 'CANCELLED'

interface LeadOption {
  id: string
  name: string
  phone: string
  location: string | null
  stage: string
}

interface SimpleRequisitionItemDTO {
  id?: string
  category: SimpleRequisitionCategory
  itemName: string
  specification: string
  quantity: number
  unit: string
  remarks: string
}

interface SimpleRequisitionDTO {
  id: string
  requisitionNo: string
  leadId: string
  status: SimpleRequisitionStatus
  notes: string | null
  createdAt: string
  updatedAt: string
  lead: LeadOption
  createdBy: {
    id: string
    fullName: string
    email: string
  }
  items: Array<{
    id: string
    category: SimpleRequisitionCategory
    itemName: string
    specification: string | null
    quantity: number
    unit: string
    remarks: string | null
    sortOrder: number
  }>
}

const UNIT_OPTIONS = ['Pcs', 'Sheet', 'Sqft', 'Rft', 'Set', 'Box', 'Ltr', 'Kg']

const WALL_PANELLING_SUGGESTIONS = [
  '18mm Plywood',
  '12mm Plywood',
  'WPC Louver Panel',
  'PVC Fluted Panel',
  'Charcoal Sheet',
  'HPL Laminate',
  'MDF Board',
  'Wooden Batten / Frame',
  'Contact Adhesive',
  'Silicone Sealant',
]

const CABINET_SUGGESTIONS = [
  '18mm Prelam Board',
  '18mm Marine Plywood',
  '18mm MDF / HDF',
  'HPL Laminate Sheet',
  'PVC Edge Banding',
  'Soft-Close Hinges',
  'Telescopic Channel',
  'Cabinet Handle / Profile',
  'Acrylic Sheet',
  'Glass Shutter Profile',
]

const STATUS_STYLES: Record<
  SimpleRequisitionStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: 'Draft',
    className: 'bg-amber-500/10 text-amber-700 border-amber-500/30',
  },
  SUBMITTED: {
    label: 'Submitted',
    className: 'bg-blue-500/10 text-blue-700 border-blue-500/30',
  },
  FULFILLED: {
    label: 'Fulfilled',
    className: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30',
  },
  CANCELLED: {
    label: 'Cancelled',
    className: 'bg-rose-500/10 text-rose-700 border-rose-500/30',
  },
}

function emptyItem(category: SimpleRequisitionCategory = 'WALL_PANELLING'): SimpleRequisitionItemDTO {
  return {
    category,
    itemName: '',
    specification: '',
    quantity: 1,
    unit: 'Pcs',
    remarks: '',
  }
}

export function SimpleRequisitionWorkspace() {
  const [requisitions, setRequisitions] = useState<SimpleRequisitionDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')

  // Form modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Lead search state
  const [leadQuery, setLeadQuery] = useState('')
  const [leadOptions, setLeadOptions] = useState<LeadOption[]>([])
  const [loadingLeads, setLoadingLeads] = useState(false)
  const [selectedLead, setSelectedLead] = useState<LeadOption | null>(null)

  // Form fields
  const [notes, setNotes] = useState('')
  const [formStatus, setFormStatus] = useState<SimpleRequisitionStatus>('DRAFT')
  const [items, setItems] = useState<SimpleRequisitionItemDTO[]>([
    emptyItem('WALL_PANELLING'),
  ])

  const fetchRequisitions = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      if (statusFilter !== 'ALL') params.set('status', statusFilter)
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter)

      const res = await fetch(`/api/simple-requisitions?${params.toString()}`, {
        cache: 'no-store',
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to load simple requisitions')
      }
      setRequisitions(json.data ?? [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load simple requisitions')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, categoryFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchRequisitions()
    }, 200)
    return () => clearTimeout(timer)
  }, [fetchRequisitions])

  const fetchLeads = useCallback(async (q: string) => {
    setLoadingLeads(true)
    try {
      const res = await fetch(
        `/api/simple-requisitions/leads?q=${encodeURIComponent(q)}`,
        { cache: 'no-store' },
      )
      const json = await res.json()
      if (res.ok && json.success) {
        setLeadOptions(json.data ?? [])
      }
    } catch {
      // ignore transient lead search error
    } finally {
      setLoadingLeads(false)
    }
  }, [])

  useEffect(() => {
    if (!modalOpen) return
    const timer = setTimeout(() => {
      void fetchLeads(leadQuery)
    }, 200)
    return () => clearTimeout(timer)
  }, [modalOpen, leadQuery, fetchLeads])

  const stats = useMemo(() => {
    return {
      total: requisitions.length,
      draft: requisitions.filter((r) => r.status === 'DRAFT').length,
      submitted: requisitions.filter((r) => r.status === 'SUBMITTED').length,
      fulfilled: requisitions.filter((r) => r.status === 'FULFILLED').length,
    }
  }, [requisitions])

  function openCreateModal() {
    setEditingId(null)
    setSelectedLead(null)
    setLeadQuery('')
    setNotes('')
    setFormStatus('DRAFT')
    setItems([emptyItem('WALL_PANELLING')])
    setModalOpen(true)
  }

  function openEditModal(req: SimpleRequisitionDTO) {
    setEditingId(req.id)
    setSelectedLead(req.lead)
    setLeadQuery('')
    setNotes(req.notes ?? '')
    setFormStatus(req.status)
    setItems(
      req.items.length > 0
        ? req.items.map((item) => ({
            id: item.id,
            category: item.category,
            itemName: item.itemName,
            specification: item.specification ?? '',
            quantity: item.quantity,
            unit: item.unit,
            remarks: item.remarks ?? '',
          }))
        : [emptyItem('WALL_PANELLING')],
    )
    setModalOpen(true)
  }

  function addItemRow(category: SimpleRequisitionCategory) {
    setItems((prev) => [...prev, emptyItem(category)])
  }

  function updateItemRow(
    index: number,
    patch: Partial<SimpleRequisitionItemDTO>,
  ) {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    )
  }

  function removeItemRow(index: number) {
    setItems((prev) => {
      if (prev.length <= 1) {
        toast.error('At least one item row is required.')
        return prev
      }
      return prev.filter((_, idx) => idx !== index)
    })
  }

  async function handleSave(targetStatus?: SimpleRequisitionStatus) {
    if (!selectedLead) {
      toast.error('Please select a lead first.')
      return
    }

    for (let i = 0; i < items.length; i++) {
      if (!items[i].itemName.trim()) {
        toast.error(`Row #${i + 1}: Please enter an item name.`)
        return
      }
      if (!Number.isFinite(Number(items[i].quantity)) || Number(items[i].quantity) <= 0) {
        toast.error(`Row #${i + 1}: Quantity must be greater than 0.`)
        return
      }
    }

    const finalStatus = targetStatus ?? formStatus
    setSaving(true)
    try {
      const payload = {
        leadId: selectedLead.id,
        status: finalStatus,
        notes: notes.trim() || null,
        items: items.map((item) => ({
          category: item.category,
          itemName: item.itemName.trim(),
          specification: item.specification.trim() || null,
          quantity: Number(item.quantity),
          unit: item.unit.trim() || 'Pcs',
          remarks: item.remarks.trim() || null,
        })),
      }

      const url = editingId
        ? `/api/simple-requisitions/${editingId}`
        : '/api/simple-requisitions'
      const method = editingId ? 'PATCH' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to save simple requisition')
      }

      toast.success(
        editingId
          ? 'Simple requisition updated.'
          : 'Simple requisition created.',
      )
      setModalOpen(false)
      await fetchRequisitions()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save simple requisition')
    } finally {
      setSaving(false)
    }
  }

  async function handleQuickStatusChange(
    id: string,
    status: SimpleRequisitionStatus,
  ) {
    try {
      const res = await fetch(`/api/simple-requisitions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to update status')
      }
      toast.success(`Status updated to ${STATUS_STYLES[status].label}`)
      await fetchRequisitions()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status')
    }
  }

  async function handleDelete(req: SimpleRequisitionDTO) {
    if (!window.confirm(`Delete ${req.requisitionNo} for ${req.lead.name}?`)) {
      return
    }
    try {
      const res = await fetch(`/api/simple-requisitions/${req.id}`, {
        method: 'DELETE',
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to delete simple requisition')
      }
      toast.success('Simple requisition deleted.')
      await fetchRequisitions()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete simple requisition')
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Simple Requisition
          </h1>
          <p className="text-sm text-muted-foreground">
            Quick, flat requisitions for Wall Panelling and Cabinets linked directly to a Lead (no room or floor grouping).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Simple Requisition
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Requisitions
          </div>
          <div className="mt-1 text-2xl font-bold text-foreground">{stats.total}</div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Draft
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{stats.draft}</div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Submitted
          </div>
          <div className="mt-1 text-2xl font-bold text-blue-600">{stats.submitted}</div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Fulfilled
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">{stats.fulfilled}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between rounded-xl border bg-card p-3 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by requisition #, lead name, phone, location, or item..."
            className="w-full rounded-lg border bg-background pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="ALL">All Categories</option>
            <option value="WALL_PANELLING">Wall Panelling</option>
            <option value="CABINETS">Cabinets</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="FULFILLED">Fulfilled</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Simple Requisition List */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Loading simple requisitions...</span>
          </div>
        ) : requisitions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center space-y-3">
            <FileText className="w-10 h-10 text-muted-foreground/50" />
            <div className="text-base font-medium text-foreground">
              No simple requisitions found
            </div>
            <p className="text-sm text-muted-foreground max-w-md">
              Create your first Simple Requisition for Wall Panelling or Cabinets against a Lead.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Simple Requisition
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Requisition #</th>
                  <th className="px-4 py-3">Lead</th>
                  <th className="px-4 py-3">Categories</th>
                  <th className="px-4 py-3">Items Summary</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {requisitions.map((req) => {
                  const hasWallPanelling = req.items.some(
                    (i) => i.category === 'WALL_PANELLING',
                  )
                  const hasCabinets = req.items.some(
                    (i) => i.category === 'CABINETS',
                  )
                  const statusMeta = STATUS_STYLES[req.status]

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-muted/30 transition-colors align-top"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-foreground whitespace-nowrap">
                        {req.requisitionNo}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">
                          {req.lead.name}
                        </div>
                        <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                          <span>{req.lead.phone}</span>
                          {req.lead.location && <span>• {req.lead.location}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {hasWallPanelling && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 text-violet-700 border border-violet-500/20 px-2 py-0.5 text-xs font-medium">
                              <Layers className="w-3 h-3" />
                              Wall Panelling
                            </span>
                          )}
                          {hasCabinets && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 text-sky-700 border border-sky-500/20 px-2 py-0.5 text-xs font-medium">
                              <Package className="w-3 h-3" />
                              Cabinets
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="font-medium text-foreground">
                          {req.items.length} item{req.items.length === 1 ? '' : 's'}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          {req.items
                            .slice(0, 3)
                            .map((i) => `${i.itemName} (${i.quantity} ${i.unit})`)
                            .join(', ')}
                          {req.items.length > 3 ? ` +${req.items.length - 3} more` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <select
                          value={req.status}
                          onChange={(e) =>
                            void handleQuickStatusChange(
                              req.id,
                              e.target.value as SimpleRequisitionStatus,
                            )
                          }
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer focus:outline-none ${statusMeta.className}`}
                        >
                          <option value="DRAFT">Draft</option>
                          <option value="SUBMITTED">Submitted</option>
                          <option value="FULFILLED">Fulfilled</option>
                          <option value="CANCELLED">Cancelled</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                        <div>{new Date(req.createdAt).toLocaleDateString()}</div>
                        <div>by {req.createdBy.fullName}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(req)}
                            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
                            title="Edit Requisition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(req)}
                            className="inline-flex items-center justify-center rounded-md border border-rose-200 text-rose-600 p-1.5 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Requisition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-background border rounded-2xl shadow-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {editingId ? 'Edit Simple Requisition' : 'New Simple Requisition'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Select a lead and add Wall Panelling or Cabinet items directly—no rooms or floors needed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Step 1: Lead Selection */}
              <div className="rounded-xl border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <User className="w-4 h-4 text-primary" />
                    Lead <span className="text-rose-500">*</span>
                  </label>
                  {selectedLead && (
                    <button
                      type="button"
                      onClick={() => setSelectedLead(null)}
                      className="text-xs text-primary hover:underline cursor-pointer"
                    >
                      Change Lead
                    </button>
                  )}
                </div>

                {selectedLead ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
                    <div>
                      <div className="font-semibold text-foreground flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-primary" />
                        {selectedLead.name}
                      </div>
                      <div className="text-xs text-muted-foreground flex flex-wrap gap-3 mt-1">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {selectedLead.phone}
                        </span>
                        {selectedLead.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {selectedLead.location}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="rounded-full bg-background border px-2.5 py-0.5 text-xs font-medium">
                      {selectedLead.stage}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={leadQuery}
                        onChange={(e) => setLeadQuery(e.target.value)}
                        placeholder="Search lead by name, phone, or location..."
                        className="w-full rounded-lg border bg-background pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto rounded-lg border divide-y bg-background">
                      {loadingLeads ? (
                        <div className="p-3 text-xs text-muted-foreground flex items-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Searching leads...
                        </div>
                      ) : leadOptions.length === 0 ? (
                        <div className="p-3 text-xs text-muted-foreground">
                          No matching leads found.
                        </div>
                      ) : (
                        leadOptions.map((lead) => (
                          <button
                            key={lead.id}
                            type="button"
                            onClick={() => setSelectedLead(lead)}
                            className="w-full text-left px-3 py-2 hover:bg-muted/60 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <div className="text-sm font-medium text-foreground">
                                {lead.name}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {lead.phone}
                                {lead.location ? ` • ${lead.location}` : ''}
                              </div>
                            </div>
                            <span className="text-[11px] rounded border px-2 py-0.5 text-muted-foreground">
                              {lead.stage}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2: Flat Items Entry */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Requisition Items ({items.length})
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Add Wall Panelling or Cabinets items directly in a flat list.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => addItemRow('WALL_PANELLING')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/10 text-violet-700 px-3 py-1.5 text-xs font-medium hover:bg-violet-500/20 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Wall Panelling
                    </button>
                    <button
                      type="button"
                      onClick={() => addItemRow('CABINETS')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-700 px-3 py-1.5 text-xs font-medium hover:bg-sky-500/20 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Cabinet
                    </button>
                  </div>
                </div>

                {/* Datalists for fast entry */}
                <datalist id="wall-panelling-suggestions">
                  {WALL_PANELLING_SUGGESTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                <datalist id="cabinet-suggestions">
                  {CABINET_SUGGESTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>

                <div className="space-y-2.5">
                  {items.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border bg-card p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
                    >
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Category
                        </label>
                        <select
                          value={item.category}
                          onChange={(e) =>
                            updateItemRow(idx, {
                              category: e.target.value as SimpleRequisitionCategory,
                            })
                          }
                          className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
                        >
                          <option value="WALL_PANELLING">Wall Panelling</option>
                          <option value="CABINETS">Cabinets</option>
                        </select>
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Item / Material <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          list={
                            item.category === 'WALL_PANELLING'
                              ? 'wall-panelling-suggestions'
                              : 'cabinet-suggestions'
                          }
                          value={item.itemName}
                          onChange={(e) =>
                            updateItemRow(idx, { itemName: e.target.value })
                          }
                          placeholder={
                            item.category === 'WALL_PANELLING'
                              ? 'e.g., 18mm Plywood, WPC Louver'
                              : 'e.g., 18mm Prelam Board, Hinges'
                          }
                          className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Spec / Size / Finish
                        </label>
                        <input
                          type="text"
                          value={item.specification}
                          onChange={(e) =>
                            updateItemRow(idx, { specification: e.target.value })
                          }
                          placeholder="e.g., 8x4 ft, Matte"
                          className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>

                      <div className="md:col-span-1">
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Qty <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItemRow(idx, {
                              quantity: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>

                      <div className="md:col-span-1">
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Unit
                        </label>
                        <select
                          value={item.unit}
                          onChange={(e) =>
                            updateItemRow(idx, { unit: e.target.value })
                          }
                          className="w-full rounded-lg border bg-background px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                        >
                          {UNIT_OPTIONS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                          Remarks
                        </label>
                        <input
                          type="text"
                          value={item.remarks}
                          onChange={(e) =>
                            updateItemRow(idx, { remarks: e.target.value })
                          }
                          placeholder="Optional note"
                          className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>

                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          className="rounded-lg border border-rose-200 text-rose-600 p-2 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove row"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 3: Notes & Status */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    General Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any overall notes or delivery instructions..."
                    className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                {editingId && (
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">
                      Status
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) =>
                        setFormStatus(e.target.value as SimpleRequisitionStatus)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value="DRAFT">Draft</option>
                      <option value="SUBMITTED">Submitted</option>
                      <option value="FULFILLED">Fulfilled</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t bg-muted/20">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-muted cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              {editingId ? (
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Save Changes
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleSave('DRAFT')}
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg border bg-background px-4 py-2 text-sm font-medium hover:bg-muted cursor-pointer disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSave('SUBMITTED')}
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    Submit Requisition
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
