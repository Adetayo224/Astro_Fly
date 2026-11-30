import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function Pill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex shrink-0 rounded-full px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-[0.1em] uppercase", className)}>
      {children}
    </span>
  )
}
