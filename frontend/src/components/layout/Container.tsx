import React from "react";
import { cn } from "@/lib/utils";

interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function Container({ children, className, ...props }: ContainerProps) {
  return (
    <div
      className={cn(
        "max-w-[1280px] mx-auto px-8 sm:px-12 lg:px-20 w-full",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
