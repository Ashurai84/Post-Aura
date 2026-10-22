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
  ChevronDown, 
  Lock,
  Building2,
  X,
  FileCheck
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

const TEAM_TIERS = [
  { name: "Starter Team", members: "3 Users", monthlyPrice: 999, yearlyPrice: 799, yearlyTotal: 9588, planCode: "aura_teams" },
  { name: "Growth Team", members: "10 Users", monthlyPrice: 1999, yearlyPrice: 1599, yearlyTotal: 19188, planCode: "aura_teams_growth" },
  { name: "Agency Pro", members: "25 Users", monthlyPrice: 3499, yearlyPrice: 2799, yearlyTotal: 33588, planCode: "aura_teams_agency" },
  { name: "Agency Enterprise", members: "Unlimited Users", monthlyPrice: 4999, yearlyPrice: 3999, yearlyTotal: 47988, planCode: "aura_teams_enterprise" },
];

export function BillingPage() {
  const [isYearly, setIsYearly] = useState(true);
  const [isOrdering, setIsOrdering] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  
  // Interactive UI states
  const [teamSizeIndex, setTeamSizeIndex] = useState(0);
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactFormSubmitted, setContactFormSubmitted] = useState(false);
  const [contactEmail, setContactEmail] = useState("");
  const [contactCompany, setContactCompany] = useState("");
  const [contactType, setContactType] = useState<"agency" | "enterprise" | null>(null);
  
  // Add-on report state
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<{ name: string; price: number } | null>(null);
  const [reportFormSubmitted, setReportFormSubmitted] = useState(false);
  const [reportEmail, setReportEmail] = useState("");
  const [reportLinkedIn, setReportLinkedIn] = useState("");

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

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail) return;
    setContactFormSubmitted(true);
    setTimeout(() => {
      setShowContactModal(false);
      setContactFormSubmitted(false);
      setContactEmail("");
      setContactCompany("");
    }, 2500);
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportEmail) return;
    setReportFormSubmitted(true);
    setTimeout(() => {
      setShowReportModal(false);
      setReportFormSubmitted(false);
      setReportEmail("");
      setReportLinkedIn("");
    }, 2500);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--pa-bg-base)] text-[var(--pa-text-primary)] p-8 font-sans relative">
      
      {/* Decorative top lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-72 bg-gradient-to-b from-[var(--pa-accent)]/5 via-orange-500/[0.02] to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-5xl mx-auto space-y-12 pb-20 relative z-10">
        
        {/* Urgency Alert Banner */}
        <div className="bg-[var(--pa-accent-subtle)] border border-[var(--pa-accent-border)] rounded-md p-2.5 flex items-center justify-center gap-2 text-xs md:text-sm text-[var(--pa-accent)] font-semibold max-w-xl mx-auto shadow-sm backdrop-blur-xs">
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--pa-accent)]" />
          <span>⚡ Premium launch rates active. Lock in early-adopter pricing today.</span>
        </div>

        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--pa-accent-subtle)] border border-[var(--pa-accent-border)] text-xs font-bold text-[var(--pa-accent)] uppercase tracking-wider">
            Simple, Transparent Pricing
          </div>
          <h1 className="text-4xl font-heading italic tracking-tight text-[var(--pa-text-primary)] md:text-5xl">
            Supercharge Your LinkedIn Audience
          </h1>
          <div className="flex flex-col items-center gap-2">
            <p className="text-[var(--pa-text-secondary)] text-lg max-w-xl mx-auto font-light">
              Start creating with our free plan or upgrade to unlock unlimited power and scheduling.
            </p>
            {/* Discreet demo toggle */}
            <button 
              onClick={() => setIsDemoMode(!isDemoMode)}
              className={`text-[10px] px-2.5 py-1 rounded-md border font-mono font-medium mt-2 transition-all cursor-pointer ${
                isDemoMode 
                  ? 'bg-emerald-950/40 text-emerald-400 border-emerald-900/60 hover:bg-emerald-900/40' 
                  : 'bg-[var(--pa-bg-sunken)] text-[var(--pa-text-secondary)] border-[var(--pa-border)] hover:bg-[var(--pa-bg-overlay)]'
              }`}
              title="Toggle Demo Mode (skips Razorpay checkout)"
            >
              Payment Checkout: {isDemoMode ? "DEMO MODE (Skip)" : "RAZORPAY GATEWAY (Live)"}
            </button>
          </div>

          {/* Payment error banner */}
          {paymentError && (
            <div className="flex items-center gap-2 bg-[rgba(163,45,45,0.08)] border border border-[rgba(163,45,45,0.2)] rounded-md px-4 py-3 text-sm text-[var(--pa-error)] max-w-md mx-auto shadow-sm animate-in slide-in-from-top-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{paymentError}</span>
              <button onClick={() => setPaymentError(null)} className="ml-auto text-[var(--pa-error)] hover:opacity-85 text-xs font-semibold bg-transparent border-none cursor-pointer">
                Dismiss
              </button>
            </div>
          )}
          
          {/* Monthly / Yearly Billing Toggle */}
          <div className="flex flex-col items-center justify-center gap-3 pt-4">
            <div className="relative flex items-center bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] rounded-full p-1 max-w-[280px] w-full shadow-inner">
              {/* Sliding pill container */}
              <div 
                className="absolute top-1 bottom-1 rounded-full bg-[var(--pa-bg-overlay)] shadow-sm border border-[var(--pa-border-strong)] transition-all duration-300 ease-out"
                style={{
                  left: isYearly ? '50%' : '4px',
                  right: isYearly ? '4px' : '50%',
                  width: 'calc(50% - 4px)'
                }}
              />
              <button 
                onClick={() => setIsYearly(false)}
                className={`w-1/2 py-2 rounded-full text-sm font-semibold z-10 transition-colors duration-200 cursor-pointer border-none bg-transparent ${
                  !isYearly ? 'text-[var(--pa-text-primary)] font-bold' : 'text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)]'
                }`}
              >
                Monthly
              </button>
              <button 
                onClick={() => setIsYearly(true)}
                className={`w-1/2 py-2 rounded-full text-sm font-semibold z-10 transition-colors duration-200 cursor-pointer border-none bg-transparent ${
                  isYearly ? 'text-[var(--pa-text-primary)] font-bold' : 'text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)]'
                }`}
              >
                Yearly
              </button>
            </div>
            
            {isYearly && (
              <span className="bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)] text-xs font-bold px-3.5 py-1 rounded-md border border-[var(--pa-accent-border)] shadow-sm">
                🔥 Save 20% with Annual Billing
              </span>
            )}
          </div>
        </div>

        {/* Micro Social Proof / Trust Strip */}
        <div className="text-center max-w-xl mx-auto border-y border-[var(--pa-border)] py-3 mt-6">
          <p className="font-mono text-[9px] tracking-wider text-[var(--pa-text-secondary)] uppercase">
            Used by creators, founders & teams building their brand authority
          </p>
        </div>

        {/* 3-Card Pricing Grid */}
        <div className="grid md:grid-cols-3 gap-8 items-stretch pt-4">
          
          {/* Free Plan */}
          <div className="border border-[var(--pa-border)] rounded-md p-8 bg-[var(--pa-bg-raised)] flex flex-col hover:border-[var(--pa-border-strong)] hover:translate-y-[-1px] transition-all duration-300 shadow-sm relative">
            <div className="mb-6">
              <h3 className="text-2xl font-bold text-[var(--pa-text-primary)] mb-1">Free</h3>
              <p className="text-sm text-[var(--pa-text-secondary)] font-light">Start building your LinkedIn presence</p>
            </div>
            
            <div className="mb-8">
              <div className="flex items-end gap-1.5">
                <span className="text-5xl font-heading italic text-[var(--pa-text-primary)] tracking-tight">₹0</span>
                <span className="text-[var(--pa-text-secondary)] text-sm mb-1">/ month</span>
              </div>
              <p className="text-xs text-[var(--pa-text-tertiary)] mt-2">ⓘ Free forever</p>
            </div>

            <Button 
              className="w-full bg-[var(--pa-bg-sunken)] hover:bg-[var(--pa-bg-overlay)] text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)] border border-[var(--pa-border-strong)] mb-8 rounded-md h-12 text-sm font-semibold transition-all shadow-sm cursor-pointer"
              onClick={() => navigate("/")}
            >
              Start Free
            </Button>
            
            <div className="space-y-4 flex-1">
              <p className="font-mono text-[10px] tracking-wider text-[var(--pa-text-secondary)] uppercase">Included Features</p>
              <ul className="space-y-3.5">
                {[
                  { text: "Limited generations / month", icon: <FileText className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> },
                  { text: "Basic hook generation", icon: <Zap className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> },
                  { text: "Standard inspiration feed", icon: <Sparkles className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> },
                  { text: "Community email support", icon: <Users className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> }
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-[13.5px] text-[var(--pa-text-secondary)] font-medium">
                    {feat.icon}
                    <span>{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-center text-[var(--pa-text-tertiary)] mt-6 font-medium">No credit card required</p>
          </div>

          {/* Pro Plan (Best Value / Highly Styled) */}
          <div className="border-2 border-[var(--pa-accent)] rounded-lg p-8 bg-[var(--pa-bg-raised)] flex flex-col relative shadow-[0_0_35px_var(--pa-accent-glow)] md:-translate-y-2 hover:scale-[1.02] hover:shadow-[0_0_45px_var(--pa-accent-glow)] transition-all duration-300">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-500 to-[var(--pa-accent)] text-white text-[10px] font-bold px-4 py-1.5 rounded-md uppercase tracking-wider flex items-center gap-1 shadow-sm">
              <Sparkles className="h-3 w-3 fill-white" />
              <span>Recommended</span>
            </div>
            
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-2xl font-bold text-[var(--pa-text-primary)]">Pro</h3>
                <span className="bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)] text-[10px] font-bold px-2 py-0.5 rounded-md border border-[var(--pa-accent-border)]">
                  Best Value
                </span>
              </div>
              <p className="text-sm text-[var(--pa-text-secondary)] font-light">Best for professional creators & founders</p>
            </div>
            
            <div className="mb-8">
              <div className="flex items-end gap-1.5">
                <span className="text-5xl font-heading italic text-[var(--pa-text-primary)] tracking-tight">
                  ₹{isYearly ? "79" : "99"}
                </span>
                <span className="text-[var(--pa-text-secondary)] text-sm mb-1">/ month</span>
                {!isYearly && (
                  <span className="text-[var(--pa-text-secondary)] line-through text-base ml-1.5 mb-1">₹199</span>
                )}
              </div>
              <p className="text-xs text-[var(--pa-accent)] font-bold mt-2">
                {isYearly 
                  ? "ⓘ Billed annually (₹948/year - Save 20%)" 
                  : "ⓘ Billed monthly"}
              </p>
            </div>

            <Button 
              className="w-full bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white mb-8 rounded-md h-12 text-sm font-bold shadow-md transition-all cursor-pointer border-none"
              onClick={() => handleUpgrade(isYearly ? "aura_plus_yearly" : "aura_plus")}
              disabled={isOrdering}
            >
              {isOrdering ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : "Upgrade to Pro"}
            </Button>
            
            <div className="space-y-4 flex-1">
              <p className="font-mono text-[10px] tracking-wider text-[var(--pa-accent)] uppercase">Pro Features</p>
              <ul className="space-y-3.5">
                {[
                  { text: "Unlimited AI content generation", icon: <Sparkles className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" /> },
                  { text: "LinkedIn direct publishing & scheduling", icon: <Send className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" /> },
                  { text: "AI scoring & post audits", icon: <Award className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" /> },
                  { text: "Personalized creator memory", icon: <Layers className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" /> },
                  { text: "Real-time trends tracker", icon: <TrendingUp className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" /> },
                  { text: "Priority chat support", icon: <CheckCircle className="h-4.5 w-4.5 text-[var(--pa-accent)] shrink-0" /> }
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-[13.5px] text-[var(--pa-text-primary)] font-semibold">
                    {feat.icon}
                    <span>{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-center text-[var(--pa-text-tertiary)] mt-6 font-medium">Cancel anytime • No hidden fees</p>
          </div>

          {/* Creator Teams Plan (Interactive) */}
          <div className="border border-[var(--pa-border)] rounded-lg p-8 bg-[var(--pa-bg-raised)] flex flex-col hover:border-[var(--pa-border-strong)] hover:translate-y-[-1px] transition-all duration-300 shadow-sm relative">
            <div className="mb-4">
              <h3 className="text-2xl font-bold text-[var(--pa-text-primary)] mb-1">Creator Teams</h3>
              <p className="text-sm text-[var(--pa-text-secondary)] font-light">For scaling startups & content agencies</p>
            </div>
            
            {/* Interactive User Count Selector */}
            <div className="bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] p-2.5 rounded-md mb-5 space-y-2">
              <p className="text-[11px] font-mono text-[var(--pa-text-secondary)] uppercase">Select Team Size:</p>
              <div className="grid grid-cols-4 gap-1 bg-[var(--pa-bg-overlay)] border border-[var(--pa-border)] p-0.5 rounded-md text-[11px] font-bold">
                {TEAM_TIERS.map((tier, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTeamSizeIndex(idx)}
                    className={`py-1 rounded-sm text-center transition-all cursor-pointer border-none bg-transparent ${
                      teamSizeIndex === idx 
                        ? 'bg-[var(--pa-bg-raised)] text-[var(--pa-text-primary)] shadow-sm border border-[var(--pa-border-strong)]' 
                        : 'text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)]'
                    }`}
                  >
                    {tier.members.split(' ')[0]}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[var(--pa-text-secondary)] font-medium text-center italic">
                {TEAM_TIERS[teamSizeIndex].name} ({TEAM_TIERS[teamSizeIndex].members})
              </p>
            </div>

            <div className="mb-6">
              <div className="flex items-end gap-1.5">
                <span className="text-4xl font-heading italic text-[var(--pa-text-primary)] tracking-tight">
                  ₹{isYearly ? TEAM_TIERS[teamSizeIndex].yearlyPrice : TEAM_TIERS[teamSizeIndex].monthlyPrice}
                </span>
                <span className="text-[var(--pa-text-secondary)] text-sm mb-1">/ month</span>
              </div>
              <p className="text-xs text-[var(--pa-text-secondary)] font-semibold mt-2">
                {isYearly 
                  ? `ⓘ Billed annually (₹${TEAM_TIERS[teamSizeIndex].yearlyTotal.toLocaleString('en-IN')}/year)` 
                  : "ⓘ Billed monthly"}
              </p>
            </div>

            {TEAM_TIERS[teamSizeIndex].planCode === "aura_teams" ? (
              <Button 
                className="w-full bg-[var(--pa-bg-sunken)] hover:bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)] border border-[var(--pa-border-strong)] mb-8 rounded-md h-12 text-sm font-semibold transition-all shadow-sm cursor-pointer"
                onClick={() => handleUpgrade(isYearly ? "aura_teams_yearly" : "aura_teams")}
                disabled={isOrdering}
              >
                {isOrdering ? <Loader2 className="h-5 w-5 animate-spin mx-auto" /> : "Start Creator Teams"}
              </Button>
            ) : (
              <Button 
                className="w-full bg-[var(--pa-accent-subtle)] hover:bg-[var(--pa-accent-hover)]/10 text-[var(--pa-accent)] border border-[var(--pa-accent-border)] mb-8 rounded-md h-12 text-sm font-semibold transition-all shadow-xs cursor-pointer"
                onClick={() => {
                  setContactType("agency");
                  setShowContactModal(true);
                }}
              >
                Contact Sales for Setup
              </Button>
            )}
            
            <div className="space-y-4 flex-1">
              <p className="font-mono text-[10px] tracking-wider text-[var(--pa-text-secondary)] uppercase">Team Features</p>
              <ul className="space-y-3.5">
                {[
                  { text: "Everything in Pro included", icon: <CheckCircle className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> },
                  { text: `Up to ${TEAM_TIERS[teamSizeIndex].members} workspaces`, icon: <Users className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> },
                  { text: "Shared workspace & collaboration", icon: <Building2 className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> },
                  { text: "Team approval workflows & calendar", icon: <Calendar className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> },
                  { text: "Dedicated account support", icon: <ShieldAlert className="h-4.5 w-4.5 text-[var(--pa-text-secondary)] shrink-0" /> }
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-[13.5px] text-[var(--pa-text-secondary)] font-medium">
                    {feat.icon}
                    <span>{feat.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-center text-[var(--pa-text-tertiary)] mt-6 font-medium">No hidden fees • Scalable setup</p>
          </div>
        </div>

        {/* Lock-in Guarantee Strip */}
        <div className="bg-[var(--pa-bg-raised)] rounded-md p-4 flex items-center justify-center gap-2 text-xs md:text-sm text-[var(--pa-text-secondary)] font-semibold max-w-2xl mx-auto shadow-sm border border-[var(--pa-border)]">
          <Lock className="h-4 w-4 shrink-0 text-[var(--pa-text-secondary)]" />
          <span>🔒 Price Guarantee: Upgrade now during our beta and lock in this pricing forever.</span>
        </div>

        {/* Add-on Section: AI Growth Reports */}
        <div className="border border-[var(--pa-border)] rounded-lg p-8 bg-[var(--pa-bg-raised)] space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[var(--pa-border)]">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[var(--pa-accent-subtle)] text-[10px] font-bold text-[var(--pa-accent)] uppercase border border-[var(--pa-accent-border)]">
                On-Demand Add-Ons
              </div>
              <h3 className="text-2xl font-bold text-[var(--pa-text-primary)]">AI Growth Reports</h3>
              <p className="text-sm text-[var(--pa-text-secondary)] font-light">
                Detailed strategy blueprints & profile health diagnostics. No active subscription required.
              </p>
            </div>
            <div className="text-right">
              <span className="font-mono text-[9px] text-[var(--pa-text-secondary)] uppercase">Pricing Starting From</span>
              <p className="text-2xl font-extrabold text-[var(--pa-accent)]">₹199</p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            
            {/* Quick Profile Audit */}
            <div className="border border-[var(--pa-border)] rounded-md p-6 bg-[var(--pa-bg-overlay)] hover:border-[var(--pa-accent-border)] transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--pa-text-primary)]">Quick Profile Audit</span>
                  <span className="text-lg font-bold text-[var(--pa-text-primary)]">₹199</span>
                </div>
                <p className="text-xs text-[var(--pa-text-secondary)] leading-relaxed font-light">
                  Perfect for creators seeking immediate actionable advice. Checks profile structure, taglines, hook rates, and outlines 3 key adjustments to boost initial post impression rates.
                </p>
                <ul className="space-y-1.5 text-[11.5px] text-[var(--pa-text-secondary)] font-medium">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[var(--pa-accent)] shrink-0" />
                    Profile structure assessment
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[var(--pa-accent)] shrink-0" />
                    Hook layout check & scoring
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[var(--pa-accent)] shrink-0" />
                    Delivered in under 24 hours
                  </li>
                </ul>
              </div>
              <Button 
                onClick={() => {
                  setSelectedReport({ name: "Quick Profile Audit", price: 199 });
                  setShowReportModal(true);
                }}
                className="mt-5 w-full bg-[var(--pa-bg-sunken)] hover:bg-[var(--pa-bg-raised)] text-[var(--pa-text-primary)] rounded-md text-xs font-bold h-10 border border-[var(--pa-border-strong)] cursor-pointer"
              >
                Order Audit Report
              </Button>
            </div>

            {/* Competitive Strategy Blueprint */}
            <div className="border border-[var(--pa-border)] rounded-md p-6 bg-[var(--pa-bg-overlay)] hover:border-[var(--pa-accent-border)] transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--pa-text-primary)]">Competitive Strategy Blueprint</span>
                  <span className="text-lg font-bold text-[var(--pa-text-primary)]">₹499</span>
                </div>
                <p className="text-xs text-[var(--pa-text-secondary)] leading-relaxed font-light">
                  A deep-dive competitor and niche analysis. Extracts top formats in your industry, identifies content white-spaces, and drafts a custom 30-day posting blueprint tailored to your targets.
                </p>
                <ul className="space-y-1.5 text-[11.5px] text-[var(--pa-text-secondary)] font-medium">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[var(--pa-accent)] shrink-0" />
                    Industry competitor comparison
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[var(--pa-accent)] shrink-0" />
                    30-Day custom topic blueprint
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[var(--pa-accent)] shrink-0" />
                    SEO & positioning directives
                  </li>
                </ul>
              </div>
              <Button 
                onClick={() => {
                  setSelectedReport({ name: "Competitive Strategy Blueprint", price: 499 });
                  setShowReportModal(true);
                }}
                className="mt-5 w-full bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white hover:shadow-xs rounded-md text-xs font-bold h-10 cursor-pointer border-none"
              >
                Order Strategy Blueprint
              </Button>
            </div>

          </div>
        </div>

        {/* Enterprise Banner */}
        <div className="bg-[var(--pa-bg-overlay)] border border-[var(--pa-border)] text-white rounded-lg p-8 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-md relative overflow-hidden">
          {/* Subtle light orb inside card */}
          <div className="absolute right-0 bottom-0 w-64 h-64 bg-[var(--pa-accent)]/[0.03] rounded-full blur-2xl pointer-events-none" />

          <div className="space-y-3 relative z-10 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--pa-accent-subtle)] text-xs font-bold text-[var(--pa-accent)] uppercase tracking-wider">
              For Scale Organizations
            </span>
            <h3 className="text-2xl font-bold">PostAura Enterprise</h3>
            <p className="text-sm text-[var(--pa-text-secondary)] leading-relaxed font-light">
              Custom AI engine training on your brand guidelines, team analytics dashboards, single sign-on (SSO), dedicated server resources, and direct API integrations.
            </p>
          </div>
          <Button 
            className="shrink-0 bg-white hover:bg-gray-100 text-slate-950 font-bold px-6 h-12 rounded-md text-sm transition-all shadow-sm relative z-10 cursor-pointer"
            onClick={() => {
              setContactType("enterprise");
              setShowContactModal(true);
            }}
          >
            Contact Enterprise Sales
          </Button>
        </div>

        {/* Interactive FAQ Section */}
        <div className="mt-24 max-w-3xl mx-auto space-y-6 pt-12 border-t border-[var(--pa-border)]">
          <div className="text-center space-y-2 mb-10">
            <h2 className="text-3xl font-heading italic text-[var(--pa-text-primary)] tracking-tight">Frequently Asked Questions</h2>
            <p className="text-[var(--pa-text-secondary)] text-sm">Everything you need to know about our plans and terms.</p>
          </div>
          
          <div className="space-y-4">
            {[
              {
                q: "Can I cancel anytime?",
                a: "Yes. You can cancel your subscription at any time with a single click in your settings panel. You will retain access until the end of your billing cycle."
              },
              {
                q: "Do I need a credit card for the Free plan?",
                a: "No. The Free plan is 100% free and does not require any credit card details to sign up. Simply log in and start drafting posts."
              },
              {
                q: "Will pricing increase for active subscribers?",
                a: "No. If you subscribe during our early-adopter beta, you lock in this exact pricing tier. Even if our standard public pricing increases in the future, your monthly rate remains unchanged."
              },
              {
                q: "Is LinkedIn direct publishing supported?",
                a: "Yes. Direct LinkedIn scheduling and publishing are fully supported in both the Pro (₹99/mo) and Creator Teams plans."
              },
              {
                q: "How do AI Growth Reports work?",
                a: "They are individual, on-demand strategic blueprints. You purchase them as one-offs (no active monthly plan needed). Our AI engines analyze your profile setup, target industry, and current trends, delivering a custom PDF strategy guide in 24 hours."
              }
            ].map((faq, idx) => (
              <details 
                key={idx} 
                className="group border border-[var(--pa-border)] rounded-md bg-[var(--pa-bg-raised)] p-5 [&_summary::-webkit-details-marker]:hidden transition-all duration-300 shadow-sm hover:border-[var(--pa-border-strong)]"
              >
                <summary className="flex items-center justify-between cursor-pointer focus:outline-none select-none">
                  <h3 className="font-bold text-[var(--pa-text-primary)] text-base group-hover:text-[var(--pa-accent)] transition-colors">
                    {faq.q}
                  </h3>
                  <ChevronDown className="h-4 w-4 text-[var(--pa-text-secondary)] group-open:rotate-180 transition-transform duration-200 shrink-0" />
                </summary>
                <p className="mt-4 text-[var(--pa-text-secondary)] text-[14px] leading-relaxed border-t border-[var(--pa-border)] pt-4 font-light">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </div>

      </div>

      {/* ── CUSTOM CONTACT SALES MODAL ── */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop blur */}
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
            onClick={() => setShowContactModal(false)}
          />
          
          <div className="bg-[var(--pa-bg-raised)] border border-[var(--pa-border-strong)] rounded-md p-6 md:p-8 max-w-md w-full relative z-10 shadow-2xl animate-in zoom-in-95 duration-200">
            <button 
              onClick={() => setShowContactModal(false)}
              className="absolute top-4 right-4 text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)] cursor-pointer bg-transparent border-none"
            >
              <X className="h-5 w-5" />
            </button>

            {contactFormSubmitted ? (
              <div className="text-center py-8 space-y-4">
                <div className="h-12 w-12 rounded-full bg-emerald-950/40 border border-emerald-900/60 flex items-center justify-center mx-auto text-emerald-400">
                  <FileCheck className="h-6 w-6" />
                </div>
                <h4 className="text-lg font-bold text-[var(--pa-text-primary)]">Request Received!</h4>
                <p className="text-xs text-[var(--pa-text-secondary)] leading-relaxed">
                  Thank you for your interest in our {contactType === "agency" ? "Agency Setup" : "Enterprise Solutions"}. One of our account specialists will contact you at <strong>{contactEmail}</strong> within 12 hours.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <h4 className="text-lg font-bold text-[var(--pa-text-primary)]">
                    {contactType === "agency" ? "Inquire About Agency Plans" : "Contact Enterprise Sales"}
                  </h4>
                  <p className="text-xs text-[var(--pa-text-secondary)] font-light">
                    Tell us briefly about your team and goals. We will set up a sandbox or customize the pricing strategy for your team.
                  </p>
                </div>

                <form onSubmit={handleContactSubmit} className="space-y-3.5 pt-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-[var(--pa-text-secondary)] uppercase">Work Email</label>
                    <input 
                      type="email" 
                      required
                      placeholder="you@company.com" 
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="w-full bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] rounded-md px-3.5 py-2.5 text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 outline-none focus:border-[var(--pa-accent-border)]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-[var(--pa-text-secondary)] uppercase">Company/Agency Name</label>
                    <input 
                      type="text" 
                      placeholder="PostAura Agency" 
                      value={contactCompany}
                      onChange={(e) => setContactCompany(e.target.value)}
                      className="w-full bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] rounded-md px-3.5 py-2.5 text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 outline-none focus:border-[var(--pa-accent-border)]"
                    />
                  </div>

                  {contactType === "agency" && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-[var(--pa-text-secondary)] uppercase">Target Team Size</label>
                      <select className="w-full bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] rounded-md px-3 py-2.5 text-sm text-[var(--pa-text-primary)] outline-none">
                        <option>5 - 15 Users</option>
                        <option>16 - 30 Users</option>
                        <option>30+ Users</option>
                      </select>
                    </div>
                  )}

                  <Button 
                    type="submit" 
                    className="w-full bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white rounded-md text-sm font-bold h-11 shadow-sm mt-4 cursor-pointer border-none"
                  >
                    Submit Inquiry
                  </Button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── CUSTOM REPORT ORDER MODAL ── */}
      {showReportModal && selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
            onClick={() => setShowReportModal(false)}
          />
          
          <div className="bg-[var(--pa-bg-raised)] border border-[var(--pa-border-strong)] rounded-md p-6 md:p-8 max-w-md w-full relative z-10 shadow-2xl animate-in zoom-in-95 duration-200">
            <button 
              onClick={() => setShowReportModal(false)}
              className="absolute top-4 right-4 text-[var(--pa-text-secondary)] hover:text-[var(--pa-text-primary)] cursor-pointer bg-transparent border-none"
            >
              <X className="h-5 w-5" />
            </button>

            {reportFormSubmitted ? (
              <div className="text-center py-8 space-y-4">
                <div className="h-12 w-12 rounded-full bg-emerald-950/40 border border-emerald-900/60 flex items-center justify-center mx-auto text-emerald-400">
                  <FileCheck className="h-6 w-6" />
                </div>
                <h4 className="text-lg font-bold text-[var(--pa-text-primary)]">Order Completed (Demo Mode)</h4>
                <p className="text-xs text-[var(--pa-text-secondary)] leading-relaxed">
                  Your payment of <strong>₹{selectedReport.price}</strong> has been successfully simulated. Our analytics engines will check profile <strong>{reportLinkedIn}</strong> and email the PDF report to <strong>{reportEmail}</strong> within 24 hours.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h4 className="text-lg font-bold text-[var(--pa-text-primary)]">Order {selectedReport.name}</h4>
                  <p className="text-xs text-[var(--pa-text-secondary)]">
                    Price: <span className="font-extrabold text-[var(--pa-accent)]">₹{selectedReport.price}</span> (One-off purchase)
                  </p>
                </div>

                <form onSubmit={handleReportSubmit} className="space-y-3.5 pt-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-[var(--pa-text-secondary)] uppercase">Deliver to Email</label>
                    <input 
                      type="email" 
                      required
                      placeholder="you@domain.com" 
                      value={reportEmail}
                      onChange={(e) => setReportEmail(e.target.value)}
                      className="w-full bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] rounded-md px-3.5 py-2.5 text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 outline-none focus:border-[var(--pa-accent-border)]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-[var(--pa-text-secondary)] uppercase">LinkedIn Profile URL</label>
                    <input 
                      type="text" 
                      required
                      placeholder="linkedin.com/in/username" 
                      value={reportLinkedIn}
                      onChange={(e) => setReportLinkedIn(e.target.value)}
                      className="w-full bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] rounded-md px-3.5 py-2.5 text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/30 outline-none focus:border-[var(--pa-accent-border)]"
                    />
                  </div>

                  <div className="bg-[rgba(212,82,42,0.06)] border border-[var(--pa-accent-border)] rounded-md p-3 flex gap-2.5 items-start text-xs text-[var(--pa-text-secondary)]">
                    <Info className="h-4 w-4 shrink-0 text-[var(--pa-accent)] mt-0.5" />
                    <span>Demo Mode upgrade active. Submitting this form will bypass actual Razorpay gateways and complete checkout immediately.</span>
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white rounded-md text-sm font-bold h-11 shadow-sm mt-2 cursor-pointer border-none"
                  >
                    Confirm simulated checkout of ₹{selectedReport.price}
                  </Button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
