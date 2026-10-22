import express from "express";
import crypto from "crypto";
import Razorpay from "razorpay";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { verifyFirebaseToken, AuthRequest } from "../middleware/auth";
import { getAdminDb } from "../services/firebaseAdmin";

const router = express.Router();

// ── Razorpay Configuration ───────────────────────────────────
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

let razorpay: Razorpay | null = null;
let razorpayInitialized = false;

// Lazy initialization of Razorpay - only when first needed
function getRazorpayInstance(): Razorpay | null {
  if (!razorpayInitialized) {
    const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
    const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      console.warn("[PostAura] ⚠️  RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET not set. Razorpay is disabled, only demo mode upgrades will be available.");
    } else {
      try {
        razorpay = new Razorpay({
          key_id: RAZORPAY_KEY_ID,
          key_secret: RAZORPAY_KEY_SECRET,
        });
      } catch (error) {
        console.error("[PostAura] ❌ Failed to initialize Razorpay:", error);
      }
    }
    razorpayInitialized = true;
  }
  return razorpay;
}

// Plan pricing in paise (1 INR = 100 paise)
const PLAN_PRICING: Record<string, { amount: number; name: string }> = {
  aura_plus:         { amount: 9900,   name: "PostAura Pro" },                     // ₹99/month
  aura_plus_yearly:  { amount: 94800,  name: "PostAura Pro (Yearly)" },            // ₹948/year (₹79/mo)
  aura_teams:        { amount: 99900,  name: "PostAura Creator Teams" },           // ₹999/month
  aura_teams_yearly: { amount: 799000, name: "PostAura Creator Teams (Yearly)" },  // ₹7,990/year (₹665/mo)
};

// ── POST /api/payment/create-order ───────────────────────────
router.post("/create-order", verifyFirebaseToken, async (req: AuthRequest, res) => {
  try {
    const { plan, demo } = req.body;

    // Validate plan
    const planConfig = PLAN_PRICING[plan];
    if (!planConfig) {
      return res.status(400).json({ error: "Invalid plan. Must be 'aura_plus', 'aura_plus_yearly', 'aura_teams', or 'aura_teams_yearly'." });
    }

    // Validate amount >= 100 paise (Razorpay minimum)
    if (planConfig.amount < 100) {
      return res.status(400).json({ error: "Amount must be at least ₹1 (100 paise)." });
    }

    // Demo mode — skip payment, upgrade immediately (only allowed in development or when explicitly enabled)
    if (demo) {
      const isProduction = process.env.NODE_ENV === "production";
      const allowDemoInProd = process.env.ALLOW_DEMO_PAYMENTS === "true";

      if (isProduction && !allowDemoInProd) {
        console.warn(`[SECURITY] Blocked unauthorized demo payment attempt in production for user ${req.user?.uid}`);
        return res.status(403).json({ 
          error: "Demo payments are disabled in production. Please complete checkout with a valid payment method." 
        });
      }

      console.log(`[DEMO] Upgrading user ${req.user?.uid} to ${plan} plan (non-production)`);
      const userRef = getAdminDb().collection("users").doc(req.user!.uid);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days
      await userRef.set({
        isPro: true,
        planType: plan,
        planActivatedAt: FieldValue.serverTimestamp(),
        planExpiresAt: Timestamp.fromDate(expiresAt),
        razorpayPaymentId: "DEMO_PAYMENT_" + Math.random().toString(36).substring(7),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });

      // Dynamically resolve frontend URL using request origin or referer to prevent localhost redirect issues
      const requestOrigin = req.get("origin") || req.get("referer");
      let resolvedFrontendUrl = FRONTEND_URL;
      if (requestOrigin) {
        try {
          const parsed = new URL(requestOrigin);
          resolvedFrontendUrl = parsed.origin;
        } catch {
          // Fallback to FRONTEND_URL if URL parsing fails
        }
      }

      return res.json({ demo: true, redirect_url: `${resolvedFrontendUrl}/payment/success?demo=true` });
    }

    const razorpayInstance = getRazorpayInstance();
    if (!razorpayInstance) {
      return res.status(503).json({
        error: "Payment gateway is not configured. Please use the Demo Upgrade option to proceed.",
      });
    }

    // Create Razorpay order
    const receipt = `pa_${req.user!.uid.substring(0, 8)}_${Date.now()}`;
    const order = await razorpayInstance.orders.create({
      amount: planConfig.amount,
      currency: "INR",
      receipt,
      notes: {
        userId: req.user!.uid,
        userEmail: req.user?.email || "",
        plan,
      },
    });

    console.log(`[Payment] Razorpay order created: ${order.id} for user ${req.user!.uid} (${plan})`);

    res.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
      plan_name: planConfig.name,
    });
  } catch (error: any) {
    console.error("Razorpay order creation failed:", error.message || error);

    // Handle Razorpay auth errors
    if (error.statusCode === 401) {
      return res.status(401).json({ error: "Payment gateway authentication failed." });
    }

    res.status(500).json({ error: "Failed to create payment order. Please try again." });
  }
});

// ── POST /api/payment/verify-payment ─────────────────────────
router.post("/verify-payment", verifyFirebaseToken, async (req: AuthRequest, res) => {
  try {
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature, plan } = req.body;

    // Validate required fields
    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.status(400).json({
        error: "Missing required fields: razorpay_payment_id, razorpay_order_id, razorpay_signature",
      });
    }

    if (!plan || !PLAN_PRICING[plan]) {
      return res.status(400).json({ error: "Invalid or missing plan." });
    }

    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!razorpayKeySecret) {
      return res.status(503).json({
        error: "Payment gateway is not configured. Signature verification is unavailable.",
      });
    }

    // Verify signature using HMAC-SHA256
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", razorpayKeySecret)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      console.error(`[Payment] Signature mismatch for order ${razorpay_order_id}. NOT marking as paid.`);
      return res.status(400).json({ error: "Payment verification failed. Signature mismatch." });
    }

    // Signature valid — upgrade user
    console.log(`[Payment] ✅ Verified payment ${razorpay_payment_id} for user ${req.user!.uid}`);

    const userRef = getAdminDb().collection("users").doc(req.user!.uid);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

    await userRef.set({
      isPro: true,
      planType: plan,
      planActivatedAt: FieldValue.serverTimestamp(),
      planExpiresAt: Timestamp.fromDate(expiresAt),
      razorpayPaymentId: razorpay_payment_id,
      razorpayOrderId: razorpay_order_id,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });

    // Log payment analytics
    try {
      await getAdminDb().collection("analytics").add({
        type: "payment-verified",
        userId: req.user!.uid,
        plan,
        razorpayPaymentId: razorpay_payment_id,
        razorpayOrderId: razorpay_order_id,
        amount: PLAN_PRICING[plan].amount,
        timestamp: FieldValue.serverTimestamp(),
      });
    } catch (e) {
      console.warn("[Payment] Analytics log failed:", e);
    }

    res.json({
      success: true,
      message: "Payment verified and plan activated.",
      plan,
    });
  } catch (error: any) {
    console.error("Payment verification failed:", error.message || error);
    res.status(500).json({ error: "Payment verification failed. Please contact support." });
  }
});

// ── GET /api/payment/status ──────────────────────────────────
router.get("/status", verifyFirebaseToken, async (req: AuthRequest, res) => {
  try {
    const userRef = getAdminDb().collection("users").doc(req.user!.uid);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return res.json({ isPro: false, planType: "free", freeGenerationsUsed: 0 });
    }

    const userData = userDoc.data();
    res.json({
      isPro: userData?.isPro || false,
      planType: userData?.planType || "free",
      freeGenerationsUsed: userData?.freeGenerationsUsed || 0,
      planExpiresAt: userData?.planExpiresAt,
    });
  } catch (error) {
    console.error("Failed to fetch payment status:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
