/**
 * AI Proposal Writer Agent
 * Generates professional, conversion-focused business proposals
 * for Storybizz services using Claude claude-sonnet-4-6.
 */

import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ProposalRequest {
  client_name: string
  client_industry: string
  contact_name?: string
  contact_title?: string
  service_type: string
  requirements: string
  budget_range?: string
  timeline?: string
  key_challenges?: string[]
  goals?: string[]
  client_id?: string
  deal_id?: string
  contact_id?: string
  created_by?: string
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const startTime = Date.now()

  try {
    const body: ProposalRequest = await req.json()

    const {
      client_name,
      client_industry,
      contact_name,
      contact_title,
      service_type,
      requirements,
      budget_range,
      timeline,
      key_challenges = [],
      goals = [],
      client_id,
      deal_id,
      contact_id,
      created_by,
    } = body

    if (!client_name || !service_type || !requirements) {
      return new Response(
        JSON.stringify({ error: 'client_name, service_type, and requirements are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const anthropic = new Anthropic({
      apiKey: Deno.env.get('ANTHROPIC_API_KEY')!,
    })

    const systemPrompt = `You are the Head of Strategy at Storybizz, India's premier PR and brand storytelling agency.
You write proposals that win high-value contracts. Your proposals:

- Open with a powerful executive summary that shows deep client understanding
- Demonstrate clear ROI and measurable outcomes
- Position Storybizz's unique methodology and proven results
- Are specific, not generic — each proposal feels custom-built
- Include clear pricing structure and timeline milestones
- End with a compelling call-to-action
- Use professional but human language — not corporate jargon

Storybizz services include:
- PR Campaigns & Media Relations (coverage in top-tier publications)
- Brand Storytelling & Thought Leadership
- Content Strategy & Article Writing
- Social Media Presence Building
- Crisis Communications
- Spotlight Packages (₹3L, ₹5L, ₹10L tiers)
- Monthly Retainers

Output as JSON:
{
  "title": "Proposal title",
  "executive_summary": "2-3 paragraph summary",
  "content": "Full proposal in Markdown",
  "recommended_package": "Package name",
  "investment_note": "Budget positioning note",
  "next_steps": ["Step 1", "Step 2", "Step 3"]
}`

    const userPrompt = `Create a winning proposal for this client:

CLIENT: ${client_name}
INDUSTRY: ${client_industry}
${contact_name ? `PRIMARY CONTACT: ${contact_name}${contact_title ? `, ${contact_title}` : ''}` : ''}
SERVICE REQUESTED: ${service_type}
${budget_range ? `BUDGET RANGE: ${budget_range}` : ''}
${timeline ? `TIMELINE: ${timeline}` : ''}

CLIENT REQUIREMENTS:
${requirements}

${key_challenges.length > 0 ? `KEY CHALLENGES TO ADDRESS:\n${key_challenges.map((c, i) => `${i + 1}. ${c}`).join('\n')}` : ''}

${goals.length > 0 ? `CLIENT GOALS:\n${goals.map((g, i) => `${i + 1}. ${g}`).join('\n')}` : ''}

Write a compelling, personalised proposal that wins this client. Include:
1. Executive Summary (showing you understand their business deeply)
2. The Challenge & Opportunity (their problem reframed as opportunity)
3. Our Approach (Storybizz's unique methodology)
4. Scope of Work (detailed deliverables)
5. Timeline & Milestones (realistic and specific)
6. Investment (package recommendation with clear value justification)
7. Why Storybizz (2-3 powerful differentiators)
8. Next Steps (clear CTA)

Be specific, confident, and compelling.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 6000,
      messages: [{ role: 'user', content: userPrompt }],
      system: systemPrompt,
    })

    const rawContent = message.content[0].type === 'text' ? message.content[0].text : ''

    let parsed: Record<string, unknown>
    try {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/)
      parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { content: rawContent, title: `Proposal for ${client_name}` }
    } catch {
      parsed = { content: rawContent, title: `Proposal for ${client_name}` }
    }

    const duration = Date.now() - startTime

    // Save to database if user provided
    let proposalId: string | null = null
    if (created_by) {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
      )

      const { data: proposal } = await supabase
        .from('proposals')
        .insert({
          title: parsed.title as string || `Proposal for ${client_name}`,
          deal_id: deal_id || null,
          client_id: client_id || null,
          contact_id: contact_id || null,
          status: 'draft',
          service_type: service_type || null,
          ai_brief: requirements,
          ai_model: 'claude-sonnet-4-6',
          content: parsed.content as string || rawContent,
          executive_summary: parsed.executive_summary as string || null,
          created_by,
        })
        .select('id')
        .single()

      proposalId = proposal?.id || null

      await supabase.from('ai_generations').insert({
        agent_type: 'proposal_writer',
        input_tokens: message.usage.input_tokens,
        output_tokens: message.usage.output_tokens,
        model: 'claude-sonnet-4-6',
        duration_ms: duration,
        success: true,
        ref_id: proposalId,
        ref_type: 'proposal',
        created_by,
      })
    }

    return new Response(
      JSON.stringify({
        success: true,
        proposal_id: proposalId,
        ...parsed,
        usage: {
          input_tokens: message.usage.input_tokens,
          output_tokens: message.usage.output_tokens,
          duration_ms: duration,
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    const error = err as Error
    console.error('Proposal writer error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
