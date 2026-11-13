import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-md border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-sunken)] px-3 py-2 text-sm text-[var(--pa-text-primary)] placeholder:text-[var(--pa-text-secondary)]/50 transition-all duration-150 outline-none focus-visible:border-[var(--pa-accent-border)] focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-[var(--pa-error)]",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
