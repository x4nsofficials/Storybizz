/**
 * AI Article Writer Agent
 * Generates SEO-optimised articles, blog posts, and thought-leadership content
 * for Storybizz clients using Claude claude-sonnet-4-6.
 */

import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ArticleRequest {
  topic: string
  tone: 'professional' | 'conversational' | 'authoritative' | 'storytelling' | 'educational'
  target_audience: string
  key_points: string[]
  word_count?: number
  seo_keywords?: string[]
  client_name?: string
  client_industry?: string
  article_type?: 'blog_post' | 'thought_leadership' | 'press_release' | 'case_study' | 'explainer'
  client_id?: string
  created_by?: string
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const startTime = Date.now()

  try {
    const body: ArticleRequest = await req.json()

    const {
      topic,
      tone = 'professional',
      target_audience,
      key_points = [],
      word_count = 1200,
      seo_keywords = [],
      client_name,
      client_industry,
      article_type = 'blog_post',
      client_id,
      created_by,
    } = body

    if (!topic || !target_audience) {
      return new Response(
        JSON.stringify({ error: 'topic and target_audience are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const anthropic = new Anthropic({
      apiKey: Deno.env.get('ANTHROPIC_API_KEY')!,
    })

    const articleTypeLabels: Record<string, string> = {
      blog_post: 'Blog Post',
      thought_leadership: 'Thought Leadership Article',
      press_release: 'Press Release',
      case_study: 'Case Study',
      explainer: 'Explainer Article',
    }

    const systemPrompt = `You are an expert content strategist and writer at Storybizz, a premier PR and brand storytelling agency.
You create compelling, authoritative content that positions brands as industry leaders and drives organic traffic.

Your writing principles:
- Hook readers in the first sentence — no fluff openers
- Write with clarity and authority — readers trust you
- Every paragraph earns its place — no filler content
- Include data, examples, and actionable insights
- Optimise naturally for SEO without keyword stuffing
- Match the client's voice and industry context
- Structure content for both human readers and search engines

Output format: Return valid JSON with these exact fields:
{
  "title": "Compelling SEO-optimised title",
  "seo_title": "SEO title (under 60 chars)",
  "seo_description": "Meta description (under 160 chars)",
  "seo_keywords": ["keyword1", "keyword2"],
  "content": "Full article in Markdown",
  "word_count": number,
  "executive_summary": "2-3 sentence summary"
}`

    const userPrompt = `Write a ${articleTypeLabels[article_type]} with the following brief:

Topic: ${topic}
Tone: ${tone}
Target Audience: ${target_audience}
Target Word Count: ~${word_count} words
${client_name ? `Client: ${client_name}` : ''}
${client_industry ? `Industry: ${client_industry}` : ''}
${seo_keywords.length > 0 ? `SEO Keywords to include: ${seo_keywords.join(', ')}` : ''}
${key_points.length > 0 ? `Key Points to cover:\n${key_points.map((p, i) => `${i + 1}. ${p}`).join('\n')}` : ''}

Write the complete article now. Make it engaging, informative, and optimised for the target audience.`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      messages: [{ role: 'user', content: userPrompt }],
      system: systemPrompt,
    })

    const rawContent = message.content[0].type === 'text' ? message.content[0].text : ''

    // Parse JSON response
    let parsed: Record<string, unknown>
    try {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/)
      parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { content: rawContent, title: topic }
    } catch {
      parsed = { content: rawContent, title: topic }
    }

    const duration = Date.now() - startTime

    // Save to database if user info provided
    let articleId: string | null = null
    if (created_by) {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
      )

      const { data: article } = await supabase
        .from('articles')
        .insert({
          title: parsed.title as string || topic,
          client_id: client_id || null,
          status: 'draft',
          ai_brief: topic,
          ai_model: 'claude-sonnet-4-6',
          topic,
          tone,
          target_audience,
          key_points,
          word_count_target: word_count,
          content: parsed.content as string || rawContent,
          word_count_actual: parsed.word_count as number || null,
          seo_title: parsed.seo_title as string || null,
          seo_description: parsed.seo_description as string || null,
          seo_keywords: parsed.seo_keywords as string[] || seo_keywords,
          created_by,
        })
        .select('id')
        .single()

      articleId = article?.id || null

      // Log AI usage
      await supabase.from('ai_generations').insert({
        agent_type: 'article_writer',
        input_tokens: message.usage.input_tokens,
        output_tokens: message.usage.output_tokens,
        model: 'claude-sonnet-4-6',
        duration_ms: duration,
        success: true,
        ref_id: articleId,
        ref_type: 'article',
        created_by,
      })
    }

    return new Response(
      JSON.stringify({
        success: true,
        article_id: articleId,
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
    console.error('Article writer error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
