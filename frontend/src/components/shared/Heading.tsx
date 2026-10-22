import React from "react";
import { cn } from "@/lib/utils";

interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  children: React.ReactNode;
  variant?: "display-xl" | "display-l" | "heading-xl" | "heading-lg";
}

export function Heading({
  children,
  variant = "heading-xl",
  className,
  ...props
}: HeadingProps) {
  const styles = {
    "display-xl": "text-display-xl",
    "display-l": "text-display-l",
    "heading-xl": "text-heading-xl",
    "heading-lg": "text-heading-lg",
  };

  const Component = variant === "display-xl" ? "h1" : variant === "display-l" || variant === "heading-xl" ? "h2" : "h3";

  return (
    <Component
      className={cn(styles[variant], className)}
      {...props}
    >
      {children}
    </Component>
  );
}
