// create-razorpay-order — Supabase Edge Function
// Creates a Razorpay Order via their API with server-side pricing (tamper-proof)
// Logs the attempt in razorpay_orders with UTM attribution

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encode as base64Encode } from "https://deno.land/std@0.208.0/encoding/base64.ts";

const RAZORPAY_KEY_ID = Deno.env.get("RAZORPAY_KEY_ID")!;
const RAZORPAY_KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Server-side product pricing — amounts in paise (INR × 100)
const PRODUCTS: Record<string, { name: string; amount: number }> = {
  bundle_2998:       { name: "StoryBizz Bundle",           amount: 299800 },
  pr_kickstart:      { name: "PR Kickstart",               amount: 1499900 },
  corporate_pro:     { name: "Corporate Pro",              amount: 2999900 },
  spotlight_ignite:  { name: "Spotlight Ignite",           amount: 30000000 },
  spotlight_amplify: { name: "Spotlight Amplify",          amount: 50000000 },
  spotlight_dominate:{ name: "Spotlight Dominate",         amount: 100000000 },
  her_story_starter:   { name: "Starter Recognition — Her Story Spotlight",      amount: 176900 },
  her_story_rising:    { name: "Rising Women Kickstart — Her Story Spotlight",   amount: 306700 },
  her_story_authority: { name: "Authority Feature — Her Story Spotlight",        amount: 412900 },
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const {
      product_key,
      customer_name,
      customer_email,
      customer_phone,
      company_name,
      utm_source,
      utm_medium,
      utm_campaign,
      utm_content,
      utm_term,
    } = body;

    // Validate product exists (server-side pricing — client cannot tamper)
    const product = PRODUCTS[product_key];
    if (!product) {
      return new Response(
        JSON.stringify({ error: "Invalid product", valid_keys: Object.keys(PRODUCTS) }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create Razorpay Order via API
    const auth = base64Encode(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`);
    const razorpayPayload = {
      amount: product.amount,
      currency: "INR",
      receipt: `sb_${product_key}_${Date.now()}`,
      notes: {
        product_key,
        product_name: product.name,
        customer_name: customer_name || "",
        customer_email: customer_email || "",
        customer_phone: customer_phone || "",
        company_name: company_name || "",
        ...(utm_source && { utm_source }),
        ...(utm_medium && { utm_medium }),
        ...(utm_campaign && { utm_campaign }),
        ...(utm_content && { utm_content }),
        ...(utm_term && { utm_term }),
      },
    };

    const rpResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(razorpayPayload),
    });

    if (!rpResponse.ok) {
      const rpError = await rpResponse.text();
      console.error("Razorpay API error:", rpError);
      return new Response(
        JSON.stringify({ error: "Failed to create payment order" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rpOrder = await rpResponse.json();

    // Log order attempt in razorpay_orders
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { error: dbError } = await supabase.from("razorpay_orders").insert({
      razorpay_order_id: rpOrder.id,
      product_key,
      product_name: product.name,
      amount_paise: product.amount,
      currency: "INR",
      status: "created",
      customer_name: customer_name || null,
      customer_email: customer_email || null,
      customer_phone: customer_phone || null,
      company_name: company_name || null,
      utm_source: utm_source || null,
      utm_medium: utm_medium || null,
      utm_campaign: utm_campaign || null,
      utm_content: utm_content || null,
      utm_term: utm_term || null,
    });

    if (dbError) {
      console.error("DB insert error:", dbError);
      // Don't fail the checkout — Razorpay order is already created
    }

    return new Response(
      JSON.stringify({
        order_id: rpOrder.id,
        amount: product.amount,
        currency: "INR",
        product_name: product.name,
        key_id: RAZORPAY_KEY_ID,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
