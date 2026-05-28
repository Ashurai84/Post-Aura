import { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { 
  Check, 
  Info, 
  Sparkles, 
  Loader2, 
  AlertCircle, 
  FileText, 
  Zap, 
  TrendingUp, 
  Users, 
  Send, 
  Award, 
  Layers, 
  CheckCircle, 
  Calendar, 
  ShieldAlert, 
  BarChart, 
  ChevronDown, 
  HelpCircle, 
  Lock 
} from "lucide-react";
import { Button } from "./ui/button";
import { auth } from "../firebase";
import { getApiBase } from "../lib/api";

// Declare Razorpay on the window object
declare global {
  interface Window {
    Razorpay: any;
  }
}

// Load Razorpay checkout script dynamically
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function BillingPage() {
  const [isYearly, setIsYearly] = useState(true);
  const [isOrdering, setIsOrdering] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Set initial payment error from location state if present (e.g. limit reached error redirection)
  useEffect(() => {
    if (location.state && (location.state as any).error) {
      setPaymentError((location.state as any).error);
      // Clear the state so it doesn't show again on reload
      navigate(location.pathname, { replace: true });
    }
  }, [location, navigate]);

  // Preload Razorpay script on mount
  useEffect(() => {
    loadRazorpayScript();
  }, []);

  const handleUpgrade = useCallback(async (plan: "aura_plus" | "aura_plus_yearly" | "aura_teams" | "aura_teams_yearly") => {
    setIsOrdering(true);
    setPaymentError(null);
    const apiBase = getApiBase();

    // Track intent analytics (fire-and-forget)
    try {
      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        fetch(`${apiBase}/api/analytics/track-intent`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
          },
          body: JSON.stringify({ plan }),
        }).catch((e) => console.warn("Intent tracking failed:", e));
      }
    } catch (e) {
      console.warn("Analytics call prep failed:", e);
    }

    try {
      const user = auth.currentUser;
      if (!user) throw new Error("User not logged in");

      const token = await user.getIdToken();

      // Step 1: Create order on backend
      const response = await fetch(`${apiBase}/api/payment/create-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({ plan, demo: isDemoMode }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to create payment order");
      }

      const data = await response.json();

      // Demo mode — server returns redirect URL
      if (data.demo && data.redirect_url) {
        window.location.href = data.redirect_url;
        return;
      }

      // Step 2: Load Razorpay checkout script
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error("Failed to load Razorpay checkout. Please check your internet connection.");
      }

      // Step 3: Open Razorpay payment modal
      const options = {
        key: data.key_id,
        amount: data.amount,
        currency: data.currency,
        name: "PostAura",
        description: data.plan_name,
        order_id: data.order_id,
        prefill: {
          email: user.email || "",
          name: user.displayName || "",
        },
        theme: {
          color: "#d4522a",
        },
        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          // Step 4: Verify payment on backend
          try {
            const verifyRes = await fetch(`${apiBase}/api/payment/verify-payment`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${await user.getIdToken()}`,
              },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                plan,
              }),
            });

            if (!verifyRes.ok) {
              const errData = await verifyRes.json().catch(() => ({}));
              throw new Error(errData.error || "Payment verification failed");
            }

            // Payment verified — navigate to success page
            navigate("/payment/success");
          } catch (verifyErr: any) {
            console.error("Payment verification error:", verifyErr);
            setPaymentError(verifyErr.message || "Payment verification failed. Please contact support.");
          } finally {
            setIsOrdering(false);
          }
        },
        modal: {
          ondismiss: function () {
            // User closed the payment modal
            console.log("Payment modal dismissed by user.");
            setIsOrdering(false);
          },
          escape: true,
          animation: true,
        },
        "payment.failed": function (response: any) {
          console.error("Razorpay payment failed:", response.error);
          setPaymentError(
            response.error?.description || "Payment failed. Please try again."
          );
          setIsOrdering(false);
        },
      };

      const rzp = new window.Razorpay(options);

      // Also handle payment failure events
      rzp.on("payment.failed", function (response: any) {
        console.error("Payment failed event:", response.error);
        setPaymentError(
          response.error?.description || "Payment failed. Please try again."
        );
        setIsOrdering(false);
      });

      rzp.open();
    } catch (error: any) {
      console.error("Upgrade error:", error);
      setPaymentError(error.message || "Failed to initiate payment. Please try again.");
      setIsOrdering(false);
    }
  }, [isDemoMode, navigate]);

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50/50 p-8 font-sans">
      <div className="max-w-5xl mx-auto space-y-12 pb-20">
        
        {/* Urgency Alert Banner */}
        <div className="bg-[#d4522a]/5 border border-[#d4522a]/25 rounded-2xl p-3.5 flex items-center justify-center gap-2 text-sm text-[#d4522a] font-medium max-w-2xl mx-auto animate-pulse">
          <Sparkles className="h-4 w-4 shrink-0 text-[#d4522a]" />
          <span>⚡ Early creator pricing active. Prices increase after beta.</span>
        </div>

        <div className="text-center space-y-4">
          <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 md:text-5xl">
            Ready to save time on LinkedIn?
          </h1>
          <div className="flex flex-col items-center gap-2">
            <p className="text-gray-500 text-lg max-w-lg mx-auto">
              Tip: hover your cursor over each feature for more explanations.
            </p>
            {/* Discreet demo toggle */}
            <button 
              onClick={() => setIsDemoMode(!isDemoMode)}
              className={`text-[10px] px-2.5 py-1 rounded-full border font-medium mt-1 transition-all ${
                isDemoMode 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm' 
                  : 'bg-gray-100 text-gray-500 border-gray-200'
              }`}
              title="Toggle Demo Mode (skips payment)"
            >
              Demo: {isDemoMode ? "ON" : "OFF"}
            </button>
          </div>

          {/* Payment error banner */}
          {paymentError && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 max-w-md mx-auto">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{paymentError}</span>
              <button onClick={() => setPaymentError(null)} className="ml-auto text-red-400 hover:text-red-600 text-xs font-medium">
                Dismiss
              </button>
            </div>
          )}
          
          {/* Monthly / Yearly Billing Toggle */}
          <div className="flex flex-col items-center justify-center gap-3 pt-6">
            <div className="relative flex items-center bg-gray-200/60 border border-gray-200 rounded-full p-1 max-w-[280px] w-full shadow-inner">
              {/* Sliding pill container */}
              <div 
                className="absolute top-1 bottom-1 rounded-full bg-white shadow-sm border border-gray-200/50 transition-all duration-300 ease-out"
                style={{
                  left: isYearly ? '50%' : '4px',
                  right: isYearly ? '4px' : '50%',
                  width: 'calc(50% - 4px)'
                }}
              />
              <button 
                onClick={() => setIsYearly(false)}
                className={`w-1/2 py-2 rounded-full text-sm font-semibold z-10 transition-colors duration-200 ${
                  !isYearly ? 'text-gray-900' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Monthly
              </button>
              <button 
                onClick={() => setIsYearly(true)}
                className={`w-1/2 py-2 rounded-full text-sm font-semibold z-10 transition-colors duration-200 ${
                  isYearly ? 'text-gray-900' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                Yearly
              </button>
            </div>
            
            {isYearly && (
              <span className="bg-[#d4522a]/10 text-[#d4522a] text-xs font-bold px-3 py-1 rounded-full border border-[#d4522a]/20 animate-fade-in">
                🔥 Locked-in Pricing (Save up to 40%)
              </span>
            )}
          </div>
        </div>

        {/* Micro Social Proof / Trust Strip */}
        <div className="text-center max-w-xl mx-auto border-y border-gray-200/50 py-3 mt-6">
          <p className="text-xs font-semibold tracking-wider text-gray-400 uppercase">
            Used by creators, founders & students building their audience online
          </p>
        </div>

        {/* 3-Card Pricing Grid */}
        <div className="grid md:grid-cols-3 gap-8 items-stretch pt-4">
          
          {/* Free Plan */}
          <div className="border border-gray-200/80 rounded-3xl p-8 bg-white flex flex-col hover:border-gray-300 hover:scale-[1.02] hover:shadow-md transition-all duration-300 ease-out shadow-sm relative">
            <div className="mb-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-1">Free</h3>
              <p className="text-sm text-gray-400">Start building your LinkedIn presence</p>
            </div>
            
            <div className="mb-8">
              <div className="flex items-end gap-1.5">
                <span className="text-5xl font-extrabold text-gray-900 tracking-tight">₹0</span>
                <span className="text-gray-400 text-sm mb-1">/ month</span>
              </div>
              <p className="text-xs text-gray-400/80 mt-2">ⓘ Free forever</p>
            </div>

            <Button 
              className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 mb-8 rounded-xl h-12 text-sm font-semibold transition-all border border-gray-200"
              onClick={() => navigate("/")}
            >
              Start free
            </Button>
            
            <div className="space-y-4 flex-1">
              <p className="text-xs font-bold text-gray-400 tracking-wider uppercase">Included Features</p>
              <ul className="space-y-3.5">
                {[
                  { text: "3 AI-powered posts/month", icon: <FileText className="h-4.5 w-4.5 text-gray-400 shrink-0" /> },
                  { text: "Basic hook generation", icon: <Zap className="h-4.5 w-4.5 text-gray-400 shrink-0" /> },
                  { text: "Limited inspiration feed", icon: <Sparkles className="h-4.5 w-4.5 text-gray-400 shrink-0" /> },
                  { text: "Basic PostAura Score™", icon: <Award className="h-4.5 w-4.5 text-gray-400 shrink-0" /> },
                  { text: "Community support", icon: <Users className="h-4.5 w-4.5 text-gray-400 shrink-0" /> }
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-[13.5px] text-gray-500 font-medium">
                    {feat.icon}
                    <span>{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-center text-gray-400 mt-6 font-medium">No credit card required</p>
          </div>

          {/* Aura+ Plan (Most Popular / Standard) */}
          <div className="border-2 border-[#d4522a] rounded-3xl p-8 bg-white flex flex-col relative shadow-[0_0_35px_rgba(212,82,42,0.12)] scale-[1.01] hover:scale-[1.03] hover:shadow-[0_0_40px_rgba(212,82,42,0.18)] transition-all duration-300 ease-out">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#d4522a] text-white text-[11px] font-extrabold px-4 py-1.5 rounded-full uppercase tracking-wider flex items-center gap-1 shadow-sm">
              <Sparkles className="h-3 w-3 fill-white" />
              <span>Most Popular</span>
            </div>
            
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-2xl font-bold text-gray-900">Aura+</h3>
                <span className="bg-[#d4522a]/10 text-[#d4522a] text-[10px] font-extrabold px-2 py-0.5 rounded-md border border-[#d4522a]/20">
                  Popular with students
                </span>
              </div>
              <p className="text-sm text-gray-400">Best for students & creators</p>
            </div>
            
            <div className="mb-8">
              <div className="flex items-end gap-1.5">
                <span className="text-5xl font-extrabold text-gray-900 tracking-tight">
                  ₹{isYearly ? "58" : "49"}
                </span>
                <span className="text-gray-400 text-sm mb-1">/ month</span>
                {!isYearly && (
                  <span className="text-gray-400 line-through text-base ml-1.5 mb-1">₹149</span>
                )}
              </div>
              <p className="text-xs text-gray-500 font-semibold mt-2">
                {isYearly 
                  ? "ⓘ Billed annually (₹699/year - Save 40%)" 
                  : "ⓘ Billed monthly (Beta pricing)"}
              </p>
            </div>

            <Button 
              className="w-full bg-[#d4522a] hover:bg-[#b03c18] text-white mb-8 rounded-xl h-12 text-sm font-bold shadow-md hover:shadow-lg transition-all"
              onClick={() => handleUpgrade(isYearly ? "aura_plus_yearly" : "aura_plus")}
              disabled={isOrdering}
            >
              {isOrdering ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : "Upgrade to Aura+"}
            </Button>
            
            <div className="space-y-4 flex-1">
              <p className="text-xs font-bold text-[#d4522a] tracking-wider uppercase">Premium Moat Features</p>
              <ul className="space-y-3.5">
                {[
                  { text: "Up to 1000 AI generations/month", icon: <Sparkles className="h-4.5 w-4.5 text-[#d4522a] shrink-0" /> },
                  { text: "LinkedIn publishing & scheduling", icon: <Send className="h-4.5 w-4.5 text-[#d4522a] shrink-0" /> },
                  { text: "AI PostAura Score™", icon: <Award className="h-4.5 w-4.5 text-[#d4522a] shrink-0 font-extrabold" /> },
                  { text: "Smart trend engine", icon: <TrendingUp className="h-4.5 w-4.5 text-[#d4522a] shrink-0" /> },
                  { text: "Rewrite & hook optimization", icon: <Layers className="h-4.5 w-4.5 text-[#d4522a] shrink-0" /> }
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-[13.5px] text-gray-700 font-semibold">
                    {feat.icon}
                    <span>{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-center text-gray-400 mt-6 font-medium">Cancel anytime • No hidden charges</p>
          </div>

          {/* Aura Teams Plan */}
          <div className="border border-gray-200/80 rounded-3xl p-8 bg-white flex flex-col hover:border-gray-300 hover:scale-[1.02] hover:shadow-md transition-all duration-300 ease-out shadow-sm relative">
            <div className="mb-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-1">Aura Teams</h3>
              <p className="text-sm text-gray-400">Built for startups & creator teams</p>
            </div>
            
            <div className="mb-8">
              <div className="flex items-end gap-1.5">
                <span className="text-5xl font-extrabold text-gray-900 tracking-tight">
                  ₹{isYearly ? "583" : "699"}
                </span>
                <span className="text-gray-400 text-sm mb-1">/ month</span>
              </div>
              <p className="text-xs text-gray-500 font-semibold mt-2">
                {isYearly 
                  ? "ⓘ Billed annually (₹6,999/year - Save 2 months)" 
                  : "ⓘ Billed monthly"}
              </p>
            </div>

            <Button 
              className="w-full bg-[#333333] hover:bg-[#222222] text-white mb-8 rounded-xl h-12 text-sm font-semibold transition-all shadow-sm"
              onClick={() => handleUpgrade(isYearly ? "aura_teams_yearly" : "aura_teams")}
              disabled={isOrdering}
            >
              {isOrdering ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : "Start Aura Teams"}
            </Button>
            
            <div className="space-y-4 flex-1">
              <p className="text-xs font-bold text-gray-400 tracking-wider uppercase">Team Capabilities</p>
              <ul className="space-y-3.5">
                {[
                  { text: "Everything in Aura+", icon: <CheckCircle className="h-4.5 w-4.5 text-gray-600 shrink-0" /> },
                  { text: "Multi-user workspace & collab", icon: <Users className="h-4.5 w-4.5 text-gray-600 shrink-0" /> },
                  { text: "Shared content calendar", icon: <Calendar className="h-4.5 w-4.5 text-gray-600 shrink-0" /> },
                  { text: "Team approval workflows", icon: <ShieldAlert className="h-4.5 w-4.5 text-gray-600 shrink-0" /> },
                  { text: "Team scheduling & analytics", icon: <BarChart className="h-4.5 w-4.5 text-gray-600 shrink-0" /> }
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-[13.5px] text-gray-500 font-medium">
                    {feat.icon}
                    <span>{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-center text-gray-400 mt-6 font-medium">Cancel anytime • No hidden charges</p>
          </div>
        </div>

        {/* Lock-in Guarantee Strip */}
        <div className="bg-gray-100/80 rounded-2xl p-4 flex items-center justify-center gap-2 text-sm text-gray-500 font-semibold max-w-2xl mx-auto shadow-sm border border-gray-200/50">
          <Lock className="h-4 w-4 shrink-0 text-gray-400" />
          <span>🔒 Locked-in Pricing: Subscribe during beta and keep this pricing forever.</span>
        </div>

        {/* Interactive FAQ Section */}
        <div className="mt-24 max-w-3xl mx-auto space-y-6 pt-8 border-t border-gray-200">
          <div className="text-center space-y-2 mb-10">
            <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Frequently Asked Questions</h2>
            <p className="text-gray-400 text-sm">Everything you need to know about our plans and terms.</p>
          </div>
          
          <div className="space-y-4">
            {[
              {
                q: "Can I cancel anytime?",
                a: "Yes. You can cancel your subscription at any time with a single click in your settings panel. You will retain access until the end of your billing cycle."
              },
              {
                q: "Do I need a credit card?",
                a: "No credit card is required for the Free plan. For paid plans, we support UPI, net banking, debit cards, and credit cards."
              },
              {
                q: "Will pricing increase later?",
                a: "No. If you subscribe during our beta period, you lock in this exact pricing forever. Even if our standard pricing increases in the future, your rate will remain unchanged."
              },
              {
                q: "Is LinkedIn publishing included?",
                a: "Yes. Direct LinkedIn scheduling and publishing are fully integrated into both the Aura+ and Aura Teams plans."
              }
            ].map((faq, idx) => (
              <details 
                key={idx} 
                className="group border border-gray-200/70 rounded-2xl bg-white p-5 [&_summary::-webkit-details-marker]:hidden transition-all duration-300"
              >
                <summary className="flex items-center justify-between cursor-pointer focus:outline-none select-none">
                  <h3 className="font-bold text-gray-800 text-base group-hover:text-[#d4522a] transition-colors">
                    {faq.q}
                  </h3>
                  <ChevronDown className="h-4 w-4 text-gray-400 group-open:rotate-180 transition-transform duration-200 shrink-0" />
                </summary>
                <p className="mt-4 text-gray-500 text-[14px] leading-relaxed border-t border-gray-100 pt-4 font-medium">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
