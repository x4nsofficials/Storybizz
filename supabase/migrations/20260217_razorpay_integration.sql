-- ============================================================
-- Razorpay Integration Migration
-- ADDITIVE ONLY — does not modify existing tables
-- Adds: razorpay_orders, failed_payments, payment_analytics view
-- References: orders, notifications, upsell_pipeline, payment_events
-- ============================================================

-- 1. razorpay_orders — tracks every checkout attempt + UTM attribution
CREATE TABLE IF NOT EXISTS razorpay_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  razorpay_order_id text UNIQUE NOT NULL,
  product_key text NOT NULL,
  product_name text NOT NULL,
  amount_paise bigint NOT NULL,         -- amount in paise (INR × 100)
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'created', -- created | attempted | paid | failed | refunded
  customer_name text,
  customer_email text,
  customer_phone text,

  -- UTM attribution from Meta ads
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,

  -- Razorpay payment details (filled on capture/failure)
  razorpay_payment_id text,
  razorpay_signature text,
  payment_method text,                  -- card | upi | netbanking | wallet
  error_code text,
  error_description text,

  -- Link to existing orders table (populated after successful payment)
  order_id uuid,

  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Index for webhook lookups
CREATE INDEX IF NOT EXISTS idx_razorpay_orders_rp_order_id ON razorpay_orders (razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_razorpay_orders_status ON razorpay_orders (status);
CREATE INDEX IF NOT EXISTS idx_razorpay_orders_created_at ON razorpay_orders (created_at);
CREATE INDEX IF NOT EXISTS idx_razorpay_orders_utm_campaign ON razorpay_orders (utm_campaign) WHERE utm_campaign IS NOT NULL;

-- 2. failed_payments — for WhatsApp retargeting by Diksha
CREATE TABLE IF NOT EXISTS failed_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  razorpay_order_id text NOT NULL,
  razorpay_payment_id text,
  customer_name text,
  customer_email text,
  customer_phone text,
  product_key text NOT NULL,
  product_name text NOT NULL,
  amount_paise bigint NOT NULL,
  error_code text,
  error_description text,
  payment_method text,

  -- UTM for campaign attribution
  utm_source text,
  utm_medium text,
  utm_campaign text,

  -- Retargeting workflow
  retarget_status text NOT NULL DEFAULT 'pending', -- pending | contacted | converted | abandoned
  retarget_notes text,
  contacted_at timestamptz,

  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_failed_payments_retarget ON failed_payments (retarget_status) WHERE retarget_status = 'pending';
CREATE INDEX IF NOT EXISTS idx_failed_payments_phone ON failed_payments (customer_phone) WHERE customer_phone IS NOT NULL;

-- 3. payment_analytics — daily revenue/conversion by campaign
CREATE OR REPLACE VIEW payment_analytics AS
SELECT
  date_trunc('day', ro.created_at)::date AS day,
  ro.product_key,
  ro.product_name,
  COALESCE(ro.utm_source, 'direct') AS utm_source,
  COALESCE(ro.utm_medium, 'none') AS utm_medium,
  COALESCE(ro.utm_campaign, 'none') AS utm_campaign,
  COUNT(*) AS total_attempts,
  COUNT(*) FILTER (WHERE ro.status = 'paid') AS successful_payments,
  COUNT(*) FILTER (WHERE ro.status = 'failed') AS failed_payments_count,
  COALESCE(SUM(ro.amount_paise) FILTER (WHERE ro.status = 'paid'), 0) AS revenue_paise,
  ROUND(
    COUNT(*) FILTER (WHERE ro.status = 'paid')::numeric /
    NULLIF(COUNT(*), 0) * 100, 2
  ) AS conversion_rate_pct
FROM razorpay_orders ro
GROUP BY 1, 2, 3, 4, 5, 6
ORDER BY 1 DESC, revenue_paise DESC;

-- 4. Auto-update updated_at on razorpay_orders
CREATE OR REPLACE FUNCTION update_razorpay_orders_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_razorpay_orders_updated_at ON razorpay_orders;
CREATE TRIGGER trg_razorpay_orders_updated_at
  BEFORE UPDATE ON razorpay_orders
  FOR EACH ROW EXECUTE FUNCTION update_razorpay_orders_updated_at();

-- 5. RLS policies — edge functions use service_role key so they bypass RLS,
--    but we enable it for safety on direct client access
ALTER TABLE razorpay_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE failed_payments ENABLE ROW LEVEL SECURITY;

-- Allow service_role full access (edge functions)
CREATE POLICY "service_role_all_razorpay_orders" ON razorpay_orders
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "service_role_all_failed_payments" ON failed_payments
  FOR ALL USING (auth.role() = 'service_role');
