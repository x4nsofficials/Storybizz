'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatINR, DEAL_STAGE_COLORS, DEAL_STAGE_LABELS, SERVICE_LABELS } from '@/lib/types'
import type { Deal, DealStage } from '@/lib/types'
import { Plus, X, Loader2, Sparkles, TrendingUp, ChevronRight } from 'lucide-react'

const STAGES: DealStage[] = ['lead', 'qualified', 'proposal_sent', 'negotiation', 'won', 'lost']

const STAGE_BG: Record<DealStage, string> = {
  lead: 'bg-gray-50 border-gray-200',
  qualified: 'bg-blue-50 border-blue-200',
  proposal_sent: 'bg-purple-50 border-purple-200',
  negotiation: 'bg-amber-50 border-amber-200',
  won: 'bg-green-50 border-green-200',
  lost: 'bg-red-50 border-red-200',
}

const PRIORITY_DOT: Record<string, string> = {
  low: 'bg-gray-400',
  medium: 'bg-blue-500',
  high: 'bg-orange-500',
  urgent: 'bg-red-500',
}

export default function PipelinePage() {
  const supabase = createClient()
  const [deals, setDeals] = useState<Deal[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [movingDeal, setMovingDeal] = useState<string | null>(null)

  const [form, setForm] = useState({
    title: '',
    stage: 'lead' as DealStage,
    value_paise: '',
    probability: '25',
    service_type: '',
    source: '',
    description: '',
    expected_close: '',
  })
  const [saving, setSaving] = useState(false)

  const loadDeals = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('deals')
      .select('*, client:clients(id, name), assignee:team_members(id, full_name)')
      .order('created_at', { ascending: false })

    setDeals((data as unknown as Deal[]) || [])
    setLoading(false)
  }, [supabase])

  useEffect(() => { loadDeals() }, [loadDeals])

  async function saveDeal() {
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('deals').insert({
      ...form,
      value_paise: form.value_paise ? parseInt(form.value_paise) * 100 : 0,
      probability: parseInt(form.probability),
      service_type: form.service_type || null,
      created_by: user?.id,
    })
    setShowAdd(false)
    setForm({ title: '', stage: 'lead', value_paise: '', probability: '25', service_type: '', source: '', description: '', expected_close: '' })
    setSaving(false)
    loadDeals()
  }

  async function moveDeal(dealId: string, newStage: DealStage) {
    setMovingDeal(dealId)
    const update: Record<string, unknown> = { stage: newStage }
    if (newStage === 'won' || newStage === 'lost') {
      update.closed_at = new Date().toISOString()
      update.probability = newStage === 'won' ? 100 : 0
    }
    await supabase.from('deals').update(update).eq('id', dealId)
    setMovingDeal(null)
    loadDeals()
  }

  const dealsByStage = (stage: DealStage) => deals.filter(d => d.stage === stage)

  const stageValue = (stage: DealStage) =>
    dealsByStage(stage).reduce((s, d) => s + (d.value_paise || 0), 0)

  const activeStages: DealStage[] = ['lead', 'qualified', 'proposal_sent', 'negotiation']

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Pipeline</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {deals.filter(d => !['won', 'lost'].includes(d.stage)).length} active deals &bull;{' '}
            {formatINR(deals.filter(d => !['won', 'lost'].includes(d.stage)).reduce((s, d) => s + (d.value_paise || 0), 0))} total
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary">
          <Plus size={16} /> Add Deal
        </button>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {activeStages.map(stage => (
          <div key={stage} className="stat-card">
            <div className="flex items-center justify-between mb-2">
              <span className={`badge ${DEAL_STAGE_COLORS[stage]}`}>{DEAL_STAGE_LABELS[stage]}</span>
              <span className="text-xs text-gray-400">{dealsByStage(stage).length}</span>
            </div>
            <p className="text-lg font-bold text-gray-900">{formatINR(stageValue(stage))}</p>
          </div>
        ))}
      </div>

      {/* Add Deal Form */}
      {showAdd && (
        <div className="card p-5 border-indigo-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">New Deal</h3>
            <button onClick={() => setShowAdd(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Deal Title *</label>
              <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="input" placeholder="e.g. HDFC Bank — PR Campaign" />
            </div>
            <div>
              <label className="label">Stage</label>
              <select value={form.stage} onChange={e => setForm(f => ({ ...f, stage: e.target.value as DealStage }))} className="input">
                {STAGES.slice(0, 4).map(s => <option key={s} value={s}>{DEAL_STAGE_LABELS[s]}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Deal Value (₹)</label>
              <input value={form.value_paise} onChange={e => setForm(f => ({ ...f, value_paise: e.target.value }))} className="input" type="number" placeholder="500000" />
            </div>
            <div>
              <label className="label">Service Type</label>
              <select value={form.service_type} onChange={e => setForm(f => ({ ...f, service_type: e.target.value }))} className="input">
                <option value="">Select service...</option>
                {Object.entries(SERVICE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Expected Close</label>
              <input value={form.expected_close} onChange={e => setForm(f => ({ ...f, expected_close: e.target.value }))} className="input" type="date" />
            </div>
            <div>
              <label className="label">Probability (%)</label>
              <input value={form.probability} onChange={e => setForm(f => ({ ...f, probability: e.target.value }))} className="input" type="number" min="0" max="100" />
            </div>
            <div>
              <label className="label">Source</label>
              <input value={form.source} onChange={e => setForm(f => ({ ...f, source: e.target.value }))} className="input" placeholder="Referral, LinkedIn, Inbound..." />
            </div>
            <div className="col-span-2">
              <label className="label">Description</label>
              <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="input resize-none" rows={2} />
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <button onClick={saveDeal} disabled={saving || !form.title} className="btn-primary">
              {saving ? <><Loader2 size={14} className="animate-spin" />Saving...</> : 'Save Deal'}
            </button>
            <button onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Kanban Board */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={32} className="animate-spin text-gray-300" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
          {STAGES.map(stage => (
            <div key={stage} className={`rounded-xl border p-3 ${STAGE_BG[stage]}`}>
              <div className="flex items-center justify-between mb-3">
                <span className={`badge ${DEAL_STAGE_COLORS[stage]}`}>{DEAL_STAGE_LABELS[stage]}</span>
                <span className="text-xs text-gray-500 font-medium">{dealsByStage(stage).length}</span>
              </div>

              <div className="space-y-2">
                {dealsByStage(stage).map(deal => (
                  <div key={deal.id} className="bg-white rounded-lg p-3 shadow-sm border border-white hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-2 mb-2">
                      <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${PRIORITY_DOT[deal.priority]}`} />
                      <p className="text-xs font-semibold text-gray-900 leading-tight">{deal.title}</p>
                    </div>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(deal.client as any)?.name && (
                      <p className="text-xs text-gray-400 mb-2 truncate">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(deal.client as any).name}
                      </p>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-800">{formatINR(deal.value_paise)}</span>
                      <span className="text-xs text-gray-400">{deal.probability}%</span>
                    </div>

                    {/* Move buttons */}
                    {stage !== 'won' && stage !== 'lost' && (
                      <div className="mt-2 pt-2 border-t border-gray-100 flex gap-1 flex-wrap">
                        {STAGES.filter(s => s !== stage && s !== 'lost').slice(0, 3).map(nextStage => {
                          const idx = STAGES.indexOf(nextStage)
                          const isForward = idx > STAGES.indexOf(stage)
                          return (
                            <button
                              key={nextStage}
                              onClick={() => moveDeal(deal.id, nextStage)}
                              disabled={movingDeal === deal.id}
                              className={`text-xs px-1.5 py-0.5 rounded font-medium transition-colors ${isForward ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                            >
                              {DEAL_STAGE_LABELS[nextStage]}
                            </button>
                          )
                        })}
                        <button
                          onClick={() => moveDeal(deal.id, 'won')}
                          disabled={movingDeal === deal.id}
                          className="text-xs px-1.5 py-0.5 rounded font-medium bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                        >
                          Won ✓
                        </button>
                        <button
                          onClick={() => moveDeal(deal.id, 'lost')}
                          disabled={movingDeal === deal.id}
                          className="text-xs px-1.5 py-0.5 rounded font-medium bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
                        >
                          Lost
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {dealsByStage(stage).length === 0 && (
                  <div className="py-6 text-center">
                    <p className="text-xs text-gray-400">No deals</p>
                  </div>
                )}
              </div>

              {stage !== 'won' && stage !== 'lost' && (
                <div className="mt-3 pt-3 border-t border-white/60">
                  <p className="text-xs font-semibold text-gray-600">{formatINR(stageValue(stage))}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
