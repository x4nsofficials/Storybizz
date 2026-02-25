import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { formatDate } from '@/lib/utils'
import Link from 'next/link'
import { ArrowLeft, FileText } from 'lucide-react'

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  review: 'bg-yellow-100 text-yellow-700',
  sent: 'bg-blue-100 text-blue-700',
  accepted: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-600',
  expired: 'bg-orange-100 text-orange-600',
}

export default async function ProposalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: proposal } = await supabase
    .from('proposals')
    .select('*, client:clients(name), deal:deals(title), creator:team_members(full_name)')
    .eq('id', id)
    .single()

  if (!proposal) notFound()

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/proposals" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-gray-900">{proposal.title}</h2>
          <div className="flex items-center gap-3 mt-1">
            <span className={`badge ${STATUS_COLORS[proposal.status]}`}>{proposal.status}</span>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(proposal.client as any)?.name && <span className="text-sm text-gray-400">{(proposal.client as any).name}</span>}
            <span className="text-sm text-gray-400">{formatDate(proposal.created_at, 'long')}</span>
          </div>
        </div>
      </div>

      {proposal.executive_summary && (
        <div className="card p-5 bg-indigo-50 border-indigo-100">
          <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide mb-2">Executive Summary</p>
          <p className="text-sm text-gray-700 leading-relaxed">{proposal.executive_summary}</p>
        </div>
      )}

      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <FileText size={16} className="text-gray-400" />
          <p className="text-sm font-semibold text-gray-700">Full Proposal</p>
        </div>
        <div className="prose prose-sm max-w-none">
          <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 leading-relaxed">
            {proposal.content}
          </pre>
        </div>
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-3 gap-4 text-center">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <div><p className="text-xs text-gray-400">Created by</p><p className="text-sm font-medium text-gray-800">{(proposal.creator as any)?.full_name || '—'}</p></div>
          <div><p className="text-xs text-gray-400">Created</p><p className="text-sm font-medium text-gray-800">{formatDate(proposal.created_at)}</p></div>
          <div><p className="text-xs text-gray-400">Model</p><p className="text-sm font-medium text-gray-800">{proposal.ai_model || 'claude-sonnet-4-6'}</p></div>
        </div>
      </div>
    </div>
  )
}
