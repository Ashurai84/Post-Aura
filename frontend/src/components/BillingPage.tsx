import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Info, Sparkles, Loader2, AlertCircle } from "lucide-react";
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
  const [isYearly, setIsYearly] = useState(false);
  const [isOrdering, setIsOrdering] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const navigate = useNavigate();

  // Preload Razorpay script on mount
  useEffect(() => {
    loadRazorpayScript();
  }, []);

  const handleUpgrade = useCallback(async (plan: "student" | "pro") => {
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
    <div className="flex-1 overflow-y-auto bg-white p-8">
      <div className="max-w-5xl mx-auto space-y-12 pb-20">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold tracking-tight">Ready to save time on LinkedIn?</h1>
          <div className="flex items-center justify-center gap-2">
            <p className="text-muted-foreground text-lg">Tip: hover your cursor over each feature for more explanations.</p>
            {/* Discreet demo toggle */}
            <button 
              onClick={() => setIsDemoMode(!isDemoMode)}
              className={`text-[10px] px-2 py-0.5 rounded-full border ${isDemoMode ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-muted text-muted-foreground'}`}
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
          
          <div className="flex items-center justify-center gap-3 pt-4">
            <div className="relative flex items-center bg-muted/50 rounded-full p-1 border border-border">
              <button 
                onClick={() => setIsYearly(false)}
                className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${!isYearly ? 'bg-white shadow-sm border border-border/50 text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Monthly
              </button>
              <button 
                onClick={() => setIsYearly(true)}
                className={`px-6 py-2 rounded-full text-sm font-medium transition-colors ${isYearly ? 'bg-[#333333] text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                Yearly
              </button>
              <span className="absolute -top-3 -right-2 bg-white text-xs font-semibold px-2 py-0.5 rounded-full border shadow-sm flex items-center gap-1">
                Save 40% <span className="rotate-45 block">↗</span>
              </span>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Starter Plan */}
          <div className="border border-border rounded-2xl p-6 bg-white flex flex-col hover:border-border/80 transition-colors shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold">Starter</h3>
              <span className="bg-[#d4522a]/10 text-[#d4522a] text-xs font-bold px-2 py-1 rounded-md">40% off</span>
            </div>
            <div className="mb-4">
              <div className="flex items-end gap-2">
                <span className="text-4xl font-bold">₹{isYearly ? "1,999" : "2,999"}</span>
                <span className="text-muted-foreground line-through text-xl">₹{isYearly ? "2,999" : "4,999"}</span>
                <span className="text-muted-foreground text-sm mb-1">/ month</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">ⓘ Annual payment of ₹{isYearly ? "23,988" : "35,988"}</p>
            </div>
            <p className="text-sm mb-6 min-h-[40px]">Start producing faster and better on LinkedIn.</p>
            <Button 
              className="w-full bg-[#333333] hover:bg-[#222222] text-white mb-6 rounded-lg h-11"
              onClick={() => handleUpgrade("student")}
              disabled={isOrdering}
            >
              {isOrdering ? <Loader2 className="h-5 w-5 animate-spin" /> : "Purchase plan"}
            </Button>
            
            <div className="space-y-4 flex-1">
              <div>
                <p className="font-semibold text-sm mb-2">Post generation:</p>
                <div className="flex items-center gap-2 text-sm">
                  <Check className="h-4 w-4 text-foreground shrink-0" />
                  <span>20 credits /month</span>
                </div>
              </div>
              <div>
                <p className="font-semibold text-sm mb-2">Features:</p>
                <ul className="space-y-2">
                  {['Hooks generator', 'Ideas generator', 'Formatting and preview', 'Publishing and scheduling'].map(feature => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-foreground shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Creator Plan */}
          <div className="border-2 border-[#d4522a]/50 rounded-2xl p-6 bg-white flex flex-col relative shadow-md transform md:-translate-y-2">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#d4522a] text-white text-xs font-bold px-3 py-1 rounded-full">
              Most popular
            </div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold">Creator</h3>
              <span className="bg-[#d4522a]/10 text-[#d4522a] text-xs font-bold px-2 py-1 rounded-md">40% off</span>
            </div>
            <div className="mb-4">
              <div className="flex items-end gap-2">
                <span className="text-4xl font-bold">₹{isYearly ? "3,499" : "4,999"}</span>
                <span className="text-muted-foreground line-through text-xl">₹{isYearly ? "4,999" : "7,999"}</span>
                <span className="text-muted-foreground text-sm mb-1">/ month</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">ⓘ Annual payment of ₹{isYearly ? "41,988" : "59,988"}</p>
            </div>
            <p className="text-sm mb-6 min-h-[40px]">Speed up your LinkedIn content strategy from A to Z.</p>
            <Button 
              className="w-full bg-[#d4522a] hover:bg-[#a84121] text-white mb-6 rounded-lg h-11"
              onClick={() => handleUpgrade("pro")}
              disabled={isOrdering}
            >
              {isOrdering ? <Loader2 className="h-5 w-5 animate-spin" /> : "Purchase plan"}
            </Button>
            
            <div className="space-y-4 flex-1">
              <div>
                <p className="font-semibold text-sm mb-2">Post generation:</p>
                <div className="flex items-center gap-2 text-sm">
                  <Check className="h-4 w-4 text-foreground shrink-0" />
                  <span className="flex items-center gap-1">Unlimited posts <Sparkles className="h-3 w-3 text-amber-400" /></span>
                </div>
              </div>
              <div>
                <p className="font-semibold text-sm mb-2">All of the Starter plan, plus:</p>
                <ul className="space-y-2">
                  {['Inspiration library', 'Planned comments', 'Analytics dashboard', 'Priority support'].map(feature => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-foreground shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Team Plan */}
          <div className="border border-border rounded-2xl p-6 bg-white flex flex-col hover:border-border/80 transition-colors shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex bg-muted/50 rounded-full p-0.5 border border-border text-xs">
                <button className="px-3 py-1 bg-white rounded-full shadow-sm font-medium">Team</button>
                <button className="px-3 py-1 text-muted-foreground hover:text-foreground">Agency</button>
              </div>
              <span className="bg-[#d4522a]/10 text-[#d4522a] text-xs font-bold px-2 py-1 rounded-md">40% off</span>
            </div>
            <div className="mb-4">
              <div className="flex items-end gap-2">
                <span className="text-4xl font-bold">₹{isYearly ? "6,999" : "9,999"}</span>
                <span className="text-muted-foreground line-through text-xl">₹{isYearly ? "9,999" : "15,999"}</span>
                <div className="flex flex-col mb-1 text-xs text-muted-foreground leading-tight">
                  <span>From</span>
                  <span>/ month</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">ⓘ Annual payment of ₹{isYearly ? "83,988" : "119,988"}</p>
            </div>
            <p className="text-sm mb-6 min-h-[40px]">Turn your teams into ambassadors on LinkedIn.</p>
            <Button variant="outline" className="w-full mb-2 rounded-lg h-11 border-border font-medium">Select number of seats</Button>
            <p className="text-[10px] text-right text-muted-foreground mb-4">More information ↗</p>
            
            <div className="space-y-4 flex-1">
              <div>
                <p className="font-semibold text-sm mb-2">Post generation:</p>
                <div className="flex items-center gap-2 text-sm">
                  <Check className="h-4 w-4 text-foreground shrink-0" />
                  <span className="flex items-center gap-1">Unlimited posts <Sparkles className="h-3 w-3 text-amber-400" /></span>
                </div>
              </div>
              <div>
                <p className="font-semibold text-sm mb-2">All of the Creator plan, plus:</p>
                <ul className="space-y-2">
                  {['Multi-account management', 'Team schedule', 'Approval workflows', 'Dedicated account manager'].map(feature => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-foreground shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-20">
          <h2 className="text-2xl font-bold text-center mb-8">Compare plans</h2>
          <div className="border border-border rounded-xl overflow-hidden bg-white">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/30 text-foreground border-b border-border">
                <tr>
                  <th className="p-4 font-medium w-1/4"></th>
                  <th className="p-4 font-semibold text-center border-l border-border/50">Starter</th>
                  <th className="p-4 font-semibold text-center border-l border-border/50">Creator</th>
                  <th className="p-4 font-semibold text-center border-l border-border/50">
                    <div className="flex justify-center">
                      <div className="flex bg-muted/50 rounded-full p-0.5 border border-border text-xs w-max">
                        <button className="px-3 py-1 bg-white rounded-full shadow-sm font-medium">Team</button>
                        <button className="px-3 py-1 text-muted-foreground">Agency</button>
                      </div>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                <tr className="bg-muted/10">
                  <td colSpan={4} className="p-4 font-bold text-foreground">Content creation</td>
                </tr>
                <tr className="hover:bg-muted/30 transition-colors">
                  <td className="p-4 text-muted-foreground flex items-center justify-between">Post generation <Info className="h-3 w-3 opacity-50" /></td>
                  <td className="p-4 text-center border-l border-border/50">20 /month</td>
                  <td className="p-4 text-center border-l border-border/50">Unlimited</td>
                  <td className="p-4 text-center border-l border-border/50">Unlimited</td>
                </tr>
                <tr className="hover:bg-muted/30 transition-colors">
                  <td className="p-4 text-muted-foreground flex items-center justify-between">AI modifications <Info className="h-3 w-3 opacity-50" /></td>
                  <td className="p-4 text-center border-l border-border/50">
                    <Check className="h-4 w-4 mx-auto text-foreground" />
                    <span className="text-[10px] text-muted-foreground">Max 10/day</span>
                  </td>
                  <td className="p-4 text-center border-l border-border/50"><Check className="h-4 w-4 mx-auto text-foreground" /></td>
                  <td className="p-4 text-center border-l border-border/50"><Check className="h-4 w-4 mx-auto text-foreground" /></td>
                </tr>
                <tr className="hover:bg-muted/30 transition-colors">
                  <td className="p-4 text-muted-foreground flex items-center justify-between">Hooks generator <Info className="h-3 w-3 opacity-50" /></td>
                  <td className="p-4 text-center border-l border-border/50"><Check className="h-4 w-4 mx-auto text-foreground" /></td>
                  <td className="p-4 text-center border-l border-border/50"><Check className="h-4 w-4 mx-auto text-foreground" /></td>
                  <td className="p-4 text-center border-l border-border/50"><Check className="h-4 w-4 mx-auto text-foreground" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
