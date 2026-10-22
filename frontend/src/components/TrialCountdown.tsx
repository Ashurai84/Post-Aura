import { useState, useEffect } from "react";
import { User } from "firebase/auth";

export function useTrialStatus(user: User | null | undefined) {
  const [timeLeft, setTimeLeft] = useState<{ d: number, h: number, m: number, s: number } | null>(null);
  const [hasEnded, setHasEnded] = useState(false);

  useEffect(() => {
    if (!user) return;
    
    // Assuming a 7-day trial from account creation
    const creationTimeStr = user.metadata.creationTime;
    const creationTime = creationTimeStr ? new Date(creationTimeStr).getTime() : Date.now();
    const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
    const expirationTime = creationTime + TRIAL_DURATION_MS;

    const updateTimer = () => {
      const now = Date.now();
      const difference = expirationTime - now;

      if (difference <= 0) {
        setHasEnded(true);
        setTimeLeft(null);
      } else {
        setHasEnded(false);
        setTimeLeft({
          d: Math.floor(difference / (1000 * 60 * 60 * 24)),
          h: Math.floor((difference / (1000 * 60 * 60)) % 24),
          m: Math.floor((difference / 1000 / 60) % 60),
          s: Math.floor((difference / 1000) % 60)
        });
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    
    return () => clearInterval(interval);
  }, [user]);

  return { timeLeft, hasEnded };
}

export function TrialCountdown({ user, isPro = false }: { user: User | null | undefined; isPro?: boolean }) {
  const { timeLeft, hasEnded } = useTrialStatus(user);

  if (!user || isPro) return null;

  if (hasEnded) {
    return null; // Don't show red warning at the top, it kills the vibe
  }

  if (!timeLeft) return null;

  return (
    <p className="text-xs font-mono font-medium text-[var(--pa-accent)] border-[0.5px] border-[var(--pa-accent)]/20 bg-[var(--pa-accent)]/5 px-4 py-1.5 rounded-full tracking-wider">
      EXPIRES IN {timeLeft.d}D {timeLeft.h}H {timeLeft.m}M {timeLeft.s}S
    </p>
  );
}
