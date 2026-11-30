"use client"
import { AnimatePresence, motion } from "framer-motion"
import { Loader2, PenLine, Star } from "lucide-react"
import { useState } from "react"
import { Field, TextArea, TextInput } from "@/components/booking/fields"
import { SuccessCheck } from "@/components/booking/success-screen"
import { Button } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { issuesToErrors } from "@/lib/partners"
import { REVIEW_MAX, reviewSchema } from "@/lib/reviews"
import { cn } from "@/lib/utils"

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"]
const EMPTY = { name: "", email: "", rating: 0, message: "", website: "" }

/** "Write a Review" button that opens the review form in a sheet. */
export function WriteReview({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [hover, setHover] = useState(0)

  const set = (p: Partial<typeof EMPTY>) => {
    setV((x) => ({ ...x, ...p }))
    setErrors((e) => {
      const n = { ...e }
      Object.keys(p).forEach((k) => delete n[k])
      delete n.form
      return n
    })
  }

  const close = () => {
    setOpen(false)
    if (done) {
      setV(EMPTY)
      setDone(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = reviewSchema.safeParse(v)
    if (!parsed.success) return setErrors(issuesToErrors(parsed.error.issues))
    setSending(true)
    try {
      const res = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) return setErrors(json.errors ?? { form: json.error || "Could not send your review. Please try again." })
      setDone(true)
    } catch {
      setErrors({ form: "Could not send your review. Check your connection and try again." })
    } finally {
      setSending(false)
    }
  }

  const shown = hover || v.rating

  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)} className={className}>
        <PenLine /> Write a Review
      </Button>
      <Sheet open={open} onClose={close} title={done ? "Review sent" : "Write a Review"} width="520px">
        {done ? (
          <div className="flex flex-col items-center gap-5 p-8 pb-12 text-center">
            <SuccessCheck size={88} />
            <p className="text-[18px] font-semibold">Thank you. Your review will appear after it is approved.</p>
            <Button variant="outline" size="lg" onClick={close}>
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="relative flex flex-col gap-5 p-5 pb-[calc(env(safe-area-inset-bottom)+28px)]">
            <p className="text-[14px] leading-relaxed text-subtle">Tell others how your shoot went. Reviews show after our team approves them.</p>

            <Field label="Your rating" error={errors.rating}>
              <div className="flex items-center gap-3">
                <div role="radiogroup" aria-label="Rating" className="flex gap-1" onMouseLeave={() => setHover(0)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={v.rating === n}
                      aria-label={`${n} star${n === 1 ? "" : "s"}`}
                      onClick={() => set({ rating: n })}
                      onMouseEnter={() => setHover(n)}
                      className="grid size-12 place-items-center rounded-2xl transition active:scale-90"
                    >
                      <Star
                        className={cn(
                          "size-8 transition-colors",
                          n <= shown ? "fill-signal text-signal drop-shadow-[0_0_10px_rgba(0,255,133,.5)]" : "fill-transparent text-fg/30",
                        )}
                        strokeWidth={1.5}
                      />
                    </button>
                  ))}
                </div>
                <AnimatePresence mode="wait">
                  {shown > 0 && (
                    <motion.span
                      key={shown}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className="text-[13.5px] font-medium text-signal-ink"
                    >
                      {LABELS[shown]}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </Field>

            <Field label="Name" htmlFor="rv-name" error={errors.name} hint="Only your first name is shown.">
              <TextInput id="rv-name" autoComplete="name" value={v.name} invalid={!!errors.name} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label="Email" htmlFor="rv-email" error={errors.email} hint="Never shown publicly.">
              <TextInput id="rv-email" type="email" autoComplete="email" value={v.email} invalid={!!errors.email} onChange={(e) => set({ email: e.target.value })} />
            </Field>
            <Field
              label="Your review"
              htmlFor="rv-msg"
              error={errors.message}
              hint={<span className={cn(v.message.length > REVIEW_MAX - 50 && "text-signal-ink")}>{v.message.length} of {REVIEW_MAX} characters</span>}
            >
              <TextArea
                id="rv-msg"
                value={v.message}
                maxLength={REVIEW_MAX}
                invalid={!!errors.message}
                onChange={(e) => set({ message: e.target.value })}
                placeholder="What was the event, and how were the shots?"
                className="min-h-32"
              />
            </Field>

            {/* Honeypot: invisible to people, bots fill it in */}
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="rv-website">Website</label>
              <input id="rv-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => set({ website: e.target.value })} />
            </div>

            {errors.form && <p className="text-[13px] text-destructive">{errors.form}</p>}
            <Button type="submit" size="xl" block disabled={sending}>
              {sending && <Loader2 className="animate-spin" />} {sending ? "Sending" : "Send review"}
            </Button>
          </form>
        )}
      </Sheet>
    </>
  )
}
