"use client"
import { AnimatePresence, motion } from "framer-motion"
import { Check, ExternalLink, Film, Loader2, MessageCircle, Search } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Field, TextInput } from "@/components/booking/fields"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { deliverableLabels, formatEventDate, formatTime } from "@/lib/format"
import { formatNaira, whatsappLink } from "@/lib/site"
import { STATUS_LABEL, type Booking, type BookingEvent } from "@/lib/types"
import { cn } from "@/lib/utils"
import { StatusTimeline } from "./status-timeline"
import { Stars } from "@/components/reviews/stars"
import { StarPicker } from "@/components/reviews/star-picker"
import { TextArea } from "@/components/booking/fields"
import { REVIEW_MAX, type RatingState } from "@/lib/reviews"
import { toast } from "sonner"
import { BankDetailsCard } from "@/components/booking/bank-details"
import { useBooking } from "@/components/booking/booking-provider"

type PublicBooking = Omit<Booking, "admin_note" | "flyer_path">
const STORE = "astrofly-last-booking"

export function BookingLookup() {
  const params = useSearchParams()
  const { pricing } = useBooking()
  const [email, setEmail] = useState("")
  const [reference, setReference] = useState(params.get("ref") ?? "")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [result, setResult] = useState<{ booking: PublicBooking; events: BookingEvent[]; rating?: RatingState } | null>(null)
  const auto = useRef(false)

  const lookup = async (em = email, ref = reference) => {
    setError(undefined)
    setLoading(true)
    try {
      const res = await fetch("/api/bookings/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: em, reference: ref }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setResult(json)
      // Links from the completed email open the rating card
      if (window.location.hash === "#rate" && json.rating?.can_rate) {
        window.setTimeout(() => document.getElementById("rate")?.scrollIntoView({ behavior: "smooth", block: "start" }), 600)
      }
      try {
        localStorage.setItem(STORE, JSON.stringify({ email: em, reference: json.booking.reference }))
      } catch {}
    } catch (e) {
      setResult(null)
      setError(e instanceof Error ? e.message : "Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  // Returning visitors: fill in the last booking they checked on this device.
  useEffect(() => {
    if (auto.current) return
    auto.current = true
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "null")
      const ref = params.get("ref")
      if (saved?.email && (!ref || ref === saved.reference)) {
        // Syncing from localStorage, an external store, once on mount.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEmail(saved.email)
        setReference(saved.reference)
        lookup(saved.email, saved.reference)
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const b = result?.booking
  const balance = b?.price ? Math.max(b.price - b.amount_paid, 0) : null
  const canPay = b && b.status !== "cancelled" && b.status !== "completed"

  return (
    <div className="grid gap-8 lg:grid-cols-[400px_1fr] lg:gap-12">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          lookup()
        }}
        noValidate
        className="brackets flex h-fit flex-col gap-5 rounded-[28px] border border-line bg-surface/60 p-6 lg:sticky lg:top-28"
      >
        <Field label="Email you booked with" htmlFor="lk-email">
          <TextInput
            id="lk-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Booking reference" htmlFor="lk-ref" hint="It starts with AF and is in your confirmation email.">
          <TextInput
            id="lk-ref"
            placeholder="AF2026K7Q2"
            autoCapitalize="characters"
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase().replace(/\s/g, ""))}
            className="font-mono tracking-[0.12em]"
          />
        </Field>
        <AnimatePresence>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-destructive/30 bg-destructive/8 p-3 text-[13px] text-destructive"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>
        <Button type="submit" size="xl" block disabled={loading}>
          {loading ? <Loader2 className="animate-spin" /> : <Search />}
          Find my booking
        </Button>
      </form>

      <div className="min-h-[300px]">
        <AnimatePresence mode="wait" initial={false}>
          {loading && !b ? (
            <motion.div key="sk" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-4">
              <Skeleton className="h-28 rounded-[28px]" />
              <Skeleton className="h-64 rounded-[28px]" />
              <Skeleton className="h-40 rounded-[28px]" />
            </motion.div>
          ) : b ? (
            <motion.div
              key={b.reference}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 26 }}
              className="flex flex-col gap-4"
            >
              <div className="rounded-[28px] border border-line bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-[11px] tracking-[0.2em] text-subtle">REFERENCE</p>
                    <p className="mt-1 font-mono text-[26px] font-semibold tracking-[0.1em] text-signal-ink">{b.reference}</p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] uppercase",
                      b.status === "cancelled" ? "bg-destructive/15 text-destructive" : "bg-signal/15 text-signal-ink",
                    )}
                  >
                    {STATUS_LABEL[b.status]}
                  </span>
                </div>
                <p className="mt-4 text-[15px]">
                  {b.event_type} on <span className="font-semibold">{formatEventDate(b.event_date)}</span> at{" "}
                  {formatTime(b.start_time)}
                </p>
                <p className="mt-1 text-[14px] text-subtle">
                  {b.venue_name}, {b.city}, {b.state}
                </p>
              </div>

              <div className="rounded-[28px] border border-line bg-surface p-6">
                <p className="eyebrow mb-5">Progress</p>
                <StatusTimeline status={b.status} events={result!.events} custom={b.is_custom} />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-[28px] border border-line bg-surface p-6">
                  <p className="eyebrow">Payment</p>
                  <dl className="mt-4 grid gap-3 text-[14px]">
                    <div className="flex justify-between">
                      <dt className="text-subtle">Price</dt>
                      <dd className="font-semibold">{b.price ? formatNaira(b.price) : "To be confirmed"}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-subtle">Paid</dt>
                      <dd className="font-mono">{formatNaira(b.amount_paid)}</dd>
                    </div>
                    {balance !== null && (
                      <div className="flex justify-between border-t border-line pt-3">
                        <dt className="text-subtle">Balance</dt>
                        <dd className="font-mono font-semibold">{formatNaira(balance)}</dd>
                      </div>
                    )}
                  </dl>
                  {b.is_custom && !b.price && b.status === "pending" && (
                    <p className="mt-4 text-[13px] leading-relaxed text-subtle">
                      You told us {formatNaira(b.custom_amount ?? 0)}. We are checking it against what we agreed. Once we accept, the
                      amount and our bank details show here and in your email. Please do not pay before then.
                    </p>
                  )}
                  {canPay && !b.is_custom && !b.price && b.amount_paid === 0 && (
                    <p className="mt-4 text-[13px] leading-relaxed text-subtle">
                      Your price is on the way. You can hold the date now with {formatNaira(Math.min(pricing.depositNaira + b.pilot_fee, b.price || Infinity))}{" "}
                      using the bank details below.
                    </p>
                  )}
                </div>
                <div className="rounded-[28px] border border-line bg-surface p-6">
                  <p className="eyebrow">Shoot</p>
                  <dl className="mt-4 grid gap-3 text-[14px]">
                    {!b.is_custom && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-subtle">Drone</dt>
                        <dd className="font-semibold">{b.drone_name}</dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-4">
                      <dt className="text-subtle">Duration</dt>
                      <dd>{b.duration === "Custom" ? b.custom_duration : b.duration}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-subtle">Edited video</dt>
                      <dd>{b.needs_editor ? "Yes" : "No, raw footage only"}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-subtle">You want</dt>
                      <dd className="text-right">{deliverableLabels(b.deliverables).join(", ")}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              {b.needs_pilot && b.status !== "cancelled" && (
                <div className="flex items-center gap-4 rounded-[28px] border border-line bg-surface p-6">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-signal/12 font-heading text-[18px] font-semibold text-signal-ink">
                    {b.pilot_name ? b.pilot_name[0].toUpperCase() : "?"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="eyebrow">Your pilot</p>
                    {b.pilot_name ? (
                      <>
                        <p className="mt-1 text-[17px] font-semibold">{b.pilot_name}</p>
                        {b.pilot_phone && (
                          <a href={`tel:${b.pilot_phone.replace(/\s/g, "")}`} className="font-mono text-[13px] text-signal-ink">
                            {b.pilot_phone}
                          </a>
                        )}
                      </>
                    ) : (
                      <p className="mt-1 text-[14px] text-subtle">
                        We are matching you with a pilot. You will get their name and number by email.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {b.status !== "cancelled" && (b.needs_editor || b.raw_video_url || b.edited_video_url || b.status === "paid" || b.status === "completed") && (
                <VideoProgress booking={b} />
              )}

              {canPay && ((balance !== null && balance > 0) || (!b.is_custom && !b.price && b.amount_paid === 0)) && (
                <BankDetailsCard
                  reference={b.reference}
                  amount={balance !== null && balance > 0 ? balance : pricing.depositNaira + b.pilot_fee}
                  title={balance !== null && balance > 0 ? "Pay your balance" : "Hold your date with a deposit"}
                />
              )}

              {result?.rating && (result.rating.can_rate || result.rating.rating) && (
                <RateBooking
                  email={b.email}
                  reference={b.reference}
                  state={result.rating}
                  onDone={(rating) => setResult((r) => (r ? { ...r, rating } : r))}
                />
              )}

              <a
                href={whatsappLink(`Hello Astro_Fly, I have a question about my booking ${b.reference}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-14 items-center justify-center gap-2 rounded-full border border-line bg-surface text-[15px] font-semibold transition hover:border-signal/50 active:scale-[0.98]"
              >
                <MessageCircle className="size-[18px] text-signal-ink" />
                Ask about this booking on WhatsApp
              </a>
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative grid h-full min-h-[320px] place-items-center overflow-hidden rounded-[28px] border border-dashed border-fg/15 p-8 text-center"
            >
              <div className="relative max-w-sm">
                <div className="mx-auto grid size-16 place-items-center rounded-full border border-line">
                  <span className="size-3 animate-pulse rounded-full bg-signal shadow-[0_0_16px_#00ff85]" />
                </div>
                <p className="mt-5 text-[18px] font-semibold">Your booking will show here</p>
                <p className="mt-2 text-[14px] leading-relaxed text-subtle">
                  Enter your email and reference to see the status, your price and what happens next.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/** Raw footage, editing and the finished video, each with its link once it is shared. */
function VideoProgress({ booking: b }: { booking: PublicBooking }) {
  const steps = [
    {
      done: Boolean(b.raw_video_url),
      title: "Raw footage",
      body: b.raw_video_url ? "Uploaded. Download it any time." : "We upload it after the shoot and email you the link.",
      link: b.raw_video_url ? { href: b.raw_video_url, label: "Link to raw video" } : null,
    },
    ...(b.needs_editor
      ? [
          {
            done: Boolean(b.edited_video_url),
            title: "Editing",
            body: b.edited_video_url
              ? `Edited${b.editor_name ? ` by ${b.editor_name.split(" ")[0]}` : ""}.`
              : b.editor_name
                ? `${b.editor_name.split(" ")[0]} is your editor${b.raw_video_url ? " and is working on it now" : " and starts once the footage is in"}.`
                : "We are matching you with a video editor near you.",
            link: null,
          },
          {
            done: Boolean(b.edited_video_url),
            title: "Edited video",
            body: b.edited_video_url ? "Video edited. Your project is done." : "We email you the link the moment it is ready.",
            link: b.edited_video_url ? { href: b.edited_video_url, label: "Watch your edited video" } : null,
          },
        ]
      : []),
  ]
  return (
    <div className="rounded-[28px] border border-line bg-surface p-6">
      <p className="eyebrow mb-5 flex items-center gap-2">
        <Film className="size-4" /> Your videos
      </p>
      <ol className="flex flex-col gap-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-full border-2 font-mono text-[12px] font-semibold",
                s.done ? "border-signal bg-signal text-ink" : "border-fg/15 text-subtle",
              )}
            >
              {s.done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className={cn("text-[15px] font-semibold", !s.done && "text-subtle")}>{s.title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-subtle">{s.body}</p>
              {s.link && (
                <a
                  href={s.link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-signal px-4 py-2.5 text-[13.5px] font-semibold text-ink transition active:scale-[0.98]"
                >
                  {s.link.label} <ExternalLink className="size-4" />
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** After a completed booking: stars for the website or app, the Flyer and the editor, then an optional review. */
function RateBooking({
  email,
  reference,
  state,
  onDone,
}: {
  email: string
  reference: string
  state: RatingState
  onDone: (s: RatingState) => void
}) {
  const [v, setV] = useState({ site_rating: 0, flyer_rating: 0, editor_rating: 0, message: "" })
  const [missing, setMissing] = useState<string[]>([])
  const [sending, setSending] = useState(false)

  const rows = [
    { key: "site_rating" as const, label: "The Astro_Fly website and app", hint: "Booking, tracking and getting your videos" },
    ...(state.flyer_name ? [{ key: "flyer_rating" as const, label: `${state.flyer_name}, your Flyer`, hint: "The drone pilot at your event" }] : []),
    ...(state.editor_name ? [{ key: "editor_rating" as const, label: `${state.editor_name}, your editor`, hint: "The person who edited your video" }] : []),
  ]

  if (state.rating) {
    const r = state.rating
    return (
      <div className="rounded-[28px] border border-signal/30 bg-signal/[0.05] p-6">
        <p className="eyebrow">Your rating</p>
        <p className="mt-2 text-[17px] font-semibold">Thank you for rating us</p>
        <dl className="mt-4 grid gap-2.5 text-[14px]">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-subtle">Website and app</dt>
            <dd><Stars value={r.site_rating} /></dd>
          </div>
          {r.flyer_rating ? (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-subtle">Your Flyer</dt>
              <dd><Stars value={r.flyer_rating} /></dd>
            </div>
          ) : null}
          {r.editor_rating ? (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-subtle">Your editor</dt>
              <dd><Stars value={r.editor_rating} /></dd>
            </div>
          ) : null}
        </dl>
        {r.message && <p className="mt-4 text-[14px] leading-relaxed text-subtle">&ldquo;{r.message}&rdquo;</p>}
      </div>
    )
  }

  const submit = async () => {
    const gaps = rows.filter((x) => !v[x.key]).map((x) => x.key)
    setMissing(gaps)
    if (gaps.length) return toast.error("Tap the stars on each line")
    setSending(true)
    try {
      const res = await fetch("/api/bookings/rate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          reference,
          site_rating: v.site_rating,
          flyer_rating: state.flyer_name ? v.flyer_rating : undefined,
          editor_rating: state.editor_name ? v.editor_rating : undefined,
          message: v.message.trim() || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || "Could not send your rating")
      toast.success("Thank you for rating us")
      if (json.rating) onDone(json.rating)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send your rating")
    } finally {
      setSending(false)
    }
  }

  return (
    <div id="rate" className="scroll-mt-28 rounded-[28px] border border-signal/30 bg-signal/[0.05] p-6">
      <p className="eyebrow">Your project is done</p>
      <h3 className="mt-2 text-[20px] font-semibold">How did we do?</h3>
      <p className="mt-1 text-[13.5px] text-subtle">Tap the stars. It takes a few seconds.</p>
      <div className="mt-5 flex flex-col gap-5">
        {rows.map((row) => (
          <div key={row.key}>
            <p className="text-[14.5px] font-semibold">{row.label}</p>
            <p className="mb-1.5 text-[12.5px] text-subtle">{row.hint}</p>
            <StarPicker
              label={row.label}
              value={v[row.key]}
              invalid={missing.includes(row.key)}
              onChange={(n) => (setV((x) => ({ ...x, [row.key]: n })), setMissing((m) => m.filter((k) => k !== row.key)))}
            />
          </div>
        ))}
        <div>
          <label htmlFor="rate-msg" className="text-[14.5px] font-semibold">
            Write a review <span className="font-normal text-subtle">(optional)</span>
          </label>
          <TextArea
            id="rate-msg"
            className="mt-2 min-h-24"
            maxLength={REVIEW_MAX}
            placeholder="Tell others how your shoot went"
            value={v.message}
            onChange={(e) => setV((x) => ({ ...x, message: e.target.value }))}
          />
          <p className="mt-1 text-[12px] text-subtle">Reviews may show on our website after our team approves them, with your first name only.</p>
        </div>
        <Button size="lg" block onClick={submit} disabled={sending}>
          {sending && <Loader2 className="animate-spin" />} Send my rating
        </Button>
      </div>
    </div>
  )
}
