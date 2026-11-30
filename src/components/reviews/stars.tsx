import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

/** Read only star row. Ratings are whole numbers; averages round to the nearest star. */
export function Stars({ value, size = "size-4", className }: { value: number; size?: string; className?: string }) {
  const full = Math.round(value)
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn(size, i <= full ? "fill-signal text-signal" : "fill-transparent text-fg/25")} strokeWidth={1.6} />
      ))}
    </span>
  )
}
