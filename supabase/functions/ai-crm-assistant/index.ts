/**
 * AI CRM Assistant Agent
 * Analyses client history, suggests next actions, drafts follow-up emails,
 * and provides deal intelligence for the Storybizz sales team.
 */

import Anthropic from 'npm:@anthropic-ai/sdk'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface CRMAssistantRequest {
  action:
    | 'next_action'
    | 'draft_followup'
    | 'deal_analysis'
    | 'client_brief'
    | 'meeting_prep'
    | 'objection_handling'
  // Context
  client_name?: string
  client_industry?: string
  contact_name?: string
  deal_stage?: string
  deal_value?: number
  service_type?: string
  interaction_history?: string[]
  last_interaction?: string
  days_since_contact?: number
  deal_notes?: string
  // For objection handling
  objection?: string
  // For meeting prep
  meeting_type?: string
  meeting_agenda?: string
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body: CRMAssistantRequest = await req.json()
    const { action } = body

    if (!action) {
      return new Response(
        JSON.stringify({ error: 'action is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const anthropic = new Anthropic({
      apiKey: Deno.env.get('ANTHROPIC_API_KEY')!,
    })

    const systemPrompt = `You are an expert CRM intelligence assistant for Storybizz, a PR and brand storytelling agency.
You help the sales, ops, content, and founding teams manage client relationships effectively.

Your role:
- Provide sharp, actionable insights — not generic advice
- Know the PR/content industry inside out
- Understand the Storybizz service portfolio
- Write communication that sounds human, not robotic
- Be concise and direct — busy sales teams need quick answers

Storybizz services: PR campaigns, brand storytelling, thought leadership, content strategy, article writing, media relations, social media, crisis comms, Spotlight packages (₹3L-₹10L), retainers.

Always respond in JSON format as specified for each action type.`

    let userPrompt = ''

    switch (action) {
      case 'next_action':
        userPrompt = `Analyse this client situation and recommend the single best next action:

Client: ${body.client_name || 'Unknown'} (${body.client_industry || 'Unknown industry'})
Contact: ${body.contact_name || 'Unknown'}
Deal Stage: ${body.deal_stage || 'Unknown'}
Deal Value: ${body.deal_value ? `₹${(body.deal_value / 100).toLocaleString('en-IN')}` : 'Unknown'}
Days Since Last Contact: ${body.days_since_contact ?? 'Unknown'}
Last Interaction: ${body.last_interaction || 'None recorded'}
Notes: ${body.deal_notes || 'None'}
${body.interaction_history?.length ? `Recent History:\n${body.interaction_history.slice(-5).map((h, i) => `${i + 1}. ${h}`).join('\n')}` : ''}

Respond in JSON:
{
  "recommended_action": "Specific action title",
  "reasoning": "Why this action now",
  "action_details": "Exactly what to do/say",
  "urgency": "high|medium|low",
  "expected_outcome": "What this should achieve",
  "follow_up_timing": "When to follow up after this action",
  "risk_if_delayed": "What happens if you wait"
}`
        break

      case 'draft_followup':
        userPrompt = `Draft a personalised follow-up message for this client:

Client: ${body.client_name || 'Unknown'} (${body.client_industry || 'Unknown industry'})
Contact: ${body.contact_name || 'Unknown'}
Deal Stage: ${body.deal_stage || 'Unknown'}
Last Interaction: ${body.last_interaction || 'None recorded'}
Days Since Contact: ${body.days_since_contact ?? 'Unknown'}
Context/Notes: ${body.deal_notes || 'None'}

Respond in JSON:
{
  "email_subject": "Subject line",
  "email_body": "Full email body (no placeholder brackets — write actual content)",
  "whatsapp_message": "Short WhatsApp version (under 200 chars)",
  "tone_used": "professional|warm|urgent|casual",
  "key_hook": "What makes this message compelling"
}`
        break

      case 'deal_analysis':
        userPrompt = `Provide a sharp deal intelligence analysis:

Client: ${body.client_name || 'Unknown'} (${body.client_industry || 'Unknown industry'})
Deal Stage: ${body.deal_stage || 'Unknown'}
Deal Value: ${body.deal_value ? `₹${(body.deal_value / 100).toLocaleString('en-IN')}` : 'Unknown'}
Service: ${body.service_type || 'Unknown'}
Notes: ${body.deal_notes || 'None'}
${body.interaction_history?.length ? `Interaction History:\n${body.interaction_history.map((h, i) => `${i + 1}. ${h}`).join('\n')}` : ''}

Respond in JSON:
{
  "health_score": 1-10,
  "health_label": "strong|at_risk|stalled|cold",
  "win_probability": "percentage estimate",
  "key_risks": ["risk 1", "risk 2"],
  "key_opportunities": ["opportunity 1", "opportunity 2"],
  "recommended_strategy": "2-3 sentence strategy",
  "upsell_potential": "What additional services could be pitched",
  "competitive_threats": "What might be working against us",
  "decision_timeline": "Estimated decision timeline"
}`
        break

      case 'client_brief':
        userPrompt = `Create a concise client intelligence brief:

Client: ${body.client_name || 'Unknown'}
Industry: ${body.client_industry || 'Unknown'}
Service Interest: ${body.service_type || 'Unknown'}
Notes: ${body.deal_notes || 'None'}

Respond in JSON:
{
  "industry_context": "What's happening in this industry (PR perspective)",
  "likely_pain_points": ["pain 1", "pain 2", "pain 3"],
  "conversation_starters": ["opener 1", "opener 2"],
  "services_to_pitch": ["primary service", "upsell option"],
  "proof_points_to_mention": ["result 1", "result 2"],
  "questions_to_ask": ["discovery question 1", "question 2", "question 3"],
  "red_flags_to_watch": ["flag 1", "flag 2"]
}`
        break

      case 'meeting_prep':
        userPrompt = `Prepare a meeting brief for the upcoming call:

Client: ${body.client_name || 'Unknown'} (${body.client_industry || 'Unknown industry'})
Contact: ${body.contact_name || 'Unknown'}
Meeting Type: ${body.meeting_type || 'Discovery call'}
Agenda: ${body.meeting_agenda || 'General discussion'}
Deal Stage: ${body.deal_stage || 'Unknown'}
Notes: ${body.deal_notes || 'None'}

Respond in JSON:
{
  "meeting_objective": "What success looks like for this meeting",
  "opening_line": "How to open the meeting powerfully",
  "key_questions": ["question 1", "question 2", "question 3", "question 4"],
  "talking_points": ["point 1", "point 2", "point 3"],
  "stories_to_share": ["relevant case study / proof point"],
  "closing_ask": "What to ask at the end of the meeting",
  "materials_needed": ["material 1", "material 2"],
  "time_allocation": {"intro": "5 min", "discovery": "20 min", "pitch": "15 min", "close": "5 min"}
}`
        break

      case 'objection_handling':
        userPrompt = `Provide a response strategy for this sales objection:

Client: ${body.client_name || 'Unknown'} (${body.client_industry || 'Unknown industry'})
Deal Stage: ${body.deal_stage || 'Unknown'}
Objection: "${body.objection || 'Unknown objection'}"
Context: ${body.deal_notes || 'None'}

Respond in JSON:
{
  "objection_type": "price|timing|authority|trust|competition|need",
  "root_cause": "What's really behind this objection",
  "immediate_response": "What to say right now (conversational, not scripted)",
  "reframe": "How to reframe this as a positive",
  "proof_point": "Specific example or data to share",
  "follow_up_question": "Question to ask after your response",
  "concession_if_needed": "What small concession could break the deadlock",
  "walk_away_signal": "Signs this deal is truly dead"
}`
        break

      default:
        return new Response(
          JSON.stringify({ error: `Unknown action: ${action}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
    }

    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2048,
      messages: [{ role: 'user', content: userPrompt }],
      system: systemPrompt,
    })

    const rawContent = message.content[0].type === 'text' ? message.content[0].text : ''

    let parsed: Record<string, unknown>
    try {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/)
      parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { response: rawContent }
    } catch {
      parsed = { response: rawContent }
    }

    return new Response(
      JSON.stringify({
        success: true,
        action,
        ...parsed,
        usage: {
          input_tokens: message.usage.input_tokens,
          output_tokens: message.usage.output_tokens,
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    const error = err as Error
    console.error('CRM assistant error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
