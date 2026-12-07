"use client"
import { motion } from "framer-motion"
import { Loader2, ShieldCheck } from "lucide-react"
import Link from "next/link"
import { useEffect, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { useBooking } from "@/components/booking/booking-provider"
import { CheckRow, Chip, Field, SelectInput, TextArea, TextInput } from "@/components/booking/fields"
import { SuccessCheck } from "@/components/booking/success-screen"
import { Button, ButtonLink } from "@/components/ui/button"
import { NIGERIAN_STATES } from "@/lib/booking-schema"
import {
  DRONE_CONDITIONS,
  EDITING_TOOLS,
  editorEnrollSchema,
  flyerEnrollSchema,
  issuesToErrors,
  NIGERIAN_BANKS,
  OTHER,
  ownerEnrollSchema,
  type PartnerKind,
  type UploadSlot,
} from "@/lib/partners"
import { cn } from "@/lib/utils"
import { FileDrop, fileType, requestTarget, uuid, type Uploaded } from "./upload"

type Errors = Record<string, string>

export function Section({ step, title, body, children }: { step: string; title: string; body?: string; children: ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      className="flex flex-col gap-5 rounded-[28px] border border-line bg-surface/50 p-5 md:p-7"
    >
      <div>
        <p className="font-mono text-[11px] tracking-[0.18em] text-signal-ink uppercase">{step}</p>
        <h2 className="mt-1.5 text-[21px] font-semibold md:text-[24px]">{title}</h2>
        {body && <p className="mt-1.5 text-[13.5px] leading-relaxed text-subtle">{body}</p>}
      </div>
      {children}
    </motion.section>
  )
}

interface Contact {
  full_name: string
  email: string
  phone: string
  whatsapp: string
  whatsapp_same: boolean
  state: string
  city: string
  address: string
  bank_name: string
  account_number: string
  account_name: string
  terms: boolean
}
const EMPTY_CONTACT: Contact = {
  full_name: "",
  email: "",
  phone: "",
  whatsapp: "",
  whatsapp_same: true,
  state: "",
  city: "",
  address: "",
  bank_name: "",
  account_number: "",
  account_name: "",
  terms: false,
}

function ContactFields({ v, set, errors }: { v: Contact; set: (p: Partial<Contact>) => void; errors: Errors }) {
  return (
    <>
      <Section step="01" title="About you">
        <Field label="Full name" htmlFor="e-name" error={errors.full_name}>
          <TextInput id="e-name" autoComplete="name" value={v.full_name} invalid={!!errors.full_name} onChange={(e) => set({ full_name: e.target.value })} />
        </Field>
        <Field label="Email" htmlFor="e-email" error={errors.email}>
          <TextInput id="e-email" type="email" autoComplete="email" value={v.email} invalid={!!errors.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Phone number" htmlFor="e-phone" error={errors.phone}>
            <TextInput
              id="e-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0803 123 4567"
              value={v.phone}
              invalid={!!errors.phone}
              onChange={(e) => set({ phone: e.target.value })}
            />
          </Field>
          {!v.whatsapp_same && (
            <Field label="WhatsApp number" htmlFor="e-wa" error={errors.whatsapp}>
              <TextInput
                id="e-wa"
                type="tel"
                inputMode="tel"
                placeholder="0803 123 4567"
                value={v.whatsapp}
                invalid={!!errors.whatsapp}
                onChange={(e) => set({ whatsapp: e.target.value })}
              />
            </Field>
          )}
        </div>
        <CheckRow checked={v.whatsapp_same} onChange={(c) => set({ whatsapp_same: c })}>
          My WhatsApp number is the same
        </CheckRow>
      </Section>

      <Section step="02" title="Where you are" body="We match people to shoots in the same state, so keep this accurate.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="State" htmlFor="e-state" error={errors.state}>
            <SelectInput id="e-state" value={v.state} invalid={!!errors.state} onChange={(e) => set({ state: e.target.value })}>
              <option value="">Choose your state</option>
              {NIGERIAN_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label="City or area" htmlFor="e-city" error={errors.city}>
            <TextInput id="e-city" placeholder="Ikeja" value={v.city} invalid={!!errors.city} onChange={(e) => set({ city: e.target.value })} />
          </Field>
        </div>
        <Field label="Full address" htmlFor="e-addr" error={errors.address}>
          <TextInput id="e-addr" autoComplete="street-address" value={v.address} invalid={!!errors.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
      </Section>
    </>
  )
}

function BankFields({ v, set, errors, step }: { v: Contact; set: (p: Partial<Contact>) => void; errors: Errors; step: string }) {
  return (
    <Section step={step} title="How we pay you" body="We send your fee for each completed job to this account. It must be in your name.">
      <Field label="Bank" htmlFor="e-bank" error={errors.bank_name}>
        <SelectInput id="e-bank" value={v.bank_name} invalid={!!errors.bank_name} onChange={(e) => set({ bank_name: e.target.value })}>
          <option value="">Choose your bank</option>
          {NIGERIAN_BANKS.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </SelectInput>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Account number" htmlFor="e-acct" error={errors.account_number}>
          <TextInput
            id="e-acct"
            inputMode="numeric"
            maxLength={10}
            placeholder="10 digits"
            value={v.account_number}
            invalid={!!errors.account_number}
            onChange={(e) => set({ account_number: e.target.value.replace(/\D/g, "").slice(0, 10) })}
            className="font-mono tracking-wider"
          />
        </Field>
        <Field label="Account name" htmlFor="e-acname" error={errors.account_name}>
          <TextInput id="e-acname" value={v.account_name} invalid={!!errors.account_name} onChange={(e) => set({ account_name: e.target.value })} />
        </Field>
      </div>
    </Section>
  )
}

export function PrivacyNotice() {
  return (
    <div className="flex gap-3 rounded-2xl border border-line bg-bg/40 p-4">
      <ShieldCheck className="mt-0.5 size-5 shrink-0 text-signal-ink" />
      <div className="text-[13px] leading-relaxed text-subtle">
        <p className="font-medium text-fg">How we use your data</p>
        <p className="mt-1">
          We use your details only to review your application, contact you about jobs and pay you. Your ID, licence, photos and bank
          details are stored privately: only you and the Astro_Fly admin team can see them. We never sell your data. When you accept a
          job, the customer sees your name and phone number so you can plan the shoot together. You can ask us to delete your data at
          any time by writing to us.
        </p>
      </div>
    </div>
  )
}

const TERMS_NAME: Record<PartnerKind, string> = { owner: "owner", flyer: "Flyer", editor: "editor" }

function Terms({ v, set, errors, kind }: { v: Contact; set: (p: Partial<Contact>) => void; errors: Errors; kind: PartnerKind }) {
  return (
    <>
      <PrivacyNotice />
      <p className="text-[13px] leading-relaxed text-subtle">
        Please read the{" "}
        <Link href={`/join#${kind}-terms`} target="_blank" className="font-medium text-signal-ink underline underline-offset-2">
          {TERMS_NAME[kind]} terms
        </Link>{" "}
        before you continue. They open in a new tab.
      </p>
      <CheckRow checked={v.terms} onChange={(c) => set({ terms: c })} invalid={!!errors.terms}>
        I accept the Astro_Fly {TERMS_NAME[kind]} terms
      </CheckRow>
      {errors.terms && <p className="-mt-2 text-[12.5px] text-destructive">{errors.terms}</p>}
    </>
  )
}

function Success({ kind, email }: { kind: PartnerKind; email: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="brackets glass relative mx-auto flex max-w-lg flex-col items-center gap-5 rounded-[32px] p-8 text-center"
    >
      <SuccessCheck size={96} />
      <h1 className="text-[28px] font-semibold">We received your enrollment</h1>
      <p className="text-[14.5px] leading-relaxed text-subtle">
        Thank you. Your application as {kind === "owner" ? "a drone owner" : kind === "flyer" ? "a Flyer" : "an editor"} is now <span className="text-fg">pending review</span>.
        We sent a confirmation to <span className="text-fg">{email}</span> and will email you as soon as we decide, usually within a few
        working days.
      </p>
      <ButtonLink href="/" size="lg">
        Back to Astro_Fly
      </ButtonLink>
    </motion.div>
  )
}

/** Shared state and submit logic for both forms. */
function useEnrollment() {
  // Folder for this application's uploads; becomes the partner id when the form is sent
  const [enrollmentId] = useState(() => (typeof window === "undefined" ? "" : uuid()))
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT)
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const set = (p: Partial<Contact>) => {
    setContact((c) => ({ ...c, ...p }))
    setErrors((e) => {
      const next = { ...e }
      Object.keys(p).forEach((k) => delete next[k])
      return next
    })
  }
  const getTarget = (slot: UploadSlot) => (file: File) =>
    requestTarget("/api/partners/upload", { slot, contentType: fileType(file), size: file.size, enrollment_id: enrollmentId || undefined })

  const showErrors = (errs: Errors) => {
    setErrors(errs)
    toast.error(Object.values(errs)[0] ?? "Check the form")
    requestAnimationFrame(() =>
      document.querySelector('[aria-invalid="true"], [data-invalid="true"], [role="alert"]')?.scrollIntoView({ behavior: "smooth", block: "center" }),
    )
  }

  const base = () => ({
    enrollment_id: enrollmentId,
    full_name: contact.full_name,
    email: contact.email,
    phone: contact.phone,
    whatsapp: contact.whatsapp_same ? contact.phone : contact.whatsapp,
    state: contact.state,
    city: contact.city,
    address: contact.address,
    bank_name: contact.bank_name,
    account_number: contact.account_number,
    account_name: contact.account_name,
    terms: contact.terms,
  })

  const submit = async (body: object) => {
    setSending(true)
    try {
      const res = await fetch("/api/partners/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (json.errors) return showErrors(json.errors)
        throw new Error(json.error || "Could not send your application")
      }
      setDone(true)
      window.scrollTo({ top: 0, behavior: "smooth" })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send your application")
    } finally {
      setSending(false)
    }
  }

  return { contact, set, errors, setErrors, sending, done, getTarget, showErrors, base, submit }
}

function SubmitBar({ sending, label }: { sending: boolean; label: string }) {
  return (
    <Button type="submit" size="xl" block disabled={sending}>
      {sending && <Loader2 className="animate-spin" />} {sending ? "Sending" : label}
    </Button>
  )
}

export function OwnerEnrollForm() {
  const { drones } = useBooking()
  const f = useEnrollment()
  const [drone, setDrone] = useState({
    drone_slug: "",
    other_model: "",
    serial_number: "",
    batteries: "",
    condition: "",
    ncaa_number: "",
  })
  const [photos, setPhotos] = useState<Uploaded[]>([])
  const [note, setNote] = useState("")

  // "Own this drone? Register it" links open the form with that model already chosen
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("drone")
    if (slug && drones.some((d) => d.slug === slug)) void Promise.resolve().then(() => setDrone((d) => ({ ...d, drone_slug: slug })))
  }, [drones])
  const e = f.errors
  const setD = (p: Partial<typeof drone>) => {
    setDrone((d) => ({ ...d, ...p }))
    f.setErrors((x) => {
      const n = { ...x }
      Object.keys(p).forEach((k) => delete n[`drone.${k}`])
      return n
    })
  }

  if (f.done) return <Success kind="owner" email={f.contact.email} />

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const body = {
      kind: "owner",
      ...f.base(),
      note,
      drone: { ...drone, photos: photos.map((p) => p.path) },
    }
    const parsed = ownerEnrollSchema.safeParse(body)
    if (!parsed.success) return f.showErrors(issuesToErrors(parsed.error.issues))
    void f.submit(body)
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <ContactFields v={f.contact} set={f.set} errors={e} />
      <Section step="03" title="Your drone" body="Add your main drone now. You can add more from your dashboard once you are approved.">
        <Field label="Drone model" htmlFor="d-model" error={e["drone.drone_slug"]}>
          <SelectInput id="d-model" value={drone.drone_slug} invalid={!!e["drone.drone_slug"]} onChange={(x) => setD({ drone_slug: x.target.value })}>
            <option value="">Choose the model</option>
            {drones.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
            <option value={OTHER}>Others</option>
          </SelectInput>
        </Field>
        {drone.drone_slug === OTHER && (
          <Field label="Drone brand and model" htmlFor="d-other" error={e["drone.other_model"]} hint="For example: Autel EVO Lite Plus">
            <TextInput id="d-other" value={drone.other_model} invalid={!!e["drone.other_model"]} onChange={(x) => setD({ other_model: x.target.value })} />
          </Field>
        )}
        <Field
          label="Drone photos"
          error={e["drone.photos"]}
          hint="At least 2 clear photos: the drone from above and its serial number label. JPG, PNG or HEIC, up to 5 MB each."
        >
          <FileDrop slot="drone" max={8} value={photos} onChange={(v) => (setPhotos(v), f.setErrors((x) => ({ ...x, "drone.photos": "" })))} getTarget={f.getTarget("drone")} label="Add photos" invalid={!!e["drone.photos"]} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Serial number" htmlFor="d-serial" error={e["drone.serial_number"]}>
            <TextInput id="d-serial" autoCapitalize="characters" value={drone.serial_number} invalid={!!e["drone.serial_number"]} onChange={(x) => setD({ serial_number: x.target.value })} className="font-mono" />
          </Field>
          <Field label="Number of batteries" htmlFor="d-bat" error={e["drone.batteries"]}>
            <TextInput id="d-bat" inputMode="numeric" value={drone.batteries} invalid={!!e["drone.batteries"]} onChange={(x) => setD({ batteries: x.target.value.replace(/\D/g, "").slice(0, 2) })} />
          </Field>
        </div>
        <Field label="Condition" error={e["drone.condition"]}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup">
            {DRONE_CONDITIONS.map((c) => (
              <Chip key={c} selected={drone.condition === c} onClick={() => setD({ condition: c })}>
                {c}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="NCAA drone registration number" htmlFor="d-ncaa" optional>
          <TextInput id="d-ncaa" value={drone.ncaa_number} onChange={(x) => setD({ ncaa_number: x.target.value })} className="font-mono" />
        </Field>
      </Section>
      <BankFields v={f.contact} set={f.set} errors={e} step="04" />
      <Section step="05" title="Last step">
        <Field label="Anything else we should know?" htmlFor="d-note" optional hint="Accessories you have, where you keep the drone, when you are usually free.">
          <TextArea id="d-note" value={note} maxLength={1000} onChange={(x) => setNote(x.target.value)} className="min-h-24" />
        </Field>
        <Terms v={f.contact} set={f.set} errors={e} kind="owner" />
        <SubmitBar sending={f.sending} label="Send my enrollment" />
      </Section>
    </form>
  )
}

export function FlyerEnrollForm() {
  const { drones } = useBooking()
  const f = useEnrollment()
  const [years, setYears] = useState("")
  const [canFly, setCanFly] = useState<string[]>([])
  const [otherDrones, setOtherDrones] = useState("")
  const [portfolio, setPortfolio] = useState("")
  const [idFront, setIdFront] = useState<Uploaded[]>([])
  const [idBack, setIdBack] = useState<Uploaded[]>([])
  const [licence, setLicence] = useState<Uploaded[]>([])
  const [passport, setPassport] = useState<Uploaded[]>([])
  const e = f.errors
  const clear = (k: string) => f.setErrors((x) => ({ ...x, [k]: "" }))

  if (f.done) return <Success kind="flyer" email={f.contact.email} />

  const toggle = (slug: string) => {
    setCanFly((c) => (c.includes(slug) ? c.filter((x) => x !== slug) : [...c, slug]))
    clear("drones_can_fly")
  }

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const body = {
      kind: "flyer",
      ...f.base(),
      years_experience: years,
      drones_can_fly: canFly,
      other_drones: otherDrones,
      id_front_path: idFront[0]?.path ?? "",
      id_back_path: idBack[0]?.path ?? "",
      licence_path: licence[0]?.path,
      passport_path: passport[0]?.path ?? "",
      portfolio_url: portfolio,
    }
    const parsed = flyerEnrollSchema.safeParse(body)
    if (!parsed.success) {
      const errs = issuesToErrors(parsed.error.issues)
      // Friendlier messages for missing uploads
      if (errs.id_front_path) errs.id_front_path = "Add the front of your ID"
      if (errs.id_back_path) errs.id_back_path = "Add the back of your ID"
      if (errs.passport_path) errs.passport_path = "Add a passport photo"
      return f.showErrors(errs)
    }
    void f.submit(body)
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <ContactFields v={f.contact} set={f.set} errors={e} />
      <Section step="03" title="Your flying">
        <Field label="Years of flying experience" htmlFor="f-years" error={e.years_experience}>
          <TextInput id="f-years" inputMode="numeric" placeholder="3" value={years} invalid={!!e.years_experience} onChange={(x) => (setYears(x.target.value.replace(/\D/g, "").slice(0, 2)), clear("years_experience"))} />
        </Field>
        <Field label="Drones you can fly" error={e.drones_can_fly} hint="Pick every model you are confident flying at an event.">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {drones.map((d) => (
              <Chip key={d.slug} multi selected={canFly.includes(d.slug)} onClick={() => toggle(d.slug)} className="justify-start">
                {d.name}
              </Chip>
            ))}
            <Chip multi selected={canFly.includes(OTHER)} onClick={() => toggle(OTHER)} className="justify-start">
              Others
            </Chip>
          </div>
        </Field>
        {canFly.includes(OTHER) && (
          <Field label="Which other drones?" htmlFor="f-other" error={e.other_drones} hint="For example: Autel EVO II, DJI Mavic 3">
            <TextInput id="f-other" value={otherDrones} invalid={!!e.other_drones} onChange={(x) => (setOtherDrones(x.target.value), clear("other_drones"))} />
          </Field>
        )}
        <Field label="Link to your past drone work" htmlFor="f-port" optional error={e.portfolio_url} hint="Instagram, YouTube, Google Drive or your website.">
          <TextInput id="f-port" type="url" inputMode="url" placeholder="https://" value={portfolio} invalid={!!e.portfolio_url} onChange={(x) => (setPortfolio(x.target.value), clear("portfolio_url"))} />
        </Field>
      </Section>

      <Section step="04" title="Your documents" body="A photo or PDF of each, up to 5 MB. These stay private.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Government ID, front" error={e.id_front_path} hint="NIN slip, voter's card, driver's licence or passport">
            <FileDrop slot="id_front" value={idFront} onChange={(v) => (setIdFront(v), clear("id_front_path"))} getTarget={f.getTarget("id_front")} label="Add front" invalid={!!e.id_front_path} />
          </Field>
          <Field label="Government ID, back" error={e.id_back_path}>
            <FileDrop slot="id_back" value={idBack} onChange={(v) => (setIdBack(v), clear("id_back_path"))} getTarget={f.getTarget("id_back")} label="Add back" invalid={!!e.id_back_path} />
          </Field>
          <Field label="Passport photo" error={e.passport_path} hint="A clear photo of your face on a plain background">
            <FileDrop slot="passport" value={passport} onChange={(v) => (setPassport(v), clear("passport_path"))} getTarget={f.getTarget("passport")} label="Add photo" invalid={!!e.passport_path} />
          </Field>
          <Field label="Drone pilot licence or certificate" optional>
            <FileDrop slot="licence" value={licence} onChange={setLicence} getTarget={f.getTarget("licence")} label="Add licence" />
          </Field>
        </div>
      </Section>

      <BankFields v={f.contact} set={f.set} errors={e} step="05" />
      <Section step="06" title="Last step">
        <Terms v={f.contact} set={f.set} errors={e} kind="flyer" />
        <SubmitBar sending={f.sending} label="Send my enrollment" />
      </Section>
    </form>
  )
}

export function EditorEnrollForm() {
  const f = useEnrollment()
  const [years, setYears] = useState("")
  const [tools, setTools] = useState<string[]>([])
  const [otherTools, setOtherTools] = useState("")
  const [portfolio, setPortfolio] = useState("")
  const [idFront, setIdFront] = useState<Uploaded[]>([])
  const [idBack, setIdBack] = useState<Uploaded[]>([])
  const [passport, setPassport] = useState<Uploaded[]>([])
  const e = f.errors
  const clear = (k: string) => f.setErrors((x) => ({ ...x, [k]: "" }))

  if (f.done) return <Success kind="editor" email={f.contact.email} />

  const toggle = (t: string) => {
    setTools((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]))
    clear("editing_tools")
  }

  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const body = {
      kind: "editor",
      ...f.base(),
      years_experience: years,
      editing_tools: tools,
      other_tools: otherTools,
      portfolio_url: portfolio,
      id_front_path: idFront[0]?.path ?? "",
      id_back_path: idBack[0]?.path ?? "",
      passport_path: passport[0]?.path ?? "",
    }
    const parsed = editorEnrollSchema.safeParse(body)
    if (!parsed.success) {
      const errs = issuesToErrors(parsed.error.issues)
      if (errs.id_front_path) errs.id_front_path = "Add the front of your ID"
      if (errs.id_back_path) errs.id_back_path = "Add the back of your ID"
      if (errs.passport_path) errs.passport_path = "Add a passport photo"
      return f.showErrors(errs)
    }
    void f.submit(body)
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <ContactFields v={f.contact} set={f.set} errors={e} />
      <Section step="03" title="Your editing" body="We send you drone footage from events near you. You cut it into a finished video and send back the link.">
        <Field label="Years of editing experience" htmlFor="ed-years" error={e.years_experience}>
          <TextInput id="ed-years" inputMode="numeric" placeholder="2" value={years} invalid={!!e.years_experience} onChange={(x) => (setYears(x.target.value.replace(/\D/g, "").slice(0, 2)), clear("years_experience"))} />
        </Field>
        <Field label="Software you edit with" error={e.editing_tools} hint="Pick every one you are comfortable with.">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[...EDITING_TOOLS, OTHER].map((t) => (
              <Chip key={t} multi selected={tools.includes(t)} onClick={() => toggle(t)} className="justify-start">
                {t === OTHER ? "Others" : t}
              </Chip>
            ))}
          </div>
        </Field>
        {tools.includes(OTHER) && (
          <Field label="Which other software?" htmlFor="ed-other" error={e.other_tools}>
            <TextInput id="ed-other" value={otherTools} invalid={!!e.other_tools} onChange={(x) => (setOtherTools(x.target.value), clear("other_tools"))} />
          </Field>
        )}
        <Field label="Link to videos you have edited" htmlFor="ed-port" error={e.portfolio_url} hint="Instagram, YouTube, TikTok, Google Drive or your website. We watch these before approving you.">
          <TextInput id="ed-port" type="url" inputMode="url" placeholder="https://" value={portfolio} invalid={!!e.portfolio_url} onChange={(x) => (setPortfolio(x.target.value), clear("portfolio_url"))} />
        </Field>
      </Section>

      <Section step="04" title="Your documents" body="A photo or PDF of each, up to 5 MB. These stay private.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Government ID, front" error={e.id_front_path} hint="NIN slip, voter's card, driver's licence or passport">
            <FileDrop slot="id_front" value={idFront} onChange={(v) => (setIdFront(v), clear("id_front_path"))} getTarget={f.getTarget("id_front")} label="Add front" invalid={!!e.id_front_path} />
          </Field>
          <Field label="Government ID, back" error={e.id_back_path}>
            <FileDrop slot="id_back" value={idBack} onChange={(v) => (setIdBack(v), clear("id_back_path"))} getTarget={f.getTarget("id_back")} label="Add back" invalid={!!e.id_back_path} />
          </Field>
          <Field label="Passport photo" error={e.passport_path} hint="A clear photo of your face on a plain background">
            <FileDrop slot="passport" value={passport} onChange={(v) => (setPassport(v), clear("passport_path"))} getTarget={f.getTarget("passport")} label="Add photo" invalid={!!e.passport_path} />
          </Field>
        </div>
      </Section>

      <BankFields v={f.contact} set={f.set} errors={e} step="05" />
      <Section step="06" title="Last step">
        <Terms v={f.contact} set={f.set} errors={e} kind="editor" />
        <SubmitBar sending={f.sending} label="Send my enrollment" />
      </Section>
    </form>
  )
}

export function FormIntro({ eyebrow, title, body, className }: { eyebrow: string; title: string; body: string; className?: string }) {
  return (
    <div className={cn("mb-8", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-3 text-[36px] leading-[1.04] font-semibold md:text-[52px]">{title}</h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-subtle md:text-[16.5px]">{body}</p>
    </div>
  )
}
