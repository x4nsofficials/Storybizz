import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import Link from 'next/link'
import { Plus, PenTool, CheckCircle, Clock, Globe } from 'lucide-react'
import type { ArticleStatus } from '@/lib/types'

const STATUS_COLORS: Record<ArticleStatus, string> = {
  draft: 'bg-gray-100 text-gray-600',
  review: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-blue-100 text-blue-700',
  published: 'bg-green-100 text-green-700',
}

export default async function ContentPage() {
  const supabase = await createClient()

  const { data: articles } = await supabase
    .from('articles')
    .select('*, client:clients(name), creator:team_members(full_name)')
    .order('created_at', { ascending: false })
    .limit(50)

  const stats = {
    total: articles?.length || 0,
    draft: articles?.filter(a => a.status === 'draft').length || 0,
    published: articles?.filter(a => a.status === 'published').length || 0,
    totalWords: articles?.reduce((s, a) => s + (a.word_count_actual || 0), 0) || 0,
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Content Studio</h2>
          <p className="text-sm text-gray-500 mt-0.5">AI-powered article and content creation</p>
        </div>
        <Link href="/dashboard/content/new" className="btn-primary">
          <Plus size={16} /> Write Article
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Articles', value: stats.total, icon: PenTool, color: 'text-gray-600', bg: 'bg-gray-50' },
          { label: 'In Draft', value: stats.draft, icon: Clock, color: 'text-yellow-600', bg: 'bg-yellow-50' },
          { label: 'Published', value: stats.published, icon: Globe, color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'Words Written', value: stats.totalWords > 1000 ? `${(stats.totalWords / 1000).toFixed(1)}K` : stats.totalWords, icon: CheckCircle, color: 'text-purple-600', bg: 'bg-purple-50' },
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

      {/* Articles Table */}
      <div className="card overflow-hidden">
        {articles && articles.length > 0 ? (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Article</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Tone</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Client</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Words</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Created</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((article) => (
                <tr key={article.id} className="table-row">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center flex-shrink-0">
                        <PenTool size={14} className="text-purple-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 max-w-xs truncate">{article.title}</p>
                        {article.target_audience && (
                          <p className="text-xs text-gray-400 truncate">For: {article.target_audience}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-sm text-gray-600 capitalize">{article.tone || '—'}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <p className="text-sm text-gray-600">{(article.client as any)?.name || <span className="text-gray-300">—</span>}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-sm text-gray-600">{article.word_count_actual ? `~${article.word_count_actual}` : '—'}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`badge ${STATUS_COLORS[article.status as ArticleStatus]}`}>
                      {article.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-sm text-gray-500">{formatDate(article.created_at)}</p>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/dashboard/content/${article.id}`}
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
            <PenTool size={40} className="text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400 mb-4">No articles yet</p>
            <Link href="/dashboard/content/new" className="btn-primary inline-flex">
              <Plus size={16} /> Write your first article
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
