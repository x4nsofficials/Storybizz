-- Add company_name column to razorpay_orders and failed_payments
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS company_name text;
ALTER TABLE failed_payments ADD COLUMN IF NOT EXISTS company_name text;
