// ──────────────────────────────────────────────────────────
// Storybizz CRM — TypeScript Types
// ──────────────────────────────────────────────────────────

export type TeamRole = 'sales' | 'ops' | 'content' | 'founding'
export type DealStage = 'lead' | 'qualified' | 'proposal_sent' | 'negotiation' | 'won' | 'lost'
export type DealPriority = 'low' | 'medium' | 'high' | 'urgent'
export type ActivityType = 'call' | 'email' | 'meeting' | 'note' | 'task' | 'whatsapp'
export type ProposalStatus = 'draft' | 'review' | 'sent' | 'accepted' | 'rejected' | 'expired'
export type ArticleStatus = 'draft' | 'review' | 'approved' | 'published'
export type ClientTier = 'prospect' | 'active' | 'vip' | 'churned'
export type ServiceType =
  | 'pr_campaign'
  | 'content_strategy'
  | 'article_writing'
  | 'social_media'
  | 'brand_storytelling'
  | 'media_relations'
  | 'crisis_comms'
  | 'thought_leadership'
  | 'spotlight_package'
  | 'retainer'

export interface TeamMember {
  id: string
  full_name: string
  email: string
  role: TeamRole
  avatar_url: string | null
  phone: string | null
  is_active: boolean
  preferences: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface Client {
  id: string
  name: string
  industry: string | null
  website: string | null
  linkedin_url: string | null
  logo_url: string | null
  description: string | null
  tier: ClientTier
  annual_revenue: number | null
  employee_count: number | null
  city: string | null
  state: string | null
  country: string
  gstin: string | null
  notes: string | null
  tags: string[]
  assigned_to: string | null
  created_by: string | null
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
  // Joined
  assignee?: TeamMember
  contacts?: Contact[]
  deals?: Deal[]
}

export interface Contact {
  id: string
  client_id: string | null
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  whatsapp: string | null
  job_title: string | null
  linkedin_url: string | null
  avatar_url: string | null
  is_primary: boolean
  is_decision_maker: boolean
  notes: string | null
  tags: string[]
  last_contacted: string | null
  assigned_to: string | null
  created_by: string | null
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
  // Joined
  client?: Client
  assignee?: TeamMember
}

export interface Deal {
  id: string
  title: string
  client_id: string | null
  stage: DealStage
  priority: DealPriority
  service_type: ServiceType | null
  value_paise: number
  probability: number
  expected_close: string | null
  closed_at: string | null
  source: string | null
  description: string | null
  requirements: string | null
  budget_notes: string | null
  next_action: string | null
  next_action_due: string | null
  assigned_to: string | null
  created_by: string | null
  tags: string[]
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
  // Joined
  client?: Client
  assignee?: TeamMember
  contacts?: Contact[]
}

export interface Activity {
  id: string
  type: ActivityType
  title: string
  description: string | null
  outcome: string | null
  scheduled_at: string | null
  completed_at: string | null
  is_completed: boolean
  deal_id: string | null
  client_id: string | null
  contact_id: string | null
  created_by: string | null
  assigned_to: string | null
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
  // Joined
  deal?: Deal
  client?: Client
  contact?: Contact
  creator?: TeamMember
}

export interface Proposal {
  id: string
  title: string
  deal_id: string | null
  client_id: string | null
  contact_id: string | null
  status: ProposalStatus
  service_type: ServiceType | null
  ai_brief: string | null
  ai_model: string | null
  content: string
  executive_summary: string | null
  total_value_paise: number | null
  valid_until: string | null
  sent_at: string | null
  viewed_at: string | null
  responded_at: string | null
  version: number
  created_by: string | null
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
  // Joined
  client?: Client
  deal?: Deal
  contact?: Contact
  creator?: TeamMember
}

export interface Article {
  id: string
  title: string
  slug: string | null
  client_id: string | null
  status: ArticleStatus
  ai_brief: string | null
  ai_model: string | null
  topic: string | null
  tone: string | null
  target_audience: string | null
  key_points: string[]
  word_count_target: number
  content: string
  word_count_actual: number | null
  seo_title: string | null
  seo_description: string | null
  seo_keywords: string[]
  created_by: string | null
  reviewed_by: string | null
  published_at: string | null
  published_url: string | null
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
  // Joined
  client?: Client
  creator?: TeamMember
}

// UI helpers
export const DEAL_STAGE_LABELS: Record<DealStage, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  proposal_sent: 'Proposal Sent',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

export const DEAL_STAGE_COLORS: Record<DealStage, string> = {
  lead: 'bg-gray-100 text-gray-700',
  qualified: 'bg-blue-100 text-blue-700',
  proposal_sent: 'bg-purple-100 text-purple-700',
  negotiation: 'bg-yellow-100 text-yellow-700',
  won: 'bg-green-100 text-green-700',
  lost: 'bg-red-100 text-red-700',
}

export const CLIENT_TIER_COLORS: Record<ClientTier, string> = {
  prospect: 'bg-gray-100 text-gray-600',
  active: 'bg-blue-100 text-blue-700',
  vip: 'bg-purple-100 text-purple-700',
  churned: 'bg-red-100 text-red-600',
}

export const SERVICE_LABELS: Record<ServiceType, string> = {
  pr_campaign: 'PR Campaign',
  content_strategy: 'Content Strategy',
  article_writing: 'Article Writing',
  social_media: 'Social Media',
  brand_storytelling: 'Brand Storytelling',
  media_relations: 'Media Relations',
  crisis_comms: 'Crisis Comms',
  thought_leadership: 'Thought Leadership',
  spotlight_package: 'Spotlight Package',
  retainer: 'Monthly Retainer',
}

export const ROLE_LABELS: Record<TeamRole, string> = {
  sales: 'Sales',
  ops: 'Operations',
  content: 'Content',
  founding: 'Founding Team',
}

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  draft: 'Draft',
  review: 'In Review',
  sent: 'Sent',
  accepted: 'Accepted',
  rejected: 'Rejected',
  expired: 'Expired',
}

export const PROPOSAL_STATUS_COLORS: Record<ProposalStatus, string> = {
  draft: 'bg-gray-100 text-gray-600',
  review: 'bg-yellow-100 text-yellow-700',
  sent: 'bg-blue-100 text-blue-700',
  accepted: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-600',
  expired: 'bg-orange-100 text-orange-600',
}

export const ARTICLE_STATUS_LABELS: Record<ArticleStatus, string> = {
  draft: 'Draft',
  review: 'In Review',
  approved: 'Approved',
  published: 'Published',
}

// Format INR from paise
export function formatINR(paise: number | null | undefined): string {
  if (!paise) return '₹0'
  const rupees = paise / 100
  if (rupees >= 100000) return `₹${(rupees / 100000).toFixed(1)}L`
  if (rupees >= 1000) return `₹${(rupees / 1000).toFixed(1)}K`
  return `₹${rupees.toLocaleString('en-IN')}`
}
