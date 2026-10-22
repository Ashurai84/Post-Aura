import { useState } from "react";
import { Button } from "./ui/button";
import { Loader2, Link2, CheckCircle2 } from "lucide-react";
import { auth } from "../firebase";
import { getApiBase } from "../lib/api";

export function ConnectLinkedInButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isConnected, setIsConnected] = useState(
    localStorage.getItem("linkedin_is_connected") === "true"
  );
  
  const handleConnect = async () => {
    try {
      setLoading(true);
      setError("");
      
      const user = auth.currentUser;
      if (!user) {
        throw new Error("You must be logged in to connect LinkedIn.");
      }

      const token = await user.getIdToken();
      const response = await fetch(`${getApiBase()}/api/linkedin/auth-url`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to get LinkedIn auth URL");
      }
      
      const data = await response.json();
      
      sessionStorage.setItem("linkedin_oauth_state", data.state);
      window.location.href = data.url;
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong");
      setLoading(false);
    }
  };

  const handleUnlink = async () => {
    try {
      setLoading(true);
      setError("");

      const user = auth.currentUser;
      if (!user) throw new Error("You must be logged in to unlink LinkedIn.");

      const token = await user.getIdToken();
      const response = await fetch(`${getApiBase()}/api/linkedin/disconnect`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to unlink LinkedIn");
      }

      localStorage.removeItem("linkedin_is_connected");
      setIsConnected(false);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (isConnected) {
    return (
      <div className="flex items-center gap-3">
        <span className="text-[var(--pa-success)] text-xs font-semibold flex items-center gap-1.5 bg-[rgba(59,109,17,0.06)] px-3 py-1.5 rounded-[var(--pa-radius-sm)] border-[0.5px] border-[rgba(59,109,17,0.2)] font-mono uppercase tracking-wider">
          <CheckCircle2 className="w-4 h-4" /> Connected
        </span>
        <Button 
          onClick={handleUnlink}
          variant="outline"
          size="sm"
          disabled={loading}
          className="text-[var(--pa-text-secondary)] hover:text-[var(--pa-error)] hover:border-[var(--pa-error)]/20 hover:bg-[var(--pa-error)]/5 rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border-strong)] transition-colors cursor-pointer"
        >
          {loading ? "Unlinking..." : "Unlink"}
        </Button>
        {error && <p className="text-[var(--pa-error)] text-xs">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button 
        onClick={handleConnect} 
        disabled={loading}
        className="bg-[#0A66C2] hover:bg-[#004182] text-white rounded-[var(--pa-radius-md)] shadow-[var(--pa-shadow-sm)] hover:shadow-md transition-all cursor-pointer"
        size="sm"
      >
        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />}
        Connect LinkedIn
      </Button>
      {error && <p className="text-[var(--pa-error)] text-xs">{error}</p>}
    </div>
  );
}
