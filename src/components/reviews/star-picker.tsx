"use client"
import { Star } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"]

/** Tap one to five stars. No numbers to type. */
export function StarPicker({
  value,
  onChange,
  label,
  invalid,
}: {
  value: number
  onChange: (n: number) => void
  label: string
  invalid?: boolean
}) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div
        role="radiogroup"
        aria-label={label}
        aria-invalid={invalid || undefined}
        className={cn("flex gap-0.5 rounded-2xl", invalid && "ring-1 ring-destructive/60")}
        onMouseLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            className="grid size-11 place-items-center rounded-2xl transition active:scale-90"
          >
            <Star
              className={cn(
                "size-7 transition-colors",
                n <= shown ? "fill-signal text-signal drop-shadow-[0_0_10px_rgba(0,255,133,.45)]" : "fill-transparent text-fg/30",
              )}
              strokeWidth={1.5}
            />
          </button>
        ))}
      </div>
      {shown > 0 && <span className="text-[13px] font-medium text-signal-ink">{WORDS[shown]}</span>}
    </div>
  )
}
