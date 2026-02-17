# StoryBizz — Razorpay Integration Deployment Guide

## Prerequisites
- Supabase CLI installed and linked (`supabase link --project-ref ineglvuscaomgvfyplqc`)
- Razorpay account with API keys

## 1. Set Supabase Secrets (Environment Variables)

Run from the project root:

```bash
supabase secrets set \
  RAZORPAY_KEY_ID="rzp_test_SH9gBm2UfyM2By" \
  RAZORPAY_KEY_SECRET="UL4iAaPbzrlNHK0hG4ziKRdU" \
  RAZORPAY_WEBHOOK_SECRET="<your-webhook-secret-from-razorpay-dashboard>"
```

> **IMPORTANT**: When going live, replace `rzp_test_*` keys with `rzp_live_*` keys.
> Generate the RAZORPAY_WEBHOOK_SECRET in Razorpay Dashboard → Settings → Webhooks.

## 2. Run Database Migration

```bash
supabase db push
```

This creates:
- `razorpay_orders` — tracks every checkout attempt + UTM attribution
- `failed_payments` — for WhatsApp retargeting by Diksha
- `payment_analytics` — view for daily revenue/conversion by campaign

## 3. Deploy Edge Functions

```bash
supabase functions deploy create-razorpay-order --no-verify-jwt
supabase functions deploy razorpay-webhook --no-verify-jwt
```

> Both functions need `--no-verify-jwt` because:
> - `create-razorpay-order` is called from your public landing page (no auth)
> - `razorpay-webhook` is called by Razorpay's servers (no JWT)

## 4. Configure Razorpay Webhook

In [Razorpay Dashboard → Settings → Webhooks](https://dashboard.razorpay.com/app/webhooks):

1. **Webhook URL**: `https://ineglvuscaomgvfyplqc.supabase.co/functions/v1/razorpay-webhook`
2. **Secret**: Copy the secret and set it as `RAZORPAY_WEBHOOK_SECRET` (step 1)
3. **Events to subscribe**:
   - `payment.captured`
   - `payment.failed`
   - `refund.created`
4. **Active**: Enable

## 5. Landing Page Integration

Replace your Payment Pages link with the `RazorpayCheckout` component.

### Option A: In your React/Lovable landing page

```tsx
import RazorpayCheckout from "./components/RazorpayCheckout";

<RazorpayCheckout
  productKey="bundle_2998"
  buttonText="Get Started — ₹2,998"
  customerName={formData.name}
  customerEmail={formData.email}
  customerPhone={formData.phone}
  onSuccess={(res) => {
    // Redirect to thank-you page or show confirmation
    window.location.href = `/thank-you?payment_id=${res.razorpay_payment_id}`;
  }}
  onFailure={(err) => {
    console.error("Payment failed:", err);
  }}
/>
```

### Option B: Vanilla JS (non-React landing page)

```html
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
async function openCheckout(productKey) {
  const params = new URLSearchParams(window.location.search);
  const res = await fetch(
    'https://ineglvuscaomgvfyplqc.supabase.co/functions/v1/create-razorpay-order',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_key: productKey,
        customer_name: document.getElementById('name').value,
        customer_email: document.getElementById('email').value,
        customer_phone: document.getElementById('phone').value,
        utm_source: params.get('utm_source'),
        utm_medium: params.get('utm_medium'),
        utm_campaign: params.get('utm_campaign'),
        utm_content: params.get('utm_content'),
        utm_term: params.get('utm_term'),
      }),
    }
  );
  const order = await res.json();
  const rzp = new Razorpay({
    key: order.key_id,
    amount: order.amount,
    currency: order.currency,
    name: 'StoryBizz',
    description: order.product_name,
    order_id: order.order_id,
    prefill: {
      name: document.getElementById('name').value,
      email: document.getElementById('email').value,
      contact: document.getElementById('phone').value,
    },
    theme: { color: '#6C2BD9' },
    modal: { confirm_close: true },
    handler: function (response) {
      window.location.href = '/thank-you?payment_id=' + response.razorpay_payment_id;
    },
  });
  rzp.open();
}
</script>

<button onclick="openCheckout('bundle_2998')">Get Started — ₹2,998</button>
```

## Product Keys Reference

| Key                  | Product              | Price       |
|----------------------|----------------------|-------------|
| `bundle_2998`        | StoryBizz Bundle     | ₹2,998      |
| `pr_kickstart`       | PR Kickstart         | ₹14,999     |
| `corporate_pro`      | Corporate Pro        | ₹29,999     |
| `spotlight_ignite`   | Spotlight Ignite     | ₹3,00,000   |
| `spotlight_amplify`  | Spotlight Amplify    | ₹5,00,000   |
| `spotlight_dominate` | Spotlight Dominate   | ₹10,00,000  |

## Architecture Overview

```
Landing Page (Lovable)
  ↓ CTA click
  ↓ POST /create-razorpay-order
  ↓   → Creates Razorpay Order (server-side pricing)
  ↓   → Logs to razorpay_orders with UTM
  ↓   → Returns order_id + key
  ↓ Opens Razorpay Checkout popup
  ↓ User pays
  ↓
Razorpay servers
  ↓ Webhook POST /razorpay-webhook
  ↓   → Verifies HMAC SHA256 signature
  ↓   → payment.captured:
  ↓       → Insert into orders table
  ↓       → Notify ops team (notifications)
  ↓       → Queue bundle → upsell_pipeline (24h delay)
  ↓   → payment.failed:
  ↓       → Insert into failed_payments (for Diksha)
  ↓   → refund.created:
  ↓       → Update order status to refunded
```
