import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-md border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-sunken)] px-3 py-1.5 text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/50 transition-all duration-150 outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-semibold file:text-foreground focus-visible:border-[var(--pa-accent-border)] focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-[var(--pa-error)]",
        className
      )}
      {...props}
    />
  )
}

export { Input }
