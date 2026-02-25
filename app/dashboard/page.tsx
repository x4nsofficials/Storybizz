import { createClient } from '@/lib/supabase/server'
import { formatINR, DEAL_STAGE_COLORS, DEAL_STAGE_LABELS } from '@/lib/types'
import { formatDate, timeAgo } from '@/lib/utils'
import { TrendingUp, Users, FileText, PenTool, GitBranch, Sparkles, ArrowRight } from 'lucide-react'
import Link from 'next/link'

export default async function DashboardPage() {
  const supabase = await createClient()

  // Parallel data fetching
  const [
    { count: clientCount },
    { count: activeDealsCount },
    { data: deals },
    { data: recentActivities },
    { data: proposals },
    { data: articles },
    { data: aiStats },
  ] = await Promise.all([
    supabase.from('clients').select('*', { count: 'exact', head: true }),
    supabase.from('deals').select('*', { count: 'exact', head: true }).not('stage', 'in', '("won","lost")'),
    supabase.from('deals').select('id, title, stage, value_paise, client:clients(name), assignee:team_members(full_name)').order('created_at', { ascending: false }).limit(5),
    supabase.from('activities').select('id, type, title, created_at, client:clients(name), contact:contacts(first_name, last_name)').order('created_at', { ascending: false }).limit(8),
    supabase.from('proposals').select('*', { count: 'exact', head: true }),
    supabase.from('articles').select('*', { count: 'exact', head: true }),
    supabase.from('ai_generations').select('agent_type, input_tokens, output_tokens').gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()),
  ])

  // Pipeline value
  const { data: pipelineData } = await supabase
    .from('deals')
    .select('value_paise, stage')
    .not('stage', 'in', '("won","lost")')

  const pipelineValue = pipelineData?.reduce((sum, d) => sum + (d.value_paise || 0), 0) || 0

  // Won this month
  const startOfMonth = new Date()
  startOfMonth.setDate(1)
  startOfMonth.setHours(0, 0, 0, 0)
  const { data: wonThisMonth } = await supabase
    .from('deals')
    .select('value_paise')
    .eq('stage', 'won')
    .gte('closed_at', startOfMonth.toISOString())

  const revenueThisMonth = wonThisMonth?.reduce((sum, d) => sum + (d.value_paise || 0), 0) || 0

  // AI tokens used this month
  const totalTokens = aiStats?.reduce((sum, g) => sum + (g.input_tokens || 0) + (g.output_tokens || 0), 0) || 0

  const stats = [
    {
      label: 'Total Clients',
      value: clientCount ?? 0,
      icon: Users,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
      href: '/dashboard/clients',
      sub: 'in database',
    },
    {
      label: 'Active Pipeline',
      value: formatINR(pipelineValue),
      icon: GitBranch,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50',
      href: '/dashboard/pipeline',
      sub: `${activeDealsCount ?? 0} deals`,
    },
    {
      label: 'Revenue This Month',
      value: formatINR(revenueThisMonth),
      icon: TrendingUp,
      color: 'text-green-600',
      bg: 'bg-green-50',
      href: '/dashboard/pipeline',
      sub: 'deals closed',
    },
    {
      label: 'Proposals',
      value: proposals?.count ?? 0,
      icon: FileText,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
      href: '/dashboard/proposals',
      sub: 'AI-generated',
    },
    {
      label: 'Articles Written',
      value: articles?.count ?? 0,
      icon: PenTool,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      href: '/dashboard/content',
      sub: 'this month',
    },
    {
      label: 'AI Tokens Used',
      value: totalTokens > 1000 ? `${(totalTokens / 1000).toFixed(0)}K` : totalTokens,
      icon: Sparkles,
      color: 'text-pink-600',
      bg: 'bg-pink-50',
      href: '/dashboard/content',
      sub: 'last 30 days',
    },
  ]

  const activityIcons: Record<string, string> = {
    call: '📞',
    email: '📧',
    meeting: '🤝',
    note: '📝',
    task: '✅',
    whatsapp: '💬',
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Good morning!</h2>
        <p className="text-gray-500 text-sm mt-0.5">Here&apos;s what&apos;s happening at Storybizz today.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map(stat => (
          <Link key={stat.label} href={stat.href} className="stat-card hover:shadow-md transition-shadow group">
            <div className={`w-9 h-9 ${stat.bg} ${stat.color} rounded-lg flex items-center justify-center mb-3`}>
              <stat.icon size={18} />
            </div>
            <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
            <p className="text-xs text-gray-400 mt-0.5">{stat.sub}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Deals */}
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <h3 className="font-semibold text-gray-900">Recent Deals</h3>
            <Link href="/dashboard/pipeline" className="text-xs text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
              View all <ArrowRight size={12} />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {deals && deals.length > 0 ? deals.map((deal) => (
              <div key={deal.id} className="px-5 py-3.5 flex items-center justify-between hover:bg-gray-50/50 transition-colors">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">{deal.title}</p>
                  <p className="text-xs text-gray-400 truncate">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(deal.client as any)?.name || 'No client'} &bull; {(deal as any).assignee?.full_name || 'Unassigned'}
                  </p>
                </div>
                <div className="flex items-center gap-3 ml-4">
                  <span className={`badge ${DEAL_STAGE_COLORS[deal.stage as keyof typeof DEAL_STAGE_COLORS]}`}>
                    {DEAL_STAGE_LABELS[deal.stage as keyof typeof DEAL_STAGE_LABELS]}
                  </span>
                  <span className="text-sm font-semibold text-gray-900">{formatINR(deal.value_paise)}</span>
                </div>
              </div>
            )) : (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-gray-400">No deals yet</p>
                <Link href="/dashboard/pipeline" className="text-xs text-indigo-600 mt-1 inline-block">
                  Add your first deal
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Activity Feed */}
        <div className="card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <h3 className="font-semibold text-gray-900">Activity Feed</h3>
          </div>
          <div className="divide-y divide-gray-50 max-h-[400px] overflow-y-auto">
            {recentActivities && recentActivities.length > 0 ? recentActivities.map(activity => (
              <div key={activity.id} className="px-4 py-3 flex items-start gap-3">
                <span className="text-base mt-0.5">
                  {activityIcons[activity.type] || '📋'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-gray-800 font-medium truncate">{activity.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(activity.client as any)?.name || (activity.contact as any) ? `${(activity.contact as any)?.first_name} ${(activity.contact as any)?.last_name || ''}`.trim() : 'General'}
                  </p>
                  <p className="text-xs text-gray-300 mt-0.5">{timeAgo(activity.created_at)}</p>
                </div>
              </div>
            )) : (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-gray-400">No activity yet</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick AI Actions */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles size={16} className="text-indigo-600" />
          <h3 className="font-semibold text-gray-900">AI Agents — Quick Actions</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href="/dashboard/proposals/new"
            className="flex items-start gap-3 p-4 rounded-xl border border-indigo-100 bg-indigo-50 hover:bg-indigo-100 transition-colors group"
          >
            <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <FileText size={16} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-indigo-900">Write a Proposal</p>
              <p className="text-xs text-indigo-600 mt-0.5">AI-generated in 30 seconds</p>
            </div>
          </Link>

          <Link
            href="/dashboard/content/new"
            className="flex items-start gap-3 p-4 rounded-xl border border-purple-100 bg-purple-50 hover:bg-purple-100 transition-colors group"
          >
            <div className="w-9 h-9 bg-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <PenTool size={16} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-purple-900">Write an Article</p>
              <p className="text-xs text-purple-600 mt-0.5">SEO-optimised content</p>
            </div>
          </Link>

          <Link
            href="/dashboard/crm"
            className="flex items-start gap-3 p-4 rounded-xl border border-emerald-100 bg-emerald-50 hover:bg-emerald-100 transition-colors group"
          >
            <div className="w-9 h-9 bg-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <Users size={16} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-emerald-900">CRM Assistant</p>
              <p className="text-xs text-emerald-600 mt-0.5">Next action & follow-ups</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}
