import React from "react";
import { cn } from "@/lib/utils";

interface EyebrowProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
  accent?: boolean;
}

export function Eyebrow({
  children,
  accent = true,
  className,
  ...props
}: EyebrowProps) {
  return (
    <span
      className={cn(
        "text-mono-label block mb-3",
        accent ? "text-[var(--pa-accent)]" : "text-[var(--pa-text-tertiary)]",
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
