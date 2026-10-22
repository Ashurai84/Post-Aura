import React from "react";
import { cn } from "@/lib/utils";

interface BodyProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode;
  variant?: "body-l" | "body" | "caption";
}

export function Body({
  children,
  variant = "body",
  className,
  ...props
}: BodyProps) {
  const styles = {
    "body-l": "text-body-l text-[var(--pa-text-secondary)] font-normal max-w-[540px]",
    body: "text-body text-[var(--pa-text-secondary)] max-w-[540px]",
    caption: "text-caption text-[var(--pa-text-tertiary)]",
  };

  return (
    <p className={cn(styles[variant], className)} {...props}>
      {children}
    </p>
  );
}
