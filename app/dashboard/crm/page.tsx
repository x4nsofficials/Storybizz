'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatDate, timeAgo, initials, cn } from '@/lib/utils'
import { Sparkles, Plus, Search, Phone, Mail, MessageSquare, ChevronDown, X, Loader2 } from 'lucide-react'
import type { Contact } from '@/lib/types'

type AIAction = 'next_action' | 'draft_followup' | 'meeting_prep'

interface AIResult {
  [key: string]: string | string[] | number | Record<string, string>
}

export default function CRMPage() {
  const supabase = createClient()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const [aiAction, setAiAction] = useState<AIAction | null>(null)
  const [aiResult, setAiResult] = useState<AIResult | null>(null)
  const [aiLoading, setAiLoading] = useState(false)

  // Add form state
  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '', phone: '',
    whatsapp: '', job_title: '', notes: '', is_decision_maker: false,
  })
  const [saving, setSaving] = useState(false)

  const loadContacts = useCallback(async () => {
    setLoading(true)
    let query = supabase
      .from('contacts')
      .select('*, client:clients(id, name), assignee:team_members(id, full_name)')
      .order('created_at', { ascending: false })

    if (search) {
      query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%`)
    }

    const { data } = await query.limit(50)
    setContacts((data as unknown as Contact[]) || [])
    setLoading(false)
  }, [supabase, search])

  useEffect(() => {
    const t = setTimeout(loadContacts, 300)
    return () => clearTimeout(t)
  }, [loadContacts])

  async function saveContact() {
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('contacts').insert({ ...form, created_by: user?.id })
    setShowAddForm(false)
    setForm({ first_name: '', last_name: '', email: '', phone: '', whatsapp: '', job_title: '', notes: '', is_decision_maker: false })
    setSaving(false)
    loadContacts()
  }

  async function runAI(contact: Contact, action: AIAction) {
    setSelectedContact(contact)
    setAiAction(action)
    setAiResult(null)
    setAiLoading(true)

    const { data: { session } } = await supabase.auth.getSession()
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

    const body = {
      action,
      client_name: (contact.client as unknown as { name: string })?.name,
      contact_name: `${contact.first_name} ${contact.last_name || ''}`.trim(),
      deal_notes: contact.notes,
      last_interaction: contact.last_contacted || undefined,
      days_since_contact: contact.last_contacted
        ? Math.floor((Date.now() - new Date(contact.last_contacted).getTime()) / 86400000)
        : undefined,
    }

    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/ai-crm-assistant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      setAiResult(data)
    } catch (e) {
      setAiResult({ error: String(e) })
    }
    setAiLoading(false)
  }

  const activityColors: Record<string, string> = {
    call: 'bg-blue-100 text-blue-700',
    email: 'bg-green-100 text-green-700',
    meeting: 'bg-purple-100 text-purple-700',
    note: 'bg-gray-100 text-gray-700',
    task: 'bg-orange-100 text-orange-700',
    whatsapp: 'bg-emerald-100 text-emerald-700',
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Contacts</h2>
          <p className="text-sm text-gray-500 mt-0.5">{contacts.length} contacts</p>
        </div>
        <button onClick={() => setShowAddForm(true)} className="btn-primary">
          <Plus size={16} /> Add Contact
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search contacts by name or email..."
          className="input pl-9"
        />
      </div>

      {/* Add Contact Form */}
      {showAddForm && (
        <div className="card p-5 border-indigo-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">New Contact</h3>
            <button onClick={() => setShowAddForm(false)} className="text-gray-400 hover:text-gray-600">
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">First Name *</label>
              <input value={form.first_name} onChange={e => setForm(f => ({ ...f, first_name: e.target.value }))} className="input" placeholder="Priya" />
            </div>
            <div>
              <label className="label">Last Name</label>
              <input value={form.last_name} onChange={e => setForm(f => ({ ...f, last_name: e.target.value }))} className="input" placeholder="Sharma" />
            </div>
            <div>
              <label className="label">Email</label>
              <input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="input" type="email" placeholder="priya@company.com" />
            </div>
            <div>
              <label className="label">Phone / WhatsApp</label>
              <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} className="input" placeholder="+91 98765 43210" />
            </div>
            <div>
              <label className="label">Job Title</label>
              <input value={form.job_title} onChange={e => setForm(f => ({ ...f, job_title: e.target.value }))} className="input" placeholder="Head of Marketing" />
            </div>
            <div className="flex items-center gap-2 pt-6">
              <input type="checkbox" id="dm" checked={form.is_decision_maker} onChange={e => setForm(f => ({ ...f, is_decision_maker: e.target.checked }))} className="rounded" />
              <label htmlFor="dm" className="text-sm text-gray-700">Decision Maker</label>
            </div>
            <div className="col-span-2">
              <label className="label">Notes</label>
              <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="input resize-none" rows={2} placeholder="Key context about this contact..." />
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <button onClick={saveContact} disabled={saving || !form.first_name} className="btn-primary">
              {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : 'Save Contact'}
            </button>
            <button onClick={() => setShowAddForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Contacts Table */}
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/50">
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Contact</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Company</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Last Contact</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Channels</th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">AI</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center">
                  <Loader2 size={24} className="animate-spin text-gray-300 mx-auto" />
                </td>
              </tr>
            ) : contacts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center">
                  <p className="text-gray-400 text-sm">No contacts found. Add your first contact!</p>
                </td>
              </tr>
            ) : contacts.map(contact => (
              <tr key={contact.id} className="table-row">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                      <span className="text-indigo-700 text-xs font-semibold">
                        {initials(`${contact.first_name} ${contact.last_name || ''}`)}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {contact.first_name} {contact.last_name || ''}
                        {contact.is_decision_maker && (
                          <span className="ml-2 badge bg-amber-100 text-amber-700">DM</span>
                        )}
                      </p>
                      <p className="text-xs text-gray-400">{contact.job_title || '—'}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-sm text-gray-700">
                    {(contact.client as unknown as { name: string })?.name || <span className="text-gray-300">—</span>}
                  </p>
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-sm text-gray-500">{timeAgo(contact.last_contacted)}</p>
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex gap-2">
                    {contact.email && (
                      <a href={`mailto:${contact.email}`} className="text-gray-400 hover:text-blue-500 transition-colors">
                        <Mail size={14} />
                      </a>
                    )}
                    {contact.phone && (
                      <a href={`tel:${contact.phone}`} className="text-gray-400 hover:text-green-500 transition-colors">
                        <Phone size={14} />
                      </a>
                    )}
                    {contact.whatsapp && (
                      <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="text-gray-400 hover:text-emerald-500 transition-colors">
                        <MessageSquare size={14} />
                      </a>
                    )}
                  </div>
                </td>
                <td className="px-5 py-3.5 text-right">
                  <div className="relative inline-block group">
                    <button className="btn-secondary py-1.5 text-xs gap-1.5">
                      <Sparkles size={12} className="text-indigo-500" />
                      AI
                      <ChevronDown size={12} />
                    </button>
                    <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-lg shadow-lg border border-gray-100 z-10 hidden group-hover:block">
                      {([
                        { action: 'next_action' as AIAction, label: 'Next Best Action' },
                        { action: 'draft_followup' as AIAction, label: 'Draft Follow-up' },
                        { action: 'meeting_prep' as AIAction, label: 'Meeting Prep' },
                      ]).map(opt => (
                        <button
                          key={opt.action}
                          onClick={() => runAI(contact, opt.action)}
                          className="block w-full text-left px-3 py-2.5 text-xs text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* AI Result Modal */}
      {(aiLoading || aiResult) && selectedContact && (
        <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-indigo-600" />
                <h3 className="font-semibold text-gray-900">
                  {aiAction === 'next_action' ? 'Next Best Action' :
                   aiAction === 'draft_followup' ? 'Follow-up Draft' : 'Meeting Prep'}
                </h3>
              </div>
              <button onClick={() => { setAiResult(null); setSelectedContact(null) }} className="text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            </div>

            <div className="p-5">
              {aiLoading ? (
                <div className="flex flex-col items-center py-10 gap-3">
                  <Loader2 size={32} className="animate-spin text-indigo-600" />
                  <p className="text-sm text-gray-500">AI is thinking...</p>
                </div>
              ) : aiResult && (
                <div className="space-y-4">
                  {Object.entries(aiResult).filter(([k]) => !['success', 'action', 'usage'].includes(k)).map(([key, value]) => (
                    <div key={key}>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                        {key.replace(/_/g, ' ')}
                      </p>
                      {Array.isArray(value) ? (
                        <ul className="space-y-1">
                          {value.map((item, i) => (
                            <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                              <span className="text-indigo-500 mt-1">•</span> {item}
                            </li>
                          ))}
                        </ul>
                      ) : typeof value === 'object' && value !== null ? (
                        <div className="grid grid-cols-2 gap-2">
                          {Object.entries(value).map(([k, v]) => (
                            <div key={k} className="bg-gray-50 rounded-lg p-2">
                              <p className="text-xs text-gray-500 capitalize">{k}</p>
                              <p className="text-sm font-medium text-gray-800">{v as string}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{String(value)}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
