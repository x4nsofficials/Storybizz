import { createClient } from '@/lib/supabase/server'
import { PROPOSAL_STATUS_COLORS, PROPOSAL_STATUS_LABELS } from '@/lib/types'
import { formatDate } from '@/lib/utils'
import Link from 'next/link'
import { Plus, FileText, CheckCircle, Clock, Send } from 'lucide-react'
import type { ProposalStatus } from '@/lib/types'

const PROPOSAL_STATUS_LABELS_LOCAL = PROPOSAL_STATUS_LABELS
const PROPOSAL_STATUS_COLORS_LOCAL = PROPOSAL_STATUS_COLORS

export default async function ProposalsPage() {
  const supabase = await createClient()

  const { data: proposals } = await supabase
    .from('proposals')
    .select('*, client:clients(name), deal:deals(title), creator:team_members(full_name)')
    .order('created_at', { ascending: false })
    .limit(50)

  const stats = {
    total: proposals?.length || 0,
    sent: proposals?.filter(p => p.status === 'sent').length || 0,
    accepted: proposals?.filter(p => p.status === 'accepted').length || 0,
    draft: proposals?.filter(p => p.status === 'draft').length || 0,
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Proposals</h2>
          <p className="text-sm text-gray-500 mt-0.5">AI-generated business proposals</p>
        </div>
        <Link href="/dashboard/proposals/new" className="btn-primary">
          <Plus size={16} /> Write Proposal
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total', value: stats.total, icon: FileText, color: 'text-gray-600', bg: 'bg-gray-50' },
          { label: 'Draft', value: stats.draft, icon: Clock, color: 'text-yellow-600', bg: 'bg-yellow-50' },
          { label: 'Sent', value: stats.sent, icon: Send, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Accepted', value: stats.accepted, icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className={`w-9 h-9 ${s.bg} ${s.color} rounded-lg flex items-center justify-center mb-3`}>
              <s.icon size={18} />
            </div>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Proposals Table */}
      <div className="card overflow-hidden">
        {proposals && proposals.length > 0 ? (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Proposal</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Client</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Created</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">By</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {proposals.map((proposal) => (
                <tr key={proposal.id} className="table-row">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center flex-shrink-0">
                        <FileText size={14} className="text-purple-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 max-w-xs truncate">{proposal.title}</p>
                        {proposal.service_type && (
                          <p className="text-xs text-gray-400 capitalize">{proposal.service_type.replace(/_/g, ' ')}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-sm text-gray-700">
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {(proposal.client as any)?.name || <span className="text-gray-300">—</span>}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`badge ${PROPOSAL_STATUS_COLORS_LOCAL[proposal.status as ProposalStatus]}`}>
                      {PROPOSAL_STATUS_LABELS_LOCAL[proposal.status as ProposalStatus]}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-sm text-gray-500">{formatDate(proposal.created_at)}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <p className="text-sm text-gray-500">{(proposal.creator as any)?.full_name || '—'}</p>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/dashboard/proposals/${proposal.id}`}
                      className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="py-16 text-center">
            <FileText size={40} className="text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400 mb-4">No proposals yet</p>
            <Link href="/dashboard/proposals/new" className="btn-primary inline-flex">
              <Plus size={16} /> Write your first proposal
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
