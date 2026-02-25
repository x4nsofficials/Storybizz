'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Sparkles, Loader2, Copy, CheckCheck, ArrowLeft, Tag } from 'lucide-react'
import Link from 'next/link'

interface ArticleResult {
  article_id?: string
  title?: string
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
  content?: string
  word_count?: number
  executive_summary?: string
  usage?: { input_tokens: number; output_tokens: number; duration_ms: number }
  error?: string
}

const TONES = ['professional', 'conversational', 'authoritative', 'storytelling', 'educational']
const ARTICLE_TYPES = [
  { value: 'blog_post', label: 'Blog Post' },
  { value: 'thought_leadership', label: 'Thought Leadership' },
  { value: 'press_release', label: 'Press Release' },
  { value: 'case_study', label: 'Case Study' },
  { value: 'explainer', label: 'Explainer' },
]

export default function NewArticlePage() {
  const supabase = createClient()

  const [form, setForm] = useState({
    topic: '',
    tone: 'professional',
    target_audience: '',
    article_type: 'blog_post',
    word_count: '1200',
    seo_keywords: '',
    key_points: '',
    client_name: '',
    client_industry: '',
  })

  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ArticleResult | null>(null)
  const [copied, setCopied] = useState(false)
  const [activeTab, setActiveTab] = useState<'content' | 'seo'>('content')

  async function generate() {
    setLoading(true)
    setResult(null)

    const { data: { session } } = await supabase.auth.getSession()
    const { data: { user } } = await supabase.auth.getUser()
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/ai-article-writer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          topic: form.topic,
          tone: form.tone,
          target_audience: form.target_audience,
          article_type: form.article_type,
          word_count: parseInt(form.word_count),
          seo_keywords: form.seo_keywords.split(',').map(k => k.trim()).filter(Boolean),
          key_points: form.key_points.split('\n').filter(Boolean),
          client_name: form.client_name || undefined,
          client_industry: form.client_industry || undefined,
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

  const isReady = form.topic && form.target_audience

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/content" className="text-gray-400 hover:text-gray-600 transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Sparkles size={20} className="text-purple-600" /> AI Article Writer
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">Generate SEO-optimised articles and thought leadership content</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Form */}
        <div className="space-y-5">
          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <span className="w-6 h-6 bg-purple-600 rounded-full flex items-center justify-center text-white text-xs font-bold">1</span>
              Article Brief
            </h3>

            <div>
              <label className="label">Topic / Title *</label>
              <input
                value={form.topic}
                onChange={e => setForm(f => ({ ...f, topic: e.target.value }))}
                className="input"
                placeholder="Why India's Startups Need a PR Strategy Before Series A"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Article Type</label>
                <select value={form.article_type} onChange={e => setForm(f => ({ ...f, article_type: e.target.value }))} className="input">
                  {ARTICLE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Tone</label>
                <select value={form.tone} onChange={e => setForm(f => ({ ...f, tone: e.target.value }))} className="input">
                  {TONES.map(t => <option key={t} value={t} className="capitalize">{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="label">Target Audience *</label>
              <input
                value={form.target_audience}
                onChange={e => setForm(f => ({ ...f, target_audience: e.target.value }))}
                className="input"
                placeholder="Startup founders raising Series A, CMOs at mid-size companies..."
              />
            </div>

            <div>
              <label className="label">Target Word Count</label>
              <div className="flex gap-2">
                {['600', '1000', '1200', '1500', '2000'].map(w => (
                  <button
                    key={w}
                    onClick={() => setForm(f => ({ ...f, word_count: w }))}
                    className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${form.word_count === w ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <span className="w-6 h-6 bg-purple-600 rounded-full flex items-center justify-center text-white text-xs font-bold">2</span>
              Content Direction
            </h3>

            <div>
              <label className="label">Key Points to Cover (one per line)</label>
              <textarea
                value={form.key_points}
                onChange={e => setForm(f => ({ ...f, key_points: e.target.value }))}
                className="input resize-none"
                rows={4}
                placeholder="Why PR matters before you have the budget&#10;How media coverage affects Series A valuations&#10;The 3 PR mistakes most startups make&#10;A 90-day PR plan for pre-Series A companies"
              />
            </div>

            <div>
              <label className="label">SEO Keywords (comma-separated)</label>
              <input
                value={form.seo_keywords}
                onChange={e => setForm(f => ({ ...f, seo_keywords: e.target.value }))}
                className="input"
                placeholder="startup PR, media coverage, Series A, brand building"
              />
            </div>
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <span className="w-6 h-6 bg-purple-600 rounded-full flex items-center justify-center text-white text-xs font-bold">3</span>
              Client Context (optional)
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Client Name</label>
                <input value={form.client_name} onChange={e => setForm(f => ({ ...f, client_name: e.target.value }))} className="input" placeholder="If for a specific client" />
              </div>
              <div>
                <label className="label">Client Industry</label>
                <input value={form.client_industry} onChange={e => setForm(f => ({ ...f, client_industry: e.target.value }))} className="input" placeholder="FinTech, EdTech..." />
              </div>
            </div>
          </div>

          <button
            onClick={generate}
            disabled={loading || !isReady}
            className="w-full py-3 bg-purple-600 text-white text-base font-medium rounded-xl hover:bg-purple-700 transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <><Loader2 size={18} className="animate-spin" />Writing article...</>
            ) : (
              <><Sparkles size={18} />Generate Article with AI</>
            )}
          </button>
        </div>

        {/* Output */}
        <div className="space-y-4">
          {loading && (
            <div className="card p-10 flex flex-col items-center gap-4">
              <div className="w-16 h-16 bg-purple-50 rounded-2xl flex items-center justify-center">
                <Sparkles size={32} className="text-purple-600 animate-pulse" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-gray-900">Writing your article...</p>
                <p className="text-sm text-gray-400 mt-1">Claude is crafting {form.word_count} words of quality content</p>
              </div>
              <Loader2 size={24} className="animate-spin text-purple-400" />
            </div>
          )}

          {result && !result.error && (
            <>
              {/* Title & SEO */}
              <div className="card p-5 border-purple-100 bg-purple-50/30">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-gray-900 line-clamp-2">{result.title}</h3>
                  <button onClick={copyToClipboard} className="btn-secondary text-xs py-1.5 ml-3 flex-shrink-0">
                    {copied ? <><CheckCheck size={13} className="text-green-500" />Copied</> : <><Copy size={13} />Copy</>}
                  </button>
                </div>

                {result.word_count && (
                  <p className="text-xs text-purple-600 mb-3">~{result.word_count} words written</p>
                )}

                {/* Tab switcher */}
                <div className="flex gap-1 p-1 bg-white rounded-lg border border-purple-100 mb-4">
                  {(['content', 'seo'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${activeTab === tab ? 'bg-purple-600 text-white' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      {tab === 'content' ? 'Article' : 'SEO Details'}
                    </button>
                  ))}
                </div>

                {activeTab === 'seo' && (
                  <div className="space-y-3">
                    {result.seo_title && (
                      <div>
                        <p className="text-xs text-gray-500 font-medium mb-1">SEO Title ({result.seo_title.length} chars)</p>
                        <p className="text-sm text-gray-800 bg-white rounded-lg p-2 border border-purple-100">{result.seo_title}</p>
                      </div>
                    )}
                    {result.seo_description && (
                      <div>
                        <p className="text-xs text-gray-500 font-medium mb-1">Meta Description ({result.seo_description.length} chars)</p>
                        <p className="text-sm text-gray-700 bg-white rounded-lg p-2 border border-purple-100">{result.seo_description}</p>
                      </div>
                    )}
                    {result.seo_keywords && result.seo_keywords.length > 0 && (
                      <div>
                        <p className="text-xs text-gray-500 font-medium mb-2">Keywords</p>
                        <div className="flex flex-wrap gap-1.5">
                          {result.seo_keywords.map((kw, i) => (
                            <span key={i} className="flex items-center gap-1 px-2 py-0.5 bg-white border border-purple-200 rounded-full text-xs text-purple-700">
                              <Tag size={10} /> {kw}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {result.usage && (
                  <div className="mt-3 pt-3 border-t border-purple-100 flex items-center gap-4 text-xs text-gray-400">
                    <span>{result.usage.input_tokens + result.usage.output_tokens} tokens</span>
                    <span>{(result.usage.duration_ms / 1000).toFixed(1)}s</span>
                    <span>claude-sonnet-4-6</span>
                  </div>
                )}
              </div>

              {/* Full Article */}
              {activeTab === 'content' && (
                <div className="card p-5">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Full Article (Markdown)</p>
                  <div className="bg-gray-50 rounded-lg p-4 max-h-[500px] overflow-y-auto">
                    <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono leading-relaxed">
                      {result.content}
                    </pre>
                  </div>
                </div>
              )}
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
              <p className="text-gray-400 font-medium">Your AI-generated article will appear here</p>
              <p className="text-sm text-gray-300 mt-1">Fill the brief and click Generate</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
