"use client"
import { motion } from "framer-motion"
import { Loader2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Section } from "@/components/partners/enroll-forms"
import { Button, ButtonLink } from "@/components/ui/button"
import { customBookingSchema, EVENT_TYPES, NIGERIAN_STATES, SETTINGS } from "@/lib/booking-schema"
import { issuesToErrors } from "@/lib/partners"
import { formatNaira, whatsappLink } from "@/lib/site"
import { Calendar, TimePicker } from "./date-time"
import { CheckRow, Chip, Field, SelectInput, TextArea, TextInput } from "./fields"
import { SuccessCheck } from "./success-screen"

const EMPTY = {
  full_name: "",
  email: "",
  phone: "",
  event_type: "",
  about: "",
  amount: "",
  event_date: "",
  start_time: "",
  venue_name: "",
  address: "",
  city: "",
  state: "",
  setting: "",
  needs_editor: true,
  terms: false,
}

/**
 * For customers we met and agreed a job with in person (hotels, resorts, event centres).
 * They register it here; the team checks it, accepts it, and then they pay.
 */
export function CustomBookingForm() {
  const [v, setV] = useState(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<{ reference: string; email: string } | null>(null)

  const set = (p: Partial<typeof EMPTY>) => {
    setV((x) => ({ ...x, ...p }))
    setErrors((e) => {
      const n = { ...e }
      Object.keys(p).forEach((k) => delete n[k])
      return n
    })
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const parsed = customBookingSchema.safeParse(v)
    if (!parsed.success) {
      const errs = issuesToErrors(parsed.error.issues)
      setErrors(errs)
      toast.error(Object.values(errs)[0] ?? "Check the form")
      requestAnimationFrame(() =>
        document.querySelector('[aria-invalid="true"], [data-invalid="true"], [role="alert"]')?.scrollIntoView({ behavior: "smooth", block: "center" }),
      )
      return
    }
    setSending(true)
    try {
      const res = await fetch("/api/bookings/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (json.errors) setErrors(json.errors)
        throw new Error(json.error || "Could not send your booking")
      }
      try {
        localStorage.setItem("astrofly-last-booking", JSON.stringify({ email: json.email, reference: json.reference }))
      } catch {}
      setDone(json)
      window.scrollTo({ top: 0, behavior: "smooth" })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send your booking")
    } finally {
      setSending(false)
    }
  }

  if (done) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="brackets glass relative mx-auto flex max-w-lg flex-col items-center gap-5 rounded-[32px] p-8 text-center"
      >
        <SuccessCheck size={96} />
        <h1 className="text-[28px] font-semibold">We have your booking</h1>
        <p className="font-mono text-[24px] font-semibold tracking-[0.1em] text-signal-ink">{done.reference}</p>
        <p className="text-[14.5px] leading-relaxed text-subtle">
          We sent the details to <span className="text-fg">{done.email}</span>. Our team will check that everything matches what we agreed.
          Once we accept it, you get an email with the amount to pay and our bank details. Your shoot is scheduled as soon as payment
          lands.
        </p>
        <ButtonLink href={`/bookings?ref=${done.reference}`} size="lg" block>
          Track this booking
        </ButtonLink>
        <a href={whatsappLink(`Hello Astro_Fly, I just made a custom booking: ${done.reference}.`)} target="_blank" rel="noopener noreferrer" className="text-[14px] font-medium text-signal-ink">
          Message us on WhatsApp
        </a>
      </motion.div>
    )
  }

  const e = errors
  const amount = Number(v.amount) || 0

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Section step="01" title="About you">
        <Field label="Full name" htmlFor="c-name" error={e.full_name} hint="Or the name of the hotel, resort or business">
          <TextInput id="c-name" autoComplete="name" value={v.full_name} invalid={!!e.full_name} onChange={(x) => set({ full_name: x.target.value })} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Email" htmlFor="c-email" error={e.email} hint="We send your reference and payment details here.">
            <TextInput id="c-email" type="email" autoComplete="email" value={v.email} invalid={!!e.email} onChange={(x) => set({ email: x.target.value })} />
          </Field>
          <Field label="Phone or WhatsApp" htmlFor="c-phone" error={e.phone}>
            <TextInput id="c-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" value={v.phone} invalid={!!e.phone} onChange={(x) => set({ phone: x.target.value })} />
          </Field>
        </div>
      </Section>

      <Section step="02" title="What we agreed" body="Tell us what the job is about and the amount our team told you, so we can match it to our notes.">
        <Field label="Type of event" htmlFor="c-type" error={e.event_type}>
          <SelectInput id="c-type" value={v.event_type} invalid={!!e.event_type} onChange={(x) => set({ event_type: x.target.value })}>
            <option value="">Choose one</option>
            {EVENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="What is it about?" htmlFor="c-about" error={e.about} hint="For example: a one minute advert for our hotel showing the pool, rooms and grounds.">
          <TextArea id="c-about" value={v.about} maxLength={2000} invalid={!!e.about} onChange={(x) => set({ about: x.target.value })} className="min-h-28" />
        </Field>
        <Field label="Amount you were told to pay, in naira" htmlFor="c-amount" error={e.amount} hint={amount ? formatNaira(amount) : undefined}>
          <TextInput
            id="c-amount"
            inputMode="numeric"
            placeholder="150000"
            value={v.amount}
            invalid={!!e.amount}
            onChange={(x) => set({ amount: x.target.value.replace(/\D/g, "").slice(0, 9) })}
            className="font-mono"
          />
        </Field>
        <CheckRow checked={v.needs_editor} onChange={(c) => set({ needs_editor: c })}>
          I want an edited video, not only the raw footage
        </CheckRow>
      </Section>

      <Section step="03" title="When and where">
        <Field label="Date" error={e.event_date}>
          <Calendar value={v.event_date} onChange={(d) => set({ event_date: d })} invalid={!!e.event_date} />
        </Field>
        <Field label="Start time" error={e.start_time}>
          <TimePicker value={v.start_time} onChange={(t) => set({ start_time: t })} invalid={!!e.start_time} />
        </Field>
        <Field label="Venue name" htmlFor="c-venue" error={e.venue_name}>
          <TextInput id="c-venue" value={v.venue_name} invalid={!!e.venue_name} onChange={(x) => set({ venue_name: x.target.value })} />
        </Field>
        <Field label="Full address" htmlFor="c-addr" error={e.address}>
          <TextInput id="c-addr" autoComplete="street-address" value={v.address} invalid={!!e.address} onChange={(x) => set({ address: x.target.value })} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="City" htmlFor="c-city" error={e.city}>
            <TextInput id="c-city" value={v.city} invalid={!!e.city} onChange={(x) => set({ city: x.target.value })} />
          </Field>
          <Field label="State" htmlFor="c-state" error={e.state}>
            <SelectInput id="c-state" value={v.state} invalid={!!e.state} onChange={(x) => set({ state: x.target.value })}>
              <option value="">Choose the state</option>
              {NIGERIAN_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectInput>
          </Field>
        </div>
        <Field label="Indoor or outdoor?" error={e.setting}>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {SETTINGS.map((s) => (
              <Chip key={s.id} selected={v.setting === s.id} onClick={() => set({ setting: s.id })}>
                {s.label}
              </Chip>
            ))}
          </div>
        </Field>
      </Section>

      <Section step="04" title="Send for review">
        <p className="text-[13.5px] leading-relaxed text-subtle">
          We check your booking against what we agreed. Once we accept it, we email you the amount and our bank details. Please do not pay
          before then. Your shoot starts once payment lands.
        </p>
        <CheckRow checked={v.terms} onChange={(c) => set({ terms: c })} invalid={!!e.terms}>
          These details match what I agreed with the Astro_Fly team
        </CheckRow>
        {e.terms && <p className="-mt-2 text-[12.5px] text-destructive">{e.terms}</p>}
        <Button type="submit" size="xl" block disabled={sending}>
          {sending && <Loader2 className="animate-spin" />} {sending ? "Sending" : "Send my booking"}
        </Button>
      </Section>
    </form>
  )
}
