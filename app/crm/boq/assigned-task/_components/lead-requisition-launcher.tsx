'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, ArrowRight, Loader2, User } from 'lucide-react'

interface LeadOption {
  id: string
  name: string
  phone: string
  location: string | null
  stage: string
}

export function LeadRequisitionLauncher() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [leads, setLeads] = useState<LeadOption[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/simple-requisitions/leads?q=${encodeURIComponent(query.trim())}`,
          { cache: 'no-store' },
        )
        const json = await res.json()
        if (res.ok && json.success) {
          setLeads(json.data ?? [])
        }
      } catch {
        // ignore
      } finally {
        setLoading(false)
      }
    }, 200)
    return () => clearTimeout(timer)
  }, [query, open])

  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            Open Requisition Builder for Any Lead
          </h2>
          <p className="text-xs text-muted-foreground">
            Search any lead by name, phone, or location to create or edit its standalone requisition.
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          placeholder="Search lead by name, phone, or location..."
          className="w-full rounded-lg border bg-background pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      {open && (
        <div className="rounded-lg border bg-background divide-y max-h-60 overflow-y-auto">
          {loading ? (
            <div className="p-3 text-xs text-muted-foreground flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Searching leads...
            </div>
          ) : leads.length === 0 ? (
            <div className="p-3 text-xs text-muted-foreground">
              No matching leads found.
            </div>
          ) : (
            leads.map((lead) => (
              <button
                key={lead.id}
                type="button"
                onClick={() => router.push(`/crm/boq/builder/${lead.id}`)}
                className="w-full text-left px-3 py-2.5 hover:bg-muted/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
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
                <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 text-primary px-2.5 py-1 text-xs font-semibold shrink-0">
                  Open Builder
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
