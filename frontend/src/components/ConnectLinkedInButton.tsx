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
        <span className="text-emerald-600 text-sm font-medium flex items-center gap-1.5 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
          <CheckCircle2 className="w-4 h-4" /> Connected
        </span>
        <Button 
          onClick={handleUnlink}
          variant="outline"
          size="sm"
          disabled={loading}
          className="text-muted-foreground hover:text-red-600 hover:border-red-200 hover:bg-red-50 rounded-xl transition-colors"
        >
          {loading ? "Unlinking..." : "Unlink"}
        </Button>
        {error && <p className="text-red-500 text-xs">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button 
        onClick={handleConnect} 
        disabled={loading}
        className="bg-[#0A66C2] hover:bg-[#004182] text-white rounded-xl shadow-sm hover:shadow transition-all"
        size="sm"
      >
        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />}
        Connect LinkedIn
      </Button>
      {error && <p className="text-red-500 text-xs">{error}</p>}
    </div>
  );
}
