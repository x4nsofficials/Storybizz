'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { SERVICE_LABELS } from '@/lib/types'
import { Sparkles, Loader2, Copy, CheckCheck, ArrowLeft, Save } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

interface ProposalResult {
  proposal_id?: string
  title?: string
  executive_summary?: string
  content?: string
  recommended_package?: string
  investment_note?: string
  next_steps?: string[]
  usage?: { input_tokens: number; output_tokens: number; duration_ms: number }
  error?: string
}

export default function NewProposalPage() {
  const supabase = createClient()
  const router = useRouter()

  const [form, setForm] = useState({
    client_name: '',
    client_industry: '',
    contact_name: '',
    contact_title: '',
    service_type: '',
    requirements: '',
    budget_range: '',
    timeline: '',
    key_challenges: '',
    goals: '',
  })

  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ProposalResult | null>(null)
  const [copied, setCopied] = useState(false)
  const [saving, setSaving] = useState(false)

  async function generate() {
    setLoading(true)
    setResult(null)

    const { data: { session } } = await supabase.auth.getSession()
    const { data: { user } } = await supabase.auth.getUser()
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/ai-proposal-writer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          ...form,
          key_challenges: form.key_challenges.split('\n').filter(Boolean),
          goals: form.goals.split('\n').filter(Boolean),
          created_by: user?.id,
        }),
      })
      const data = await res.json()
      setResult(data)
    } catch (e) {
      setResult({ error: String(e) })
    }
    setLoading(false)
  }

  async function copyToClipboard() {
    if (result?.content) {
      await navigator.clipboard.writeText(result.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const isReady = form.client_name && form.service_type && form.requirements

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/proposals" className="text-gray-400 hover:text-gray-600 transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Sparkles size={20} className="text-indigo-600" /> AI Proposal Writer
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">Generate a professional proposal in seconds</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Form */}
        <div className="space-y-5">
          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <span className="w-6 h-6 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold">1</span>
              Client Information
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Company Name *</label>
                <input value={form.client_name} onChange={e => setForm(f => ({ ...f, client_name: e.target.value }))} className="input" placeholder="Tata Consultancy" />
              </div>
              <div>
                <label className="label">Industry *</label>
                <input value={form.client_industry} onChange={e => setForm(f => ({ ...f, client_industry: e.target.value }))} className="input" placeholder="Technology, Finance..." />
              </div>
              <div>
                <label className="label">Contact Name</label>
                <input value={form.contact_name} onChange={e => setForm(f => ({ ...f, contact_name: e.target.value }))} className="input" placeholder="Priya Sharma" />
              </div>
              <div>
                <label className="label">Their Title</label>
                <input value={form.contact_title} onChange={e => setForm(f => ({ ...f, contact_title: e.target.value }))} className="input" placeholder="VP Marketing" />
              </div>
            </div>
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <span className="w-6 h-6 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold">2</span>
              Project Details
            </h3>

            <div>
              <label className="label">Service Type *</label>
              <select value={form.service_type} onChange={e => setForm(f => ({ ...f, service_type: e.target.value }))} className="input">
                <option value="">Select service...</option>
                {Object.entries(SERVICE_LABELS).map(([k, v]) => <option key={k} value={v}>{v}</option>)}
              </select>
            </div>

            <div>
              <label className="label">Requirements & Brief *</label>
              <textarea
                value={form.requirements}
                onChange={e => setForm(f => ({ ...f, requirements: e.target.value }))}
                className="input resize-none"
                rows={4}
                placeholder="What does the client need? What did they tell you in the discovery call? What's the context?"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Budget Range</label>
                <input value={form.budget_range} onChange={e => setForm(f => ({ ...f, budget_range: e.target.value }))} className="input" placeholder="₹3-5 lakhs / month" />
              </div>
              <div>
                <label className="label">Timeline</label>
                <input value={form.timeline} onChange={e => setForm(f => ({ ...f, timeline: e.target.value }))} className="input" placeholder="3 months, 6 months..." />
              </div>
            </div>
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <span className="w-6 h-6 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold">3</span>
              Extra Context (optional)
            </h3>

            <div>
              <label className="label">Key Challenges (one per line)</label>
              <textarea
                value={form.key_challenges}
                onChange={e => setForm(f => ({ ...f, key_challenges: e.target.value }))}
                className="input resize-none"
                rows={3}
                placeholder="Low brand awareness&#10;No media relationships&#10;Previous PR attempts failed"
              />
            </div>

            <div>
              <label className="label">Client Goals (one per line)</label>
              <textarea
                value={form.goals}
                onChange={e => setForm(f => ({ ...f, goals: e.target.value }))}
                className="input resize-none"
                rows={3}
                placeholder="Feature in top 5 national publications&#10;Establish CEO as thought leader&#10;Increase brand search volume by 30%"
              />
            </div>
          </div>

          <button
            onClick={generate}
            disabled={loading || !isReady}
            className="btn-primary w-full justify-center py-3 text-base"
          >
            {loading ? (
              <><Loader2 size={18} className="animate-spin" /> Generating proposal...</>
            ) : (
              <><Sparkles size={18} /> Generate Proposal with AI</>
            )}
          </button>

          {!isReady && (
            <p className="text-xs text-center text-gray-400">
              Fill in Company Name, Service Type, and Requirements to generate
            </p>
          )}
        </div>

        {/* Output */}
        <div className="space-y-4">
          {loading && (
            <div className="card p-10 flex flex-col items-center gap-4">
              <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center">
                <Sparkles size={32} className="text-indigo-600 animate-pulse" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-gray-900">Claude is writing your proposal...</p>
                <p className="text-sm text-gray-400 mt-1">Crafting a personalised, winning proposal</p>
              </div>
              <Loader2 size={24} className="animate-spin text-indigo-400" />
            </div>
          )}

          {result && !result.error && (
            <>
              {/* Summary Card */}
              <div className="card p-5 border-indigo-100 bg-indigo-50/30">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-gray-900">{result.title}</h3>
                  <div className="flex gap-2">
                    <button onClick={copyToClipboard} className="btn-secondary text-xs py-1.5">
                      {copied ? <><CheckCheck size={13} className="text-green-500" />Copied</> : <><Copy size={13} />Copy</>}
                    </button>
                  </div>
                </div>

                {result.executive_summary && (
                  <div className="mb-4">
                    <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide mb-2">Executive Summary</p>
                    <p className="text-sm text-gray-700 leading-relaxed">{result.executive_summary}</p>
                  </div>
                )}

                {result.recommended_package && (
                  <div className="bg-white rounded-lg p-3 mb-3">
                    <p className="text-xs text-gray-500 mb-0.5">Recommended Package</p>
                    <p className="text-sm font-semibold text-gray-900">{result.recommended_package}</p>
                    {result.investment_note && (
                      <p className="text-xs text-gray-500 mt-1">{result.investment_note}</p>
                    )}
                  </div>
                )}

                {result.next_steps && result.next_steps.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Next Steps</p>
                    <ol className="space-y-1">
                      {result.next_steps.map((step, i) => (
                        <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                          <span className="w-5 h-5 bg-indigo-600 text-white rounded-full flex items-center justify-center text-xs flex-shrink-0 mt-0.5">{i + 1}</span>
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {result.usage && (
                  <div className="mt-4 pt-4 border-t border-indigo-100 flex items-center gap-4 text-xs text-gray-400">
                    <span>{result.usage.input_tokens + result.usage.output_tokens} tokens</span>
                    <span>{(result.usage.duration_ms / 1000).toFixed(1)}s</span>
                    <span>claude-sonnet-4-6</span>
                  </div>
                )}
              </div>

              {/* Full Proposal */}
              <div className="card p-5">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Full Proposal (Markdown)</p>
                <div className="bg-gray-50 rounded-lg p-4 max-h-96 overflow-y-auto">
                  <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono leading-relaxed">
                    {result.content}
                  </pre>
                </div>
              </div>
            </>
          )}

          {result?.error && (
            <div className="card p-5 border-red-100">
              <p className="text-sm text-red-600">Error: {result.error}</p>
            </div>
          )}

          {!loading && !result && (
            <div className="card p-10 text-center border-dashed border-2 border-gray-200 bg-gray-50/50">
              <Sparkles size={40} className="text-gray-200 mx-auto mb-4" />
              <p className="text-gray-400 font-medium">Your AI-generated proposal will appear here</p>
              <p className="text-sm text-gray-300 mt-1">Fill the form and click Generate</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
