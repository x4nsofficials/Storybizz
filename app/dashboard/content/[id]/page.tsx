import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { formatDate } from '@/lib/utils'
import Link from 'next/link'
import { ArrowLeft, PenTool, Tag } from 'lucide-react'

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  review: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-blue-100 text-blue-700',
  published: 'bg-green-100 text-green-700',
}

export default async function ArticleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: article } = await supabase
    .from('articles')
    .select('*, client:clients(name), creator:team_members(full_name)')
    .eq('id', id)
    .single()

  if (!article) notFound()

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/content" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-gray-900">{article.title}</h2>
          <div className="flex items-center gap-3 mt-1">
            <span className={`badge ${STATUS_COLORS[article.status]}`}>{article.status}</span>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(article.client as any)?.name && <span className="text-sm text-gray-400">{(article.client as any).name}</span>}
            <span className="text-sm text-gray-400">{article.word_count_actual ? `~${article.word_count_actual} words` : ''}</span>
          </div>
        </div>
      </div>

      {/* SEO Info */}
      {(article.seo_title || article.seo_description || (article.seo_keywords || []).length > 0) && (
        <div className="card p-5 bg-purple-50 border-purple-100">
          <p className="text-xs font-semibold text-purple-600 uppercase tracking-wide mb-3">SEO Metadata</p>
          <div className="space-y-3">
            {article.seo_title && (
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Title ({article.seo_title.length}/60)</p>
                <p className="text-sm font-medium text-gray-800">{article.seo_title}</p>
              </div>
            )}
            {article.seo_description && (
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Description ({article.seo_description.length}/160)</p>
                <p className="text-sm text-gray-700">{article.seo_description}</p>
              </div>
            )}
            {article.seo_keywords && article.seo_keywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {article.seo_keywords.map((kw: string, i: number) => (
                  <span key={i} className="flex items-center gap-1 px-2 py-0.5 bg-white border border-purple-200 rounded-full text-xs text-purple-700">
                    <Tag size={10} /> {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Article Content */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <PenTool size={16} className="text-gray-400" />
          <p className="text-sm font-semibold text-gray-700">Full Article</p>
        </div>
        <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 leading-relaxed">
          {article.content}
        </pre>
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-4 gap-4 text-center">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <div><p className="text-xs text-gray-400">Created by</p><p className="text-sm font-medium text-gray-800">{(article.creator as any)?.full_name || '—'}</p></div>
          <div><p className="text-xs text-gray-400">Tone</p><p className="text-sm font-medium text-gray-800 capitalize">{article.tone || '—'}</p></div>
          <div><p className="text-xs text-gray-400">Target Audience</p><p className="text-sm font-medium text-gray-800 truncate">{article.target_audience || '—'}</p></div>
          <div><p className="text-xs text-gray-400">Created</p><p className="text-sm font-medium text-gray-800">{formatDate(article.created_at)}</p></div>
        </div>
      </div>
    </div>
  )
}
