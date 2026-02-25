'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ROLE_LABELS } from '@/lib/types'
import type { TeamMember, TeamRole } from '@/lib/types'
import { Loader2, Save, Users, Settings, Sparkles } from 'lucide-react'

const ROLES: TeamRole[] = ['sales', 'ops', 'content', 'founding']

export default function SettingsPage() {
  const supabase = createClient()
  const [profile, setProfile] = useState<TeamMember | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [team, setTeam] = useState<TeamMember[]>([])
  const [stats, setStats] = useState<{ articles: number; proposals: number; tokens: number }>({ articles: 0, proposals: 0, tokens: 0 })

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const [{ data: member }, { data: teamData }, { data: articles }, { data: proposals }, { data: aiData }] = await Promise.all([
        supabase.from('team_members').select('*').eq('id', user.id).single(),
        supabase.from('team_members').select('*').eq('is_active', true).order('role'),
        supabase.from('articles').select('id', { count: 'exact', head: true }),
        supabase.from('proposals').select('id', { count: 'exact', head: true }),
        supabase.from('ai_generations').select('input_tokens, output_tokens'),
      ])

      setProfile(member as TeamMember)
      setTeam((teamData as TeamMember[]) || [])
      const tokens = (aiData || []).reduce((s, g) => s + (g.input_tokens || 0) + (g.output_tokens || 0), 0)
      setStats({ articles: articles?.count ?? 0, proposals: proposals?.count ?? 0, tokens })
      setLoading(false)
    }
    load()
  }, [supabase])

  async function saveProfile() {
    if (!profile) return
    setSaving(true)
    await supabase.from('team_members').update({
      full_name: profile.full_name,
      phone: profile.phone,
    }).eq('id', profile.id)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={32} className="animate-spin text-gray-300" />
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Settings</h2>
        <p className="text-sm text-gray-500 mt-0.5">Manage your profile and team</p>
      </div>

      {/* Profile */}
      <div className="card p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Settings size={16} className="text-gray-500" /> My Profile
        </h3>
        {profile && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 mb-5">
              <div className="w-14 h-14 bg-indigo-100 rounded-2xl flex items-center justify-center">
                <span className="text-indigo-700 text-xl font-bold">
                  {profile.full_name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                </span>
              </div>
              <div>
                <p className="font-semibold text-gray-900">{profile.full_name}</p>
                <p className="text-sm text-gray-400">{profile.email}</p>
                <span className={`badge mt-1 ${profile.role === 'founding' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}`}>
                  {ROLE_LABELS[profile.role]}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Full Name</label>
                <input
                  value={profile.full_name}
                  onChange={e => setProfile(p => p ? { ...p, full_name: e.target.value } : p)}
                  className="input"
                />
              </div>
              <div>
                <label className="label">Phone</label>
                <input
                  value={profile.phone || ''}
                  onChange={e => setProfile(p => p ? { ...p, phone: e.target.value } : p)}
                  className="input"
                  placeholder="+91 98765 43210"
                />
              </div>
              <div>
                <label className="label">Email</label>
                <input value={profile.email} disabled className="input bg-gray-50 text-gray-400" />
              </div>
              <div>
                <label className="label">Role</label>
                <input value={ROLE_LABELS[profile.role]} disabled className="input bg-gray-50 text-gray-400" />
              </div>
            </div>

            <button onClick={saveProfile} disabled={saving} className="btn-primary">
              {saving ? <><Loader2 size={14} className="animate-spin" />Saving...</> :
               saved ? '✓ Saved!' : <><Save size={14} />Save Profile</>}
            </button>
          </div>
        )}
      </div>

      {/* AI Usage Stats */}
      <div className="card p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Sparkles size={16} className="text-indigo-600" /> AI Usage (All Time)
        </h3>
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center bg-gray-50 rounded-xl p-4">
            <p className="text-2xl font-bold text-gray-900">{stats.articles}</p>
            <p className="text-xs text-gray-500 mt-1">Articles Written</p>
          </div>
          <div className="text-center bg-gray-50 rounded-xl p-4">
            <p className="text-2xl font-bold text-gray-900">{stats.proposals}</p>
            <p className="text-xs text-gray-500 mt-1">Proposals Generated</p>
          </div>
          <div className="text-center bg-gray-50 rounded-xl p-4">
            <p className="text-2xl font-bold text-gray-900">
              {stats.tokens > 1000000 ? `${(stats.tokens / 1000000).toFixed(1)}M` :
               stats.tokens > 1000 ? `${(stats.tokens / 1000).toFixed(0)}K` : stats.tokens}
            </p>
            <p className="text-xs text-gray-500 mt-1">AI Tokens Used</p>
          </div>
        </div>
      </div>

      {/* Team */}
      <div className="card p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Users size={16} className="text-gray-500" /> Team ({team.length})
        </h3>
        <div className="space-y-2">
          {team.map(member => (
            <div key={member.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-indigo-100 flex items-center justify-center flex-shrink-0">
                <span className="text-indigo-700 text-xs font-bold">
                  {member.full_name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">{member.full_name}</p>
                <p className="text-xs text-gray-400">{member.email}</p>
              </div>
              <span className={`badge ${member.role === 'founding' ? 'bg-purple-100 text-purple-700' : member.role === 'sales' ? 'bg-blue-100 text-blue-700' : member.role === 'content' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                {ROLE_LABELS[member.role]}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-3">New team members can be added via the Supabase dashboard → Authentication → Users</p>
      </div>

      {/* Env Config Info */}
      <div className="card p-5 bg-gray-50 border-gray-100">
        <h3 className="font-semibold text-gray-700 mb-3">Configuration</h3>
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-gray-500">Supabase Project</span>
            <span className="text-gray-700 font-mono text-xs">ineglvuscaomgvfyplqc</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-500">AI Model (Proposals)</span>
            <span className="text-gray-700 font-mono text-xs">claude-sonnet-4-6</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-500">AI Model (CRM)</span>
            <span className="text-gray-700 font-mono text-xs">claude-haiku-4-5</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-500">Payment Gateway</span>
            <span className="text-gray-700 font-mono text-xs">Razorpay</span>
          </div>
        </div>
      </div>
    </div>
  )
}
