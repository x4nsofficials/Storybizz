/**
 * RazorpayCheckout.tsx — Drop-in button component for StoryBizz
 *
 * Replaces the Payment Pages redirect link with an embedded Razorpay Standard Checkout popup.
 * Auto-extracts UTM params from URL for Meta ads attribution.
 * Includes loading state, retry logic (max 3), and confirm-before-close.
 *
 * Usage:
 *   <RazorpayCheckout
 *     productKey="bundle_2998"
 *     buttonText="Get Started — ₹2,998"
 *     customerName="John"
 *     customerEmail="john@example.com"
 *     customerPhone="9876543210"
 *   />
 */

import { useState, useCallback, useEffect, useRef } from "react";

// ─── Types ────────────────────────────────────────────────────────

type ProductKey =
  | "bundle_2998"
  | "pr_kickstart"
  | "corporate_pro"
  | "spotlight_ignite"
  | "spotlight_amplify"
  | "spotlight_dominate";

interface RazorpayCheckoutProps {
  productKey: ProductKey;
  buttonText?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  companyName?: string;
  /** Your Supabase Edge Function URL base, e.g. https://ineglvuscaomgvfyplqc.supabase.co/functions/v1 */
  edgeFunctionUrl?: string;
  onSuccess?: (response: RazorpaySuccessResponse) => void;
  onFailure?: (error: RazorpayFailureResponse) => void;
  className?: string;
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  code: string;
  description: string;
  source: string;
  step: string;
  reason: string;
}

interface UTMParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
}

// Razorpay checkout.js types
interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name?: string; email?: string; contact?: string };
  notes: Record<string, string>;
  theme: { color: string };
  modal: { ondismiss: () => void; confirm_close: boolean };
  handler: (response: RazorpaySuccessResponse) => void;
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => { open: () => void };
  }
}

// ─── Constants ────────────────────────────────────────────────────

const PRODUCT_DISPLAY: Record<ProductKey, { name: string; description: string }> = {
  bundle_2998:        { name: "StoryBizz Bundle",    description: "Complete StoryBizz Bundle" },
  pr_kickstart:       { name: "PR Kickstart",        description: "PR Kickstart Package" },
  corporate_pro:      { name: "Corporate Pro",       description: "Corporate Pro Package" },
  spotlight_ignite:   { name: "Spotlight Ignite",    description: "Spotlight Ignite Campaign" },
  spotlight_amplify:  { name: "Spotlight Amplify",   description: "Spotlight Amplify Campaign" },
  spotlight_dominate: { name: "Spotlight Dominate",  description: "Spotlight Dominate Campaign" },
};

const MAX_RETRIES = 3;
const BRAND_COLOR = "#6C2BD9"; // StoryBizz purple — update to match your theme

const DEFAULT_EDGE_URL = "https://ineglvuscaomgvfyplqc.supabase.co/functions/v1";

// ─── Helpers ──────────────────────────────────────────────────────

function getUTMParams(): UTMParams {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const utm: UTMParams = {};
  const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
  for (const key of keys) {
    const value = params.get(key);
    if (value) utm[key] = value;
  }
  return utm;
}

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Razorpay SDK"));
    document.head.appendChild(script);
  });
}

// ─── Component ────────────────────────────────────────────────────

export default function RazorpayCheckout({
  productKey,
  buttonText,
  customerName = "",
  customerEmail = "",
  customerPhone = "",
  companyName = "",
  edgeFunctionUrl = DEFAULT_EDGE_URL,
  onSuccess,
  onFailure,
  className,
}: RazorpayCheckoutProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const retryCount = useRef(0);
  const product = PRODUCT_DISPLAY[productKey];

  // Load Razorpay SDK on mount
  useEffect(() => {
    loadRazorpayScript().catch((err) => {
      console.error("Razorpay SDK load error:", err);
    });
  }, []);

  const initiatePayment = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      await loadRazorpayScript();

      const utmParams = getUTMParams();

      // 1. Create Razorpay order via edge function
      const res = await fetch(`${edgeFunctionUrl}/create-razorpay-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_key: productKey,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          company_name: companyName,
          ...utmParams,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Server error (${res.status})`);
      }

      const orderData = await res.json();

      // 2. Open Razorpay Standard Checkout popup
      const options: RazorpayOptions = {
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "StoryBizz",
        description: product.description,
        order_id: orderData.order_id,
        prefill: {
          name: customerName || undefined,
          email: customerEmail || undefined,
          contact: customerPhone || undefined,
        },
        notes: {
          product_key: productKey,
          ...utmParams,
        },
        theme: { color: BRAND_COLOR },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            setLoading(false);
          },
        },
        handler: (response: RazorpaySuccessResponse) => {
          setLoading(false);
          retryCount.current = 0;
          onSuccess?.(response);
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      console.error("Payment initiation error:", err);

      if (retryCount.current < MAX_RETRIES) {
        retryCount.current += 1;
        setError(`Something went wrong. Retrying... (${retryCount.current}/${MAX_RETRIES})`);
        // Exponential backoff: 1s, 2s, 4s
        const delay = Math.pow(2, retryCount.current - 1) * 1000;
        setTimeout(() => initiatePayment(), delay);
        return;
      }

      setError("Payment could not be initiated. Please try again later.");
      retryCount.current = 0;
      onFailure?.({
        code: "INIT_FAILED",
        description: err.message || "Failed to create order",
        source: "client",
        step: "order_creation",
        reason: "max_retries_exceeded",
      });
      setLoading(false);
    }
  }, [productKey, customerName, customerEmail, customerPhone, companyName, edgeFunctionUrl, onSuccess, onFailure, product]);

  return (
    <div className={className}>
      <button
        onClick={initiatePayment}
        disabled={loading}
        style={{
          backgroundColor: loading ? "#9b8ab8" : BRAND_COLOR,
          color: "#ffffff",
          border: "none",
          borderRadius: "8px",
          padding: "14px 32px",
          fontSize: "16px",
          fontWeight: 600,
          cursor: loading ? "not-allowed" : "pointer",
          transition: "background-color 0.2s ease",
          width: "100%",
          opacity: loading ? 0.8 : 1,
        }}
      >
        {loading ? (
          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" style={{ animation: "spin 1s linear infinite" }}>
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="31 31" strokeLinecap="round" />
            </svg>
            Processing...
          </span>
        ) : (
          buttonText || `Pay Now — ${product.name}`
        )}
      </button>

      {error && (
        <p style={{ color: "#dc2626", fontSize: "14px", marginTop: "8px", textAlign: "center" }}>
          {error}
        </p>
      )}

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
