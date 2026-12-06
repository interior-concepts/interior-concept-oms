'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'motion/react'
import { CrmPageHeader } from '@/components/crm/shared/page-header'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from '@/components/ui/sonner'
import {
  ArrowRight,
  CalendarRange,
  Download,
  LayoutGrid,
  Loader2,
  MapPin,
  Search,
  TableIcon,
} from 'lucide-react'

type ProjectData = {
  id: string
  name: string
  location: string | null
  agreementType: string
  agreementValue: number
  accountStatus: string | null
  paid: number
  due: number
  totalOutflow: number
  profitMargin: number
  srCrmName: string
}

type Stats = {
  totalReceived: number
  totalReceivable: number
  totalPayable: number
  totalAgreementValue: number
}

const STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  FULL_PAID: {
    label: 'Full Paid',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
  PARTIAL_PAID: {
    label: 'Partial Paid',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
  },
  PROCESSING: {
    label: 'Processing',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
  },
  PENDING: {
    label: 'Pending',
    badgeClass: 'bg-muted text-muted-foreground border-border',
  },
}

function getStatusMeta(status: string | null) {
  return STATUS_META[status || 'PENDING'] ?? STATUS_META.PENDING
}

export default function AccountsProjectsPage() {
  const router = useRouter()
  const [projects, setProjects] = useState<ProjectData[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'table' | 'card'>('card')
  const [selectedMonth, setSelectedMonth] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')

  const fetchProjects = async () => {
    setLoading(true)
    try {
      const url = selectedMonth ? `/api/accounts/projects?month=${selectedMonth}` : '/api/accounts/projects'
      const response = await fetch(url, { cache: 'no-store' })
      const data = await response.json()
      if (data.success) {
        setProjects(data.data)
        setStats(data.stats ?? null)
      } else {
        toast.error(data.error || 'Failed to fetch projects')
      }
    } catch {
      toast.error('Failed to load projects data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchProjects()
  }, [selectedMonth])

  const handleStatusChange = async (projectId: string, newStatus: string) => {
    setUpdatingId(projectId)
    try {
      const response = await fetch(`/api/accounts/projects/${projectId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      const data = await response.json()
      if (data.success) {
        toast.success('Account status updated')
        setProjects((prev) =>
          prev.map((p) => (p.id === projectId ? { ...p, accountStatus: newStatus } : p))
        )
      } else {
        toast.error(data.error || 'Failed to update status')
      }
    } catch {
      toast.error('Failed to update status')
    } finally {
      setUpdatingId(null)
    }
  }

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: projects.length,
      PARTIAL_PAID: 0,
      FULL_PAID: 0,
      PENDING: 0,
      PROCESSING: 0,
    }
    for (const p of projects) {
      const key = p.accountStatus || 'PENDING'
      counts[key] = (counts[key] || 0) + 1
    }
    return counts
  }, [projects])

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return projects.filter((p) => {
      if (statusFilter !== 'ALL' && (p.accountStatus || 'PENDING') !== statusFilter) {
        return false
      }
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        (p.location || '').toLowerCase().includes(q) ||
        p.srCrmName.toLowerCase().includes(q) ||
        p.agreementType.replace(/_/g, ' ').toLowerCase().includes(q)
      )
    })
  }, [projects, statusFilter, searchQuery])

  const handleExportCsv = () => {
    if (filteredProjects.length === 0) {
      toast.error('No projects to export')
      return
    }
    const headers = [
      'Client Name',
      'Location',
      'Agreement Type',
      'Sr. CRM',
      'Status',
      'Contract Value (BDT)',
      'Paid (BDT)',
      'Due (BDT)',
      'Outflow (BDT)',
      'Net Profit (BDT)',
    ]
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`
    const rows = filteredProjects.map((p) => [
      p.name,
      p.location || 'N/A',
      p.agreementType.replace(/_/g, ' '),
      p.srCrmName,
      getStatusMeta(p.accountStatus).label,
      p.agreementValue,
      p.paid,
      p.due,
      p.totalOutflow,
      p.profitMargin,
    ])
    const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `projects-report${selectedMonth ? `-${selectedMonth}` : ''}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Projects report exported')
  }

  const receivedPct =
    stats && stats.totalAgreementValue > 0
      ? ((stats.totalReceived / stats.totalAgreementValue) * 100).toFixed(1)
      : '0.0'

  const payablePct =
    stats && stats.totalReceived > 0
      ? ((stats.totalPayable / stats.totalReceived) * 100).toFixed(1)
      : '0.0'

  const pendingReceivableCount = projects.filter((p) => p.due > 0).length

  const filterOptions = [
    { key: 'ALL', label: `All (${statusCounts.ALL})` },
    { key: 'PARTIAL_PAID', label: `Partial Paid (${statusCounts.PARTIAL_PAID})` },
    { key: 'FULL_PAID', label: `Full Paid (${statusCounts.FULL_PAID})` },
    ...(statusCounts.PROCESSING > 0
      ? [{ key: 'PROCESSING', label: `Processing (${statusCounts.PROCESSING})` }]
      : []),
    ...(statusCounts.PENDING > 0
      ? [{ key: 'PENDING', label: `Pending (${statusCounts.PENDING})` }]
      : []),
  ]

  return (
    <div className="flex flex-col min-h-screen bg-muted/25">
      <CrmPageHeader
        title="Projects"
        subtitle="Overview of all confirmed projects and their financial status."
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || filteredProjects.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-card border border-border text-foreground text-sm font-medium hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all surface-3d-sm disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Report</span>
          </button>
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* ── Unified Architectural KPI Ledger Strip ──────────── */}
        <motion.section
          aria-label="Financial Summary"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="bg-card border border-border rounded-xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border surface-3d overflow-hidden"
        >
          {loading && !stats ? (
            [1, 2, 3].map((i) => (
              <div key={i} className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="h-4 w-32 rounded bg-muted animate-pulse" />
                <div className="h-8 w-40 rounded bg-muted animate-pulse" />
                <div className="h-3 w-48 rounded bg-muted animate-pulse" />
              </div>
            ))
          ) : stats ? (
            <>
              {/* KPI 1: Account Received */}
              <article className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <header className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    <h2 className="text-sm font-medium text-muted-foreground">Account Received</h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-medium tabular-nums">
                    {receivedPct}% collected
                  </span>
                </header>
                <div className="flex flex-col gap-1">
                  <p className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
                    <span className="text-muted-foreground font-semibold mr-0.5">৳</span>
                    {stats.totalReceived.toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total payments collected across confirmed projects
                  </p>
                </div>
              </article>

              {/* KPI 2: Account Receivable */}
              <article className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <header className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" aria-hidden="true" />
                    <h2 className="text-sm font-medium text-muted-foreground">Account Receivable</h2>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {pendingReceivableCount} pending
                  </span>
                </header>
                <div className="flex flex-col gap-1">
                  <p className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
                    <span className="text-muted-foreground font-semibold mr-0.5">৳</span>
                    {stats.totalReceivable.toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Remaining balance to collect from clients
                  </p>
                </div>
              </article>

              {/* KPI 3: Account Payable */}
              <article className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <header className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" aria-hidden="true" />
                    <h2 className="text-sm font-medium text-muted-foreground">Account Payable</h2>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {payablePct}% of received
                  </span>
                </header>
                <div className="flex flex-col gap-1">
                  <p className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
                    <span className="text-muted-foreground font-semibold mr-0.5">৳</span>
                    {stats.totalPayable.toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total project outflow and vendor payables
                  </p>
                </div>
              </article>
            </>
          ) : null}
        </motion.section>

        {/* ── Unified Filter & View Toolbar ───────────────────── */}
        <section
          aria-label="Project filters and view controls"
          className="pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {/* Inset Search */}
            <label className="relative flex items-center w-full sm:w-64">
              <span className="sr-only">Search projects</span>
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search client, location, or CRM..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-muted/40 border border-border text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors neu-inset"
              />
            </label>

            {/* Inset Status Filter Pills */}
            <div
              role="group"
              aria-label="Filter by payment status"
              className="flex flex-wrap items-center gap-1 bg-muted/50 p-1 rounded-lg border border-border neu-inset"
            >
              {filterOptions.map((opt) => {
                const active = statusFilter === opt.key
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStatusFilter(opt.key)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-card text-foreground surface-3d-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            {/* Raised Month Selector */}
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-border text-foreground surface-3d-sm">
              <CalendarRange className="w-4 h-4 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground">Month:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Filter by month"
                className="bg-transparent border-0 p-0 text-xs font-medium text-foreground focus:outline-none"
              />
              {selectedMonth && (
                <button
                  type="button"
                  onClick={() => setSelectedMonth('')}
                  className="ml-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Clear
                </button>
              )}
            </label>
          </div>

          {/* Inset View Switcher (Grid Default) */}
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center gap-1 bg-muted/50 p-1 rounded-lg border border-border self-start lg:self-auto neu-inset"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-primary text-primary-foreground btn-3d-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'card'}
              onClick={() => setViewMode('card')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                viewMode === 'card'
                  ? 'bg-primary text-primary-foreground btn-3d-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>
        </section>

        {/* ── Content Area ────────────────────────────────────── */}
        {loading ? (
          <div className="flex h-60 flex-col items-center justify-center gap-2 text-muted-foreground bg-card border border-border rounded-xl surface-3d">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-sm">Loading projects...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="flex h-52 flex-col items-center justify-center gap-2 text-muted-foreground bg-card border border-border rounded-xl surface-3d">
            <p className="text-sm font-medium">No matching projects found.</p>
            {(searchQuery || statusFilter !== 'ALL' || selectedMonth) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setStatusFilter('ALL')
                  setSelectedMonth('')
                }}
                className="text-xs text-primary hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {viewMode === 'card' ? (
              <motion.section
                key="grid-view"
                aria-label="Confirmed projects grid"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch pb-8"
              >
                {filteredProjects.map((project, index) => {
                  const pct =
                    project.agreementValue > 0
                      ? Math.min(100, Math.round((project.paid / project.agreementValue) * 100))
                      : 0
                  const marginPct =
                    project.agreementValue > 0
                      ? ((project.profitMargin / project.agreementValue) * 100).toFixed(1)
                      : '0.0'
                  const statusMeta = getStatusMeta(project.accountStatus)

                  return (
                    <motion.article
                      key={project.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.3,
                        delay: Math.min(index * 0.045, 0.35),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      onClick={() => router.push(`/crm/accounts/projects/${project.id}`)}
                      className="h-full bg-card border border-border hover:border-primary/60 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5 cursor-pointer surface-3d surface-3d-interactive"
                    >
                      <div className="flex flex-col gap-4">
                        <header className="flex items-start justify-between gap-3">
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-lg font-semibold text-foreground truncate">
                                {project.name}
                              </h3>
                              <div onClick={(e) => e.stopPropagation()}>
                                <Select
                                  disabled={updatingId === project.id}
                                  value={project.accountStatus || 'PENDING'}
                                  onValueChange={(value) => handleStatusChange(project.id, value)}
                                >
                                  <SelectTrigger
                                    className={`h-6 px-2.5 py-0 rounded-full text-xs font-medium border w-auto gap-1 ${statusMeta.badgeClass}`}
                                  >
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="PENDING">Pending</SelectItem>
                                    <SelectItem value="PROCESSING">Processing</SelectItem>
                                    <SelectItem value="PARTIAL_PAID">Partial Paid</SelectItem>
                                    <SelectItem value="FULL_PAID">Full Paid</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                            <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{project.location || 'No location'}</span>
                            </p>
                          </div>

                          <span className="shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-md border border-border text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            {project.agreementType.replace(/_/g, ' ')}
                          </span>
                        </header>

                        {/* Hairline-Divided Financial Matrix */}
                        <div className="border-y border-border divide-y divide-border">
                          <div className="grid grid-cols-2 gap-4 py-3.5">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs font-medium text-muted-foreground">
                                Contract Value
                              </span>
                              <span className="text-xl font-bold text-foreground tabular-nums">
                                ৳{project.agreementValue.toLocaleString()}
                              </span>
                            </div>
                            <div className="flex flex-col gap-0.5 items-end">
                              <span className="text-xs font-medium text-muted-foreground">
                                Net Profit
                              </span>
                              <div className="flex items-baseline gap-2 flex-wrap justify-end">
                                <span
                                  className={`text-xs font-semibold tabular-nums ${
                                    project.profitMargin >= 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {marginPct}% margin
                                </span>
                                <span className="text-xl font-bold text-foreground tabular-nums">
                                  ৳{project.profitMargin.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 py-3">
                            <div className="flex flex-col">
                              <span className="text-xs text-muted-foreground">Paid</span>
                              <span className="text-sm font-semibold text-foreground tabular-nums">
                                ৳{project.paid.toLocaleString()}
                              </span>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-xs text-muted-foreground">Due</span>
                              <span
                                className={`text-sm font-semibold tabular-nums ${
                                  project.due > 0
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-muted-foreground'
                                }`}
                              >
                                ৳{project.due.toLocaleString()}
                              </span>
                            </div>
                            <div className="flex flex-col items-end">
                              <span className="text-xs text-muted-foreground">Outflow</span>
                              <span className="text-sm font-semibold text-muted-foreground tabular-nums">
                                ৳{project.totalOutflow.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <footer className="flex flex-col gap-3.5">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-muted-foreground">
                              Payment Progress
                            </span>
                            <span
                              className={`font-semibold tabular-nums ${
                                pct === 100
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-foreground'
                              }`}
                            >
                              {pct}%
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-muted overflow-hidden track-3d">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{
                                duration: 0.6,
                                delay: Math.min(index * 0.045, 0.35) + 0.1,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              className={`h-full rounded-full ${
                                pct === 100
                                  ? 'bg-emerald-500'
                                  : pct >= 50
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs text-muted-foreground truncate">
                            Sr. CRM:{' '}
                            <strong className="text-sm font-semibold text-foreground">
                              {project.srCrmName}
                            </strong>
                          </span>
                          <Link
                            href={`/crm/accounts/projects/${project.id}`}
                            prefetch={false}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0 group"
                          >
                            <span>View Ledger</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                          </Link>
                        </div>
                      </footer>
                    </motion.article>
                  )
                })}
              </motion.section>
            ) : (
              <motion.section
                key="table-view"
                aria-label="Confirmed projects table"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="bg-card border border-border rounded-xl overflow-hidden surface-3d mb-8"
              >
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Client &amp; Location</TableHead>
                        <TableHead>Agreement</TableHead>
                        <TableHead>Sr. CRM</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                        <TableHead className="text-right">Paid</TableHead>
                        <TableHead className="text-right">Due</TableHead>
                        <TableHead className="text-right">Outflow</TableHead>
                        <TableHead className="text-right">Profit</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProjects.map((project) => {
                        const statusMeta = getStatusMeta(project.accountStatus)
                        return (
                          <TableRow
                            key={project.id}
                            className="cursor-pointer hover:bg-muted/40 transition-colors"
                            onClick={() => router.push(`/crm/accounts/projects/${project.id}`)}
                          >
                            <TableCell>
                              <div className="font-semibold text-foreground">{project.name}</div>
                              <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                                {project.location || 'N/A'}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs font-medium text-muted-foreground">
                              {project.agreementType.replace(/_/g, ' ')}
                            </TableCell>
                            <TableCell className="text-sm">{project.srCrmName}</TableCell>
                            <TableCell>
                              <div onClick={(e) => e.stopPropagation()}>
                                <Select
                                  disabled={updatingId === project.id}
                                  value={project.accountStatus || 'PENDING'}
                                  onValueChange={(value) => handleStatusChange(project.id, value)}
                                >
                                  <SelectTrigger
                                    className={`h-7 px-2.5 rounded-full text-xs font-medium border w-[125px] ${statusMeta.badgeClass}`}
                                  >
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="PENDING">Pending</SelectItem>
                                    <SelectItem value="PROCESSING">Processing</SelectItem>
                                    <SelectItem value="PARTIAL_PAID">Partial Paid</SelectItem>
                                    <SelectItem value="FULL_PAID">Full Paid</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              ৳{project.agreementValue.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                              ৳{project.paid.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-amber-600 dark:text-amber-400">
                              ৳{project.due.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-muted-foreground">
                              ৳{project.totalOutflow.toLocaleString()}
                            </TableCell>
                            <TableCell
                              className={`text-right tabular-nums font-semibold ${
                                project.profitMargin >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              ৳{project.profitMargin.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right">
                              <Link
                                href={`/crm/accounts/projects/${project.id}`}
                                prefetch={false}
                                onClick={(e) => e.stopPropagation()}
                                className="text-xs font-semibold text-primary hover:underline"
                              >
                                View Ledger
                              </Link>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        )}
      </main>
    </div>
  )
}
