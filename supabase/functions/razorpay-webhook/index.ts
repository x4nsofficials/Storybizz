// razorpay-webhook — Supabase Edge Function
// Verifies Razorpay webhook signature (HMAC SHA256), then:
//   payment.captured → insert into orders, notify ops, queue upsell
//   payment.failed   → insert into failed_payments for WhatsApp retargeting
//   refund.created   → update order status

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RAZORPAY_WEBHOOK_SECRET = Deno.env.get("RAZORPAY_WEBHOOK_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Products that are bundles — these get queued into upsell_pipeline
const BUNDLE_PRODUCTS = new Set(["bundle_2998"]);

// HMAC SHA256 signature verification
async function verifySignature(payload: string, signature: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(RAZORPAY_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  const computedHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return computedHex === signature;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const signature = req.headers.get("x-razorpay-signature");
  if (!signature) {
    return new Response(JSON.stringify({ error: "Missing signature" }), { status: 401 });
  }

  const rawBody = await req.text();

  // CRITICAL: Verify webhook signature before processing anything
  const isValid = await verifySignature(rawBody, signature);
  if (!isValid) {
    console.error("Invalid webhook signature");
    return new Response(JSON.stringify({ error: "Invalid signature" }), { status: 401 });
  }

  const event = JSON.parse(rawBody);
  const eventType = event.event;
  const payload = event.payload;

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    switch (eventType) {
      case "payment.captured": {
        await handlePaymentCaptured(supabase, payload);
        break;
      }
      case "payment.failed": {
        await handlePaymentFailed(supabase, payload);
        break;
      }
      case "refund.created": {
        await handleRefundCreated(supabase, payload);
        break;
      }
      default: {
        console.log(`Unhandled event type: ${eventType}`);
      }
    }

    // Always return 200 so Razorpay doesn't retry
    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(`Error processing ${eventType}:`, err);
    // Still return 200 — we logged the error, retries won't help
    return new Response(JSON.stringify({ received: true, error: "processing_error" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
});

// ─── payment.captured ─────────────────────────────────────────────
async function handlePaymentCaptured(
  supabase: ReturnType<typeof createClient>,
  payload: any
) {
  const payment = payload.payment.entity;
  const orderId = payment.order_id;
  const notes = payment.notes || {};

  // 1. Update razorpay_orders status
  const { data: rpOrder } = await supabase
    .from("razorpay_orders")
    .update({
      status: "paid",
      razorpay_payment_id: payment.id,
      payment_method: payment.method,
    })
    .eq("razorpay_order_id", orderId)
    .select()
    .single();

  // 2. Insert into existing orders table
  //    Schema: client_id (uuid FK), product_id (uuid FK), amount, status (order_status enum),
  //    payment_method, payment_reference, razorpay_order_id, offer_type, internal_notes
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      amount: payment.amount / 100, // Convert paise to rupees
      status: "payment_received" as any,
      payment_method: payment.method,
      payment_reference: payment.id,
      razorpay_order_id: orderId,
      offer_type: notes.product_key || rpOrder?.product_key || null,
      internal_notes: JSON.stringify({
        customer_name: notes.customer_name || rpOrder?.customer_name,
        customer_email: notes.customer_email || rpOrder?.customer_email,
        customer_phone: notes.customer_phone || rpOrder?.customer_phone,
        company_name: notes.company_name || rpOrder?.company_name,
        product_name: notes.product_name || rpOrder?.product_name,
        utm_source: notes.utm_source,
        utm_campaign: notes.utm_campaign,
        razorpay_fee: payment.fee,
        razorpay_tax: payment.tax,
        captured_at: payment.captured_at,
      }),
    })
    .select()
    .single();

  if (orderError) {
    console.error("Error inserting order:", orderError);
    // Try a minimal insert with only columns guaranteed to exist
    const { data: minOrder } = await supabase
      .from("orders")
      .insert({
        amount: payment.amount / 100,
        payment_reference: payment.id,
        razorpay_order_id: orderId,
      })
      .select()
      .single();
    if (minOrder) {
      console.log("Minimal order insert succeeded:", minOrder.id);
    }
  }

  const insertedOrderId = order?.id;

  // Link back to razorpay_orders
  if (insertedOrderId) {
    await supabase
      .from("razorpay_orders")
      .update({ order_id: insertedOrderId })
      .eq("razorpay_order_id", orderId);
  }

  // 3. Notify ops team via existing notifications table
  await supabase.from("notifications").insert({
    type: "payment_received",
    title: `Payment received: ₹${(payment.amount / 100).toLocaleString("en-IN")}`,
    message: `${notes.customer_name || "Customer"}${notes.company_name ? ` (${notes.company_name})` : ""} purchased ${notes.product_name || "a product"} via ${payment.method}. Razorpay ID: ${payment.id}`,
    status: "unread",
    metadata: {
      razorpay_payment_id: payment.id,
      razorpay_order_id: orderId,
      product_key: notes.product_key,
      amount: payment.amount / 100,
      customer_phone: notes.customer_phone,
    },
  });

  // 4. Queue bundle buyers into upsell_pipeline with 24h delay
  const productKey = notes.product_key || rpOrder?.product_key;
  if (productKey && BUNDLE_PRODUCTS.has(productKey)) {
    const followUpAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await supabase.from("upsell_pipeline").insert({
      customer_name: notes.customer_name || rpOrder?.customer_name,
      customer_email: notes.customer_email || rpOrder?.customer_email,
      customer_phone: notes.customer_phone || rpOrder?.customer_phone,
      source_product: productKey,
      source_order_id: insertedOrderId || null,
      razorpay_payment_id: payment.id,
      status: "pending",
      follow_up_at: followUpAt,
      utm_campaign: notes.utm_campaign || null,
    });
  }

  // 5. Log to payment_events
  await supabase.from("payment_events").insert({
    event_type: "payment.captured",
    razorpay_order_id: orderId,
    razorpay_payment_id: payment.id,
    amount: payment.amount / 100,
    status: "captured",
    payload: payment,
  });

  console.log(`Payment captured: ${payment.id} for order ${orderId}`);
}

// ─── payment.failed ───────────────────────────────────────────────
async function handlePaymentFailed(
  supabase: ReturnType<typeof createClient>,
  payload: any
) {
  const payment = payload.payment.entity;
  const orderId = payment.order_id;
  const notes = payment.notes || {};
  const errorMeta = payment.error_metadata || {};

  // 1. Update razorpay_orders status
  await supabase
    .from("razorpay_orders")
    .update({
      status: "failed",
      razorpay_payment_id: payment.id,
      payment_method: payment.method,
      error_code: payment.error_code,
      error_description: payment.error_description,
    })
    .eq("razorpay_order_id", orderId);

  // 2. Fetch UTM data from the original razorpay_order
  const { data: rpOrder } = await supabase
    .from("razorpay_orders")
    .select("*")
    .eq("razorpay_order_id", orderId)
    .single();

  // 3. Insert into failed_payments for WhatsApp retargeting
  await supabase.from("failed_payments").insert({
    razorpay_order_id: orderId,
    razorpay_payment_id: payment.id,
    customer_name: notes.customer_name || rpOrder?.customer_name,
    customer_email: notes.customer_email || rpOrder?.customer_email,
    customer_phone: notes.customer_phone || rpOrder?.customer_phone,
    company_name: notes.company_name || rpOrder?.company_name,
    product_key: notes.product_key || rpOrder?.product_key || "unknown",
    product_name: notes.product_name || rpOrder?.product_name || "Unknown",
    amount_paise: payment.amount,
    error_code: payment.error_code,
    error_description: payment.error_description,
    payment_method: payment.method,
    utm_source: rpOrder?.utm_source,
    utm_medium: rpOrder?.utm_medium,
    utm_campaign: rpOrder?.utm_campaign,
    metadata: {
      error_source: payment.error_source,
      error_step: payment.error_step,
      error_reason: payment.error_reason,
      error_metadata: errorMeta,
    },
  });

  // 4. Log to payment_events
  await supabase.from("payment_events").insert({
    event_type: "payment.failed",
    razorpay_order_id: orderId,
    razorpay_payment_id: payment.id,
    amount: payment.amount / 100,
    status: "failed",
    payload: payment,
  });

  console.log(`Payment failed: ${payment.id} for order ${orderId}`);
}

// ─── refund.created ───────────────────────────────────────────────
async function handleRefundCreated(
  supabase: ReturnType<typeof createClient>,
  payload: any
) {
  const refund = payload.refund.entity;
  const paymentId = refund.payment_id;

  // 1. Update razorpay_orders status
  await supabase
    .from("razorpay_orders")
    .update({ status: "refunded" })
    .eq("razorpay_payment_id", paymentId);

  // 2. Update existing orders table
  await supabase
    .from("orders")
    .update({ status: "refunded" as any })
    .eq("payment_reference", paymentId);

  // 3. Notify ops team
  await supabase.from("notifications").insert({
    type: "refund_processed",
    title: `Refund processed: ₹${(refund.amount / 100).toLocaleString("en-IN")}`,
    message: `Refund of ₹${(refund.amount / 100).toLocaleString("en-IN")} processed for payment ${paymentId}. Reason: ${refund.notes?.reason || "N/A"}`,
    status: "unread",
    metadata: {
      razorpay_payment_id: paymentId,
      razorpay_refund_id: refund.id,
      amount: refund.amount / 100,
    },
  });

  // 4. Log to payment_events
  await supabase.from("payment_events").insert({
    event_type: "refund.created",
    razorpay_payment_id: paymentId,
    amount: refund.amount / 100,
    status: "refunded",
    payload: refund,
  });

  console.log(`Refund created: ${refund.id} for payment ${paymentId}`);
}
