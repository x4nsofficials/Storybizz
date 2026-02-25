-- ============================================================
-- Storybizz AI-CRM Platform — Full Schema
-- ============================================================

-- ─── ENUMS ────────────────────────────────────────────────

CREATE TYPE team_role AS ENUM ('sales', 'ops', 'content', 'founding');
CREATE TYPE deal_stage AS ENUM ('lead', 'qualified', 'proposal_sent', 'negotiation', 'won', 'lost');
CREATE TYPE deal_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE activity_type AS ENUM ('call', 'email', 'meeting', 'note', 'task', 'whatsapp');
CREATE TYPE proposal_status AS ENUM ('draft', 'review', 'sent', 'accepted', 'rejected', 'expired');
CREATE TYPE article_status AS ENUM ('draft', 'review', 'approved', 'published');
CREATE TYPE client_tier AS ENUM ('prospect', 'active', 'vip', 'churned');
CREATE TYPE service_type AS ENUM (
  'pr_campaign', 'content_strategy', 'article_writing', 'social_media',
  'brand_storytelling', 'media_relations', 'crisis_comms', 'thought_leadership',
  'spotlight_package', 'retainer'
);

-- ─── TEAM MEMBERS ─────────────────────────────────────────
-- Extends Supabase auth.users

CREATE TABLE team_members (
  id            uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     text NOT NULL,
  email         text UNIQUE NOT NULL,
  role          team_role NOT NULL DEFAULT 'sales',
  avatar_url    text,
  phone         text,
  is_active     boolean NOT NULL DEFAULT true,
  preferences   jsonb DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ─── CLIENTS (Companies / Orgs) ───────────────────────────

CREATE TABLE clients (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  industry        text,
  website         text,
  linkedin_url    text,
  logo_url        text,
  description     text,
  tier            client_tier NOT NULL DEFAULT 'prospect',
  annual_revenue  bigint,                           -- in INR paise
  employee_count  int,
  city            text,
  state           text,
  country         text DEFAULT 'India',
  gstin           text,
  notes           text,
  tags            text[] DEFAULT '{}',
  assigned_to     uuid REFERENCES team_members(id),
  created_by      uuid REFERENCES team_members(id),
  metadata        jsonb DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_clients_tier         ON clients(tier);
CREATE INDEX idx_clients_assigned_to  ON clients(assigned_to);
CREATE INDEX idx_clients_tags         ON clients USING GIN(tags);
CREATE INDEX idx_clients_name         ON clients(name);

-- ─── CONTACTS (Individuals) ───────────────────────────────

CREATE TABLE contacts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid REFERENCES clients(id) ON DELETE SET NULL,
  first_name      text NOT NULL,
  last_name       text,
  email           text,
  phone           text,
  whatsapp        text,
  job_title       text,
  linkedin_url    text,
  avatar_url      text,
  is_primary      boolean DEFAULT false,            -- primary contact for client
  is_decision_maker boolean DEFAULT false,
  notes           text,
  tags            text[] DEFAULT '{}',
  last_contacted  timestamptz,
  assigned_to     uuid REFERENCES team_members(id),
  created_by      uuid REFERENCES team_members(id),
  metadata        jsonb DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_contacts_client_id   ON contacts(client_id);
CREATE INDEX idx_contacts_email       ON contacts(email);
CREATE INDEX idx_contacts_assigned_to ON contacts(assigned_to);

-- ─── DEALS (Pipeline) ─────────────────────────────────────

CREATE TABLE deals (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title           text NOT NULL,
  client_id       uuid REFERENCES clients(id) ON DELETE CASCADE,
  stage           deal_stage NOT NULL DEFAULT 'lead',
  priority        deal_priority NOT NULL DEFAULT 'medium',
  service_type    service_type,
  value_paise     bigint DEFAULT 0,                 -- deal value in INR paise
  probability     int DEFAULT 25 CHECK (probability BETWEEN 0 AND 100),
  expected_close  date,
  closed_at       timestamptz,
  source          text,                             -- how it came in
  description     text,
  requirements    text,
  budget_notes    text,
  next_action     text,
  next_action_due date,
  assigned_to     uuid REFERENCES team_members(id),
  created_by      uuid REFERENCES team_members(id),
  tags            text[] DEFAULT '{}',
  metadata        jsonb DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_deals_stage        ON deals(stage);
CREATE INDEX idx_deals_client_id    ON deals(client_id);
CREATE INDEX idx_deals_assigned_to  ON deals(assigned_to);
CREATE INDEX idx_deals_close_date   ON deals(expected_close);

-- ─── DEAL ↔ CONTACTS (Many-to-Many) ──────────────────────

CREATE TABLE deal_contacts (
  deal_id     uuid REFERENCES deals(id) ON DELETE CASCADE,
  contact_id  uuid REFERENCES contacts(id) ON DELETE CASCADE,
  role        text,                                 -- e.g. "decision maker", "influencer"
  PRIMARY KEY (deal_id, contact_id)
);

-- ─── ACTIVITIES (All Interactions) ────────────────────────

CREATE TABLE activities (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type          activity_type NOT NULL,
  title         text NOT NULL,
  description   text,
  outcome       text,
  scheduled_at  timestamptz,
  completed_at  timestamptz,
  is_completed  boolean DEFAULT false,
  -- polymorphic relations
  deal_id       uuid REFERENCES deals(id) ON DELETE CASCADE,
  client_id     uuid REFERENCES clients(id) ON DELETE CASCADE,
  contact_id    uuid REFERENCES contacts(id) ON DELETE SET NULL,
  created_by    uuid REFERENCES team_members(id),
  assigned_to   uuid REFERENCES team_members(id),
  metadata      jsonb DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_activities_deal_id    ON activities(deal_id);
CREATE INDEX idx_activities_client_id  ON activities(client_id);
CREATE INDEX idx_activities_assigned_to ON activities(assigned_to);
CREATE INDEX idx_activities_scheduled  ON activities(scheduled_at) WHERE is_completed = false;

-- ─── PROPOSALS (AI-Generated) ─────────────────────────────

CREATE TABLE proposals (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title           text NOT NULL,
  deal_id         uuid REFERENCES deals(id) ON DELETE SET NULL,
  client_id       uuid REFERENCES clients(id) ON DELETE SET NULL,
  contact_id      uuid REFERENCES contacts(id) ON DELETE SET NULL,
  status          proposal_status NOT NULL DEFAULT 'draft',
  service_type    service_type,
  -- AI inputs
  ai_brief        text,                             -- what was asked of the AI
  ai_model        text DEFAULT 'claude-sonnet-4-6',
  -- Content
  content         text NOT NULL,                    -- full markdown proposal
  executive_summary text,
  total_value_paise bigint,
  valid_until     date,
  -- Tracking
  sent_at         timestamptz,
  viewed_at       timestamptz,
  responded_at    timestamptz,
  version         int DEFAULT 1,
  created_by      uuid REFERENCES team_members(id),
  metadata        jsonb DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_proposals_deal_id    ON proposals(deal_id);
CREATE INDEX idx_proposals_client_id  ON proposals(client_id);
CREATE INDEX idx_proposals_status     ON proposals(status);

-- ─── ARTICLES / CONTENT (AI-Generated) ────────────────────

CREATE TABLE articles (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title           text NOT NULL,
  slug            text UNIQUE,
  client_id       uuid REFERENCES clients(id) ON DELETE SET NULL,  -- if for a client
  status          article_status NOT NULL DEFAULT 'draft',
  -- AI inputs
  ai_brief        text,
  ai_model        text DEFAULT 'claude-sonnet-4-6',
  topic           text,
  tone            text,
  target_audience text,
  key_points      text[],
  word_count_target int DEFAULT 1000,
  -- Content
  content         text NOT NULL,
  word_count_actual int,
  seo_title       text,
  seo_description text,
  seo_keywords    text[],
  -- Workflow
  created_by      uuid REFERENCES team_members(id),
  reviewed_by     uuid REFERENCES team_members(id),
  published_at    timestamptz,
  published_url   text,
  metadata        jsonb DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_articles_status     ON articles(status);
CREATE INDEX idx_articles_client_id  ON articles(client_id);
CREATE INDEX idx_articles_created_by ON articles(created_by);

-- ─── AI GENERATIONS LOG ───────────────────────────────────

CREATE TABLE ai_generations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_type    text NOT NULL,                      -- 'article_writer' | 'proposal_writer' | 'crm_assistant'
  input_tokens  int,
  output_tokens int,
  model         text,
  duration_ms   int,
  success       boolean DEFAULT true,
  error_message text,
  ref_id        uuid,                               -- proposal_id or article_id
  ref_type      text,                               -- 'proposal' | 'article'
  created_by    uuid REFERENCES team_members(id),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_gen_agent_type  ON ai_generations(agent_type);
CREATE INDEX idx_ai_gen_created_by  ON ai_generations(created_by);
CREATE INDEX idx_ai_gen_created_at  ON ai_generations(created_at);

-- ─── AUTO-UPDATE TRIGGERS ─────────────────────────────────

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_team_members_updated_at
  BEFORE UPDATE ON team_members
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_clients_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_contacts_updated_at
  BEFORE UPDATE ON contacts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_deals_updated_at
  BEFORE UPDATE ON deals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_activities_updated_at
  BEFORE UPDATE ON activities
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_proposals_updated_at
  BEFORE UPDATE ON proposals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_articles_updated_at
  BEFORE UPDATE ON articles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── ROW LEVEL SECURITY ───────────────────────────────────

ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients      ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts     ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals        ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities   ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals    ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE deal_contacts  ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read all CRM data (team-wide visibility)
CREATE POLICY "auth_read_team_members" ON team_members
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth_read_clients" ON clients
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth_read_contacts" ON contacts
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth_read_deals" ON deals
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth_read_activities" ON activities
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth_read_proposals" ON proposals
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth_read_articles" ON articles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth_read_ai_generations" ON ai_generations
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth_read_deal_contacts" ON deal_contacts
  FOR SELECT TO authenticated USING (true);

-- Authenticated users can write (we manage biz logic in app layer)
CREATE POLICY "auth_write_clients" ON clients
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth_write_contacts" ON contacts
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth_write_deals" ON deals
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth_write_activities" ON activities
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth_write_proposals" ON proposals
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth_write_articles" ON articles
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth_write_ai_generations" ON ai_generations
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth_write_deal_contacts" ON deal_contacts
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth_manage_team_members" ON team_members
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ─── ANALYTICS VIEWS ──────────────────────────────────────

CREATE VIEW pipeline_summary AS
SELECT
  stage,
  COUNT(*) AS deal_count,
  SUM(value_paise) AS total_value_paise,
  AVG(probability) AS avg_probability,
  SUM(value_paise * probability / 100) AS weighted_value_paise
FROM deals
WHERE stage NOT IN ('won', 'lost')
GROUP BY stage
ORDER BY
  CASE stage
    WHEN 'lead'          THEN 1
    WHEN 'qualified'     THEN 2
    WHEN 'proposal_sent' THEN 3
    WHEN 'negotiation'   THEN 4
  END;

CREATE VIEW monthly_revenue AS
SELECT
  date_trunc('month', closed_at) AS month,
  COUNT(*) AS deals_won,
  SUM(value_paise) AS revenue_paise
FROM deals
WHERE stage = 'won' AND closed_at IS NOT NULL
GROUP BY 1
ORDER BY 1 DESC;

CREATE VIEW team_performance AS
SELECT
  tm.full_name,
  tm.role,
  COUNT(d.id) FILTER (WHERE d.stage NOT IN ('won','lost')) AS active_deals,
  COUNT(d.id) FILTER (WHERE d.stage = 'won') AS deals_won,
  SUM(d.value_paise) FILTER (WHERE d.stage = 'won') AS revenue_paise,
  COUNT(a.id) AS total_activities
FROM team_members tm
LEFT JOIN deals d ON d.assigned_to = tm.id
LEFT JOIN activities a ON a.assigned_to = tm.id
GROUP BY tm.id, tm.full_name, tm.role;

-- ─── SEED DATA (Sample team) ──────────────────────────────
-- Actual auth users must be created via Supabase Auth first.
-- This is just schema — seeding done via app onboarding.

COMMENT ON TABLE team_members IS 'Extended profiles for Supabase auth users — sales, ops, content, founding teams';
COMMENT ON TABLE clients IS 'Companies and organizations in the CRM';
COMMENT ON TABLE contacts IS 'Individual people linked to client companies';
COMMENT ON TABLE deals IS 'Sales pipeline opportunities';
COMMENT ON TABLE proposals IS 'AI-generated business proposals';
COMMENT ON TABLE articles IS 'AI-generated content and articles';
COMMENT ON TABLE ai_generations IS 'Audit log of all AI agent usage and token consumption';
