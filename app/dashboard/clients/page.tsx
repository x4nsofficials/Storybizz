'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CLIENT_TIER_COLORS, formatINR } from '@/lib/types'
import type { Client, ClientTier } from '@/lib/types'
import { formatDate, initials } from '@/lib/utils'
import { Plus, Search, X, Loader2, Building2, Globe, ExternalLink } from 'lucide-react'

const TIERS: ClientTier[] = ['prospect', 'active', 'vip', 'churned']
const TIER_LABELS: Record<ClientTier, string> = { prospect: 'Prospect', active: 'Active', vip: 'VIP', churned: 'Churned' }

export default function ClientsPage() {
  const supabase = createClient()
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [tierFilter, setTierFilter] = useState<ClientTier | 'all'>('all')
  const [showAdd, setShowAdd] = useState(false)
  const [selected, setSelected] = useState<Client | null>(null)

  const [form, setForm] = useState({
    name: '', industry: '', website: '', city: '', state: '',
    description: '', notes: '', tier: 'prospect' as ClientTier,
    employee_count: '', gstin: '', linkedin_url: '',
  })
  const [saving, setSaving] = useState(false)

  const loadClients = useCallback(async () => {
    setLoading(true)
    let query = supabase
      .from('clients')
      .select('*, assignee:team_members(id, full_name), contacts(id, first_name, last_name, job_title), deals(id, stage, value_paise)')
      .order('created_at', { ascending: false })

    if (search) query = query.ilike('name', `%${search}%`)
    if (tierFilter !== 'all') query = query.eq('tier', tierFilter)

    const { data } = await query.limit(50)
    setClients((data as unknown as Client[]) || [])
    setLoading(false)
  }, [supabase, search, tierFilter])

  useEffect(() => {
    const t = setTimeout(loadClients, 300)
    return () => clearTimeout(t)
  }, [loadClients])

  async function saveClient() {
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('clients').insert({
      ...form,
      employee_count: form.employee_count ? parseInt(form.employee_count) : null,
      created_by: user?.id,
    })
    setShowAdd(false)
    setForm({ name: '', industry: '', website: '', city: '', state: '', description: '', notes: '', tier: 'prospect', employee_count: '', gstin: '', linkedin_url: '' })
    setSaving(false)
    loadClients()
  }

  const industries = ['PR & Communications', 'Technology', 'Finance & Banking', 'Healthcare', 'Education', 'FMCG', 'Real Estate', 'Manufacturing', 'Media & Entertainment', 'Retail', 'Startup', 'NGO', 'Government', 'Other']

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Client Database</h2>
          <p className="text-sm text-gray-500 mt-0.5">{clients.length} clients</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary">
          <Plus size={16} /> Add Client
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search clients..." className="input pl-9" />
        </div>
        <div className="flex gap-2">
          <button onClick={() => setTierFilter('all')} className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors ${tierFilter === 'all' ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            All
          </button>
          {TIERS.map(t => (
            <button key={t} onClick={() => setTierFilter(t)} className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors ${tierFilter === t ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              {TIER_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {/* Add Client Form */}
      {showAdd && (
        <div className="card p-5 border-indigo-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">New Client</h3>
            <button onClick={() => setShowAdd(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Company Name *</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="input" placeholder="Acme Corp" />
            </div>
            <div>
              <label className="label">Industry</label>
              <select value={form.industry} onChange={e => setForm(f => ({ ...f, industry: e.target.value }))} className="input">
                <option value="">Select industry...</option>
                {industries.map(i => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Tier</label>
              <select value={form.tier} onChange={e => setForm(f => ({ ...f, tier: e.target.value as ClientTier }))} className="input">
                {TIERS.map(t => <option key={t} value={t}>{TIER_LABELS[t]}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Website</label>
              <input value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} className="input" placeholder="https://acme.com" />
            </div>
            <div>
              <label className="label">City</label>
              <input value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} className="input" placeholder="Mumbai" />
            </div>
            <div>
              <label className="label">Employees</label>
              <input value={form.employee_count} onChange={e => setForm(f => ({ ...f, employee_count: e.target.value }))} className="input" type="number" placeholder="50" />
            </div>
            <div>
              <label className="label">GSTIN</label>
              <input value={form.gstin} onChange={e => setForm(f => ({ ...f, gstin: e.target.value }))} className="input" placeholder="27AAPFU0939F1ZV" />
            </div>
            <div>
              <label className="label">LinkedIn</label>
              <input value={form.linkedin_url} onChange={e => setForm(f => ({ ...f, linkedin_url: e.target.value }))} className="input" placeholder="https://linkedin.com/company/..." />
            </div>
            <div className="col-span-2">
              <label className="label">Description</label>
              <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="input resize-none" rows={2} placeholder="What does this company do?" />
            </div>
            <div className="col-span-2">
              <label className="label">Internal Notes</label>
              <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="input resize-none" rows={2} placeholder="Key context, relationships, history..." />
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <button onClick={saveClient} disabled={saving || !form.name} className="btn-primary">
              {saving ? <><Loader2 size={14} className="animate-spin" />Saving...</> : 'Save Client'}
            </button>
            <button onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Client Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={32} className="animate-spin text-gray-300" />
        </div>
      ) : clients.length === 0 ? (
        <div className="card p-16 text-center">
          <Building2 size={40} className="text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400">No clients yet. Add your first client!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clients.map(client => {
            const activeDeals = (client.deals || []).filter((d: { stage: string }) => !['won', 'lost'].includes(d.stage))
            const totalValue = (client.deals || [])
              .filter((d: { stage: string }) => d.stage === 'won')
              .reduce((s: number, d: { value_paise: number }) => s + (d.value_paise || 0), 0)

            return (
              <div
                key={client.id}
                onClick={() => setSelected(client)}
                className="card p-5 cursor-pointer hover:shadow-md transition-shadow"
              >
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0">
                    <span className="text-gray-700 text-sm font-bold">{initials(client.name)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900 truncate">{client.name}</h3>
                    </div>
                    <p className="text-xs text-gray-400 truncate">{client.industry || '—'} {client.city ? `• ${client.city}` : ''}</p>
                  </div>
                  <span className={`badge ${CLIENT_TIER_COLORS[client.tier]} flex-shrink-0`}>
                    {TIER_LABELS[client.tier]}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="text-center">
                    <p className="text-lg font-bold text-gray-900">{(client.contacts || []).length}</p>
                    <p className="text-xs text-gray-400">Contacts</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-gray-900">{activeDeals.length}</p>
                    <p className="text-xs text-gray-400">Active Deals</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-gray-900">{formatINR(totalValue)}</p>
                    <p className="text-xs text-gray-400">Won</p>
                  </div>
                </div>

                {client.description && (
                  <p className="text-xs text-gray-500 line-clamp-2 mb-3">{client.description}</p>
                )}

                <div className="flex items-center gap-3 pt-3 border-t border-gray-50">
                  {client.website && (
                    <a href={client.website} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="text-gray-400 hover:text-blue-500 transition-colors">
                      <Globe size={13} />
                    </a>
                  )}
                  {client.linkedin_url && (
                    <a href={client.linkedin_url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="text-gray-400 hover:text-blue-600 transition-colors">
                      <ExternalLink size={13} />
                    </a>
                  )}
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  <span className="text-xs text-gray-400 ml-auto">{(client.assignee as any)?.full_name || 'Unassigned'}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Client Detail Sidebar */}
      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-start justify-end z-50">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center">
                  <span className="text-gray-700 text-sm font-bold">{initials(selected.name)}</span>
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{selected.name}</h3>
                  <p className="text-xs text-gray-400">{selected.industry || 'Unknown industry'}</p>
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>

            <div className="p-5 space-y-5">
              {/* Info */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Tier', value: TIER_LABELS[selected.tier] },
                  { label: 'City', value: selected.city || '—' },
                  { label: 'Employees', value: selected.employee_count ? `~${selected.employee_count}` : '—' },
                  { label: 'GSTIN', value: selected.gstin || '—' },
                  { label: 'Added', value: formatDate(selected.created_at) },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-400">{label}</p>
                    <p className="text-sm font-medium text-gray-800 mt-0.5">{value}</p>
                  </div>
                ))}
              </div>

              {/* Description */}
              {selected.description && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">About</p>
                  <p className="text-sm text-gray-700 leading-relaxed">{selected.description}</p>
                </div>
              )}

              {/* Notes */}
              {selected.notes && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Internal Notes</p>
                  <p className="text-sm text-gray-700 leading-relaxed">{selected.notes}</p>
                </div>
              )}

              {/* Contacts */}
              {(selected.contacts || []).length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Contacts</p>
                  <div className="space-y-2">
                    {(selected.contacts || []).map((c: { id: string; first_name: string; last_name?: string; job_title?: string }) => (
                      <div key={c.id} className="flex items-center gap-2.5 p-2.5 bg-gray-50 rounded-lg">
                        <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-indigo-700 text-xs font-semibold">{initials(`${c.first_name} ${c.last_name || ''}`)}</span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-800">{c.first_name} {c.last_name || ''}</p>
                          <p className="text-xs text-gray-400">{c.job_title || '—'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Links */}
              <div className="flex gap-3">
                {selected.website && (
                  <a href={selected.website} target="_blank" rel="noreferrer" className="btn-secondary text-xs">
                    <Globe size={13} /> Website
                  </a>
                )}
                {selected.linkedin_url && (
                  <a href={selected.linkedin_url} target="_blank" rel="noreferrer" className="btn-secondary text-xs">
                    <ExternalLink size={13} /> LinkedIn
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
