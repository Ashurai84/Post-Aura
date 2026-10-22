import React from "react";
import { cn } from "@/lib/utils";

interface SectionProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  background?: "base" | "raised" | "overlay" | "sunken" | "transparent";
  spacing?: "default" | "hero" | "footer-cta" | "none";
}

export function Section({
  children,
  background = "transparent",
  spacing = "default",
  className,
  ...props
}: SectionProps) {
  const bgStyles = {
    base: "bg-[var(--pa-bg-base)]",
    raised: "bg-[var(--pa-bg-raised)]",
    overlay: "bg-[var(--pa-bg-overlay)]",
    sunken: "bg-[var(--pa-bg-sunken)]",
    transparent: "bg-transparent",
  };

  const spacingStyles = {
    default: "py-20 lg:py-40 border-t border-[var(--pa-border)]", // 140px desktop
    hero: "pt-24 lg:pt-40 pb-20 lg:pb-40", // 160px top, 140px bottom
    "footer-cta": "pt-28 lg:pt-60 pb-20 lg:pb-40 border-t border-[var(--pa-border)]", // 240px top, 160px bottom
    none: "",
  };

  return (
    <section
      className={cn(
        bgStyles[background],
        spacingStyles[spacing],
        "relative overflow-hidden w-full",
        className
      )}
      {...props}
    >
      {children}
    </section>
  );
}
