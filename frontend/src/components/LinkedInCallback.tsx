import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import confetti from "canvas-confetti";
import { auth } from "../firebase";
import { getApiBase } from "../lib/api";

export function LinkedInCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const hasProcessed = useRef(false);

  useEffect(() => {
    const processCallback = async () => {
      if (hasProcessed.current) return;
      hasProcessed.current = true;

      try {
        const code = searchParams.get("code");
        const state = searchParams.get("state");
        const error = searchParams.get("error");
        
        if (error) {
          throw new Error(`LinkedIn OAuth Error: ${searchParams.get("error_description") || error}`);
        }

        if (!code) {
          throw new Error("No authorization code received.");
        }

        const savedState = sessionStorage.getItem("linkedin_oauth_state");
        if (state !== savedState) {
          throw new Error("Invalid state parameter. Possible CSRF attack.");
        }

        await auth.authStateReady();
        const user = auth.currentUser;
        
        if (!user) {
          throw new Error("You must be logged in to connect LinkedIn.");
        }

        const token = await user.getIdToken();
        const response = await fetch(`${getApiBase()}/api/linkedin/callback?code=${code}&state=${state}`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to exchange authorization code.");
        }

        setStatus("success");
        sessionStorage.removeItem("linkedin_oauth_state");
        localStorage.setItem("linkedin_is_connected", "true");
        
        // Trigger confetti
        confetti({
          particleCount: 150,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#0A66C2', '#FFFFFF', '#004182']
        });
        
        setTimeout(() => {
          navigate("/dashboard");
        }, 2000);
        
      } catch (err: any) {
        console.error(err);
        setStatus("error");
        setErrorMessage(err.message || "Failed to connect LinkedIn.");
      }
    };

    processCallback();
  }, [searchParams, navigate]);

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-background p-4">
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-border max-w-md w-full text-center flex flex-col items-center">
        {status === "loading" && (
          <>
            <Loader2 className="w-12 h-12 text-[#0077b5] animate-spin mb-4" />
            <h2 className="text-xl font-bold mb-2">Connecting LinkedIn...</h2>
            <p className="text-muted-foreground text-sm">Please wait while we securely connect your account.</p>
          </>
        )}
        
        {status === "success" && (
          <>
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mb-4" />
            <h2 className="text-xl font-bold mb-2">LinkedIn Connected</h2>
            <p className="text-muted-foreground text-sm">Your account has been successfully linked. Redirecting...</p>
          </>
        )}
        
        {status === "error" && (
          <>
            <XCircle className="w-12 h-12 text-red-500 mb-4" />
            <h2 className="text-xl font-bold mb-2">Connection Failed</h2>
            <p className="text-muted-foreground text-sm mb-6">{errorMessage}</p>
            <button 
              onClick={() => navigate("/dashboard")}
              className="px-6 py-2 bg-muted text-foreground rounded-xl font-medium hover:bg-muted/80 transition-colors"
            >
              Return to Dashboard
            </button>
          </>
        )}
      </div>
    </div>
  );
}
