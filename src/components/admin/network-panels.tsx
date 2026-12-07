"use client"
import { Check, Loader2, Minus, Plus, RefreshCw, Search, Upload } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Chip, Field, SelectInput, TextArea, TextInput } from "@/components/booking/fields"
import { Pill } from "@/components/partners/pill"
import { fileType, putFile } from "@/components/partners/upload"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { NIGERIAN_STATES } from "@/lib/booking-schema"
import { CATEGORY_LABEL } from "@/lib/drones"
import { formatDateTime, formatEventDate } from "@/lib/format"
import { KIND_LABEL, type MessageAudience, type MessageLog, type PartnerDrone, type PartnerKind, type PartnerListItem, type Payout } from "@/lib/partners"
import { formatNaira } from "@/lib/site"
import type { Drone, DroneCategory } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useAdminApi } from "./admin-api"
import { PanelHeading } from "./partners-panel"

const todayISO = () => new Date().toLocaleDateString("en-CA")

// Catalogue ---------------------------------------------------------------------------------------

type CatalogueRow = Drone & { owner_count: number }
type OtherDrone = PartnerDrone & {
  partner_name: string
  partner_status: string
  photo_urls: { path: string; url: string }[]
}

export function CataloguePanel({ token }: { token: string }) {
  const api = useAdminApi(token)
  const [data, setData] = useState<{ catalogue: CatalogueRow[]; others: OtherDrone[] } | null>(null)
  const [fleet, setFleet] = useState<Record<string, number>>({})

  const load = useCallback(async () => {
    try {
      const j = await api<{ catalogue: CatalogueRow[]; others: OtherDrone[] }>("/api/admin/catalogue")
      setData(j)
      setFleet(Object.fromEntries(j.catalogue.map((c) => [c.slug, c.fleet_count ?? 0])))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load")
    }
  }, [api])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  const saveFleet = async (slug: string) => {
    try {
      await api("/api/admin/catalogue", "POST", { action: "fleet", slug, count: fleet[slug] ?? 0 })
      toast.success("Saved. The public site updates now.")
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save")
    }
  }

  return (
    <div>
      <PanelHeading
        eyebrow="Catalogue"
        title="Drone catalogue"
        body="Each model shows how many are available: drones we own plus approved owner drones marked Available. Models with none show Coming soon."
        action={
          <Button variant="outline" size="md" onClick={load}>
            <RefreshCw /> Refresh
          </Button>
        }
      />
      {!data ? (
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-3xl" />
          ))}
        </div>
      ) : (
        <>
          {data.others.length > 0 && (
            <section className="mt-6">
              <p className="eyebrow mb-3">Flagged: Others drones from owners · {data.others.length}</p>
              <div className="flex flex-col gap-3">
                {data.others.map((d) => (
                  <OtherCard key={d.id} d={d} catalogue={data.catalogue} api={api} onDone={load} />
                ))}
              </div>
            </section>
          )}
          <section className="mt-8">
            <p className="eyebrow mb-3">Models on the site · {data.catalogue.length}</p>
            <div className="grid gap-3 md:grid-cols-2">
              {data.catalogue.map((c) => {
                const count = c.available_count ?? 0
                const changed = (fleet[c.slug] ?? 0) !== (c.fleet_count ?? 0)
                return (
                  <div key={c.slug} className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.image} alt="" className="size-16 shrink-0 rounded-2xl bg-surface-2 object-contain p-1" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold">{c.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Pill className={count ? "bg-signal/15 text-signal-ink" : "bg-fg/10 text-fg/70"}>{count ? `${count} available` : "Coming soon"}</Pill>
                        <span className="text-[12px] text-subtle">
                          {c.owner_count} owner drone{c.owner_count === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="font-mono text-[10px] tracking-wider text-subtle uppercase">Ours</span>
                      <div className="flex items-center gap-1">
                        <button
                          aria-label="One less"
                          onClick={() => setFleet({ ...fleet, [c.slug]: Math.max(0, (fleet[c.slug] ?? 0) - 1) })}
                          className="grid size-8 place-items-center rounded-full border border-line active:scale-90"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono text-[14px]">{fleet[c.slug] ?? 0}</span>
                        <button
                          aria-label="One more"
                          onClick={() => setFleet({ ...fleet, [c.slug]: (fleet[c.slug] ?? 0) + 1 })}
                          className="grid size-8 place-items-center rounded-full border border-line active:scale-90"
                        >
                          <Plus className="size-3.5" />
                        </button>
                        {changed && (
                          <button aria-label="Save" onClick={() => saveFleet(c.slug)} className="grid size-8 place-items-center rounded-full bg-signal text-ink active:scale-90">
                            <Check className="size-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function OtherCard({ d, catalogue, api, onDone }: { d: OtherDrone; catalogue: CatalogueRow[]; api: ReturnType<typeof useAdminApi>; onDone: () => void }) {
  const [mode, setMode] = useState<"idle" | "add" | "link">("idle")
  const [busy, setBusy] = useState(false)
  const [photo, setPhoto] = useState(d.photo_urls[0]?.path ?? "")
  const [ownImage, setOwnImage] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [linkSlug, setLinkSlug] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)
  const [v, setV] = useState({
    name: d.other_model ?? "",
    tagline: "",
    category: "compact" as DroneCategory,
    camera: "",
    video: "",
    flight_time: "",
    weight: "",
    range: "",
  })
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })

  const uploadOwn = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      const target = await api<{ url: string; path: string; publicUrl: string }>("/api/admin/catalogue/upload", "POST", {
        contentType: fileType(file),
        size: file.size,
      })
      await putFile(file, target, () => {})
      setOwnImage(target.publicUrl)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed")
    } finally {
      setUploading(false)
    }
  }

  const add = async () => {
    setBusy(true)
    try {
      await api("/api/admin/catalogue", "POST", {
        action: "add_other",
        drone_id: d.id,
        ...v,
        ...(ownImage ? { image_url: ownImage } : { photo_path: photo }),
      })
      toast.success(`${v.name} is now in the catalogue and linked to ${d.partner_name}`)
      onDone()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add")
    } finally {
      setBusy(false)
    }
  }

  const link = async () => {
    setBusy(true)
    try {
      await api("/api/admin/catalogue", "POST", { action: "link", drone_id: d.id, slug: linkSlug })
      toast.success("Linked")
      onDone()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not link")
    } finally {
      setBusy(false)
    }
  }

  const ready = v.name.length >= 3 && v.tagline.length >= 3 && v.camera && v.video && v.flight_time && v.weight && v.range

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-amber-400/40 bg-surface p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[16px] font-semibold">{d.other_model}</p>
          <p className="text-[12.5px] text-subtle">
            From {d.partner_name} ({d.partner_status}) · {d.condition} · Serial {d.serial_number}
          </p>
        </div>
        {mode === "idle" && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setMode("add")}>
              <Plus /> Add to catalogue
            </Button>
            <Button variant="outline" size="sm" onClick={() => setMode("link")}>
              Same as a listed model
            </Button>
          </div>
        )}
      </div>
      {mode === "link" && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <SelectInput value={linkSlug} onChange={(e) => setLinkSlug(e.target.value)} aria-label="Catalogue model">
            <option value="">Choose the matching model</option>
            {catalogue.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </SelectInput>
          <div className="flex gap-2">
            <Button size="lg" disabled={!linkSlug || busy} onClick={link}>
              Link
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setMode("idle")}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {mode === "add" && (
        <div className="flex flex-col gap-4">
          <Field label="Photo for the site" hint="Pick one of the owner's photos, or upload a clean product photo.">
            <div className="flex flex-wrap gap-2">
              {d.photo_urls.map((ph) => (
                <button
                  key={ph.path}
                  type="button"
                  onClick={() => (setPhoto(ph.path), setOwnImage(null))}
                  className={cn("overflow-hidden rounded-xl border-2", !ownImage && photo === ph.path ? "border-signal" : "border-transparent")}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.url} alt="" className="size-20 object-cover" />
                </button>
              ))}
              {ownImage && (
                <span className="overflow-hidden rounded-xl border-2 border-signal">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ownImage} alt="" className="size-20 object-contain" />
                </span>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="grid size-20 place-items-center rounded-xl border border-dashed border-fg/25 text-subtle"
                aria-label="Upload a photo"
              >
                {uploading ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5" />}
              </button>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => uploadOwn(e.target.files?.[0])} />
            </div>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor={`n-${d.id}`}>
              <TextInput id={`n-${d.id}`} value={v.name} onChange={set("name")} />
            </Field>
            <Field label="Type" htmlFor={`c-${d.id}`}>
              <SelectInput id={`c-${d.id}`} value={v.category} onChange={set("category")}>
                {Object.entries(CATEGORY_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </div>
          <Field label="One line description" htmlFor={`t-${d.id}`}>
            <TextInput id={`t-${d.id}`} placeholder="Sharp 6K video with a big sensor" value={v.tagline} onChange={set("tagline")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["camera", "Camera", "1 inch CMOS, 20 MP"],
                ["video", "Video", "4K at 60 fps"],
                ["flight_time", "Flight time", "40 min"],
                ["weight", "Weight", "835 g"],
                ["range", "Range", "Up to 12 km"],
              ] as const
            ).map(([k, label, ph]) => (
              <Field key={k} label={label} htmlFor={`${k}-${d.id}`}>
                <TextInput id={`${k}-${d.id}`} placeholder={ph} value={v[k]} onChange={set(k)} />
              </Field>
            ))}
          </div>
          <div className="flex gap-2">
            <Button size="lg" disabled={!ready || busy || uploading} onClick={add}>
              {busy && <Loader2 className="animate-spin" />} Add to catalogue
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setMode("idle")}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// Payouts -----------------------------------------------------------------------------------------

interface PayoutsData {
  payouts: (Payout & { partner_name: string; partner_kind: PartnerKind; partner_state: string; account_masked: string; booking_reference: string })[]
  unpaid: { assignment_id: string; partner_id: string; partner_name: string; role: PartnerKind; fee: number | null; booking_reference: string; event_date: string }[]
  partners: { id: string; full_name: string; kind: PartnerKind }[]
}

export function PayoutsPanel({ token }: { token: string }) {
  const api = useAdminApi(token)
  const [data, setData] = useState<PayoutsData | null>(null)
  const [q, setQ] = useState("")
  const [form, setForm] = useState({ partner_id: "", assignment_id: "", amount: "", paid_on: todayISO(), reference: "", note: "" })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setData(await api<PayoutsData>("/api/admin/payouts"))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load")
    }
  }, [api])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  const month = todayISO().slice(0, 7)
  const total = data?.payouts.reduce((s, p) => s + p.amount, 0) ?? 0
  const thisMonth = data?.payouts.filter((p) => p.paid_on.startsWith(month)).reduce((s, p) => s + p.amount, 0) ?? 0
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (data?.payouts ?? []).filter((p) => !t || [p.partner_name, p.reference, p.booking_reference, p.partner_state].some((x) => x.toLowerCase().includes(t)))
  }, [data, q])

  const record = async () => {
    setBusy(true)
    try {
      await api("/api/admin/payouts", "POST", {
        partner_id: form.partner_id,
        assignment_id: form.assignment_id || null,
        amount: Number(form.amount || 0),
        paid_on: form.paid_on,
        reference: form.reference,
        note: form.note || null,
      })
      toast.success("Payout recorded and emailed")
      setForm({ partner_id: "", assignment_id: "", amount: "", paid_on: todayISO(), reference: "", note: "" })
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not record")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PanelHeading eyebrow="Payouts" title="Money paid out" body="Every payment to owners, Flyers and editors. Each one is emailed to them and shows in their payment history." />
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[
          ["Paid in total", formatNaira(total)],
          ["Paid this month", formatNaira(thisMonth)],
          ["Completed jobs not paid", String(data?.unpaid.length ?? 0)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-3xl border border-line bg-surface p-4">
            <p className="font-mono text-[10.5px] tracking-[0.14em] text-subtle uppercase">{k}</p>
            <p className="mt-2 font-heading text-[24px] font-semibold">{v}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          {data && data.unpaid.length > 0 && (
            <section>
              <p className="eyebrow mb-3">Completed, not paid yet</p>
              <div className="flex flex-col gap-2">
                {data.unpaid.map((u) => (
                  <div key={u.assignment_id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-400/40 bg-surface p-4">
                    <div className="text-[13.5px]">
                      <p className="font-semibold">
                        {u.partner_name} <span className="font-normal text-subtle">({KIND_LABEL[u.role]})</span>
                      </p>
                      <p className="text-subtle">
                        <span className="font-mono">{u.booking_reference}</span> · {u.event_date && formatEventDate(u.event_date, { short: true })}
                        {u.fee ? ` · Fee ${formatNaira(u.fee)}` : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setForm({ ...form, partner_id: u.partner_id, assignment_id: u.assignment_id, amount: u.fee ? String(u.fee) : "" })}
                    >
                      Pay this
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle" />
              <TextInput placeholder="Search name, reference or state" value={q} onChange={(e) => setQ(e.target.value)} className="pl-11" />
            </div>
            {!data ? (
              <Skeleton className="h-40 rounded-3xl" />
            ) : shown.length ? (
              <ul className="divide-y divide-line rounded-3xl border border-line bg-surface">
                {shown.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-4 p-4">
                    <div className="min-w-0 text-[13.5px]">
                      <p className="font-semibold">
                        {p.partner_name} <span className="font-normal text-subtle">({KIND_LABEL[p.partner_kind]}, {p.partner_state})</span>
                      </p>
                      <p className="truncate font-mono text-[12px] text-subtle">
                        {formatEventDate(p.paid_on, { short: true })} · Ref {p.reference}
                        {p.booking_reference ? ` · ${p.booking_reference}` : ""} · {p.account_masked}
                      </p>
                    </div>
                    <p className="shrink-0 font-mono text-[15px] font-semibold text-signal-ink">{formatNaira(p.amount)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-3xl border border-dashed border-fg/15 py-12 text-center text-subtle">No payouts yet.</p>
            )}
          </section>
        </div>

        <section className="flex h-fit flex-col gap-4 rounded-[28px] border border-signal/30 bg-signal/[0.04] p-5 lg:sticky lg:top-24">
          <p className="eyebrow">Record a payout</p>
          <Field label="Paid to" htmlFor="po-who">
            <SelectInput id="po-who" value={form.partner_id} onChange={(e) => setForm({ ...form, partner_id: e.target.value, assignment_id: "" })}>
              <option value="">Choose a person</option>
              {data?.partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({KIND_LABEL[p.kind]})
                </option>
              ))}
            </SelectInput>
          </Field>
          {form.assignment_id && <p className="-mt-2 text-[12.5px] text-subtle">For a completed job. Clear by choosing the person again.</p>}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount in naira" htmlFor="po-amt">
              <TextInput id="po-amt" inputMode="numeric" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/\D/g, "") })} className="font-mono" />
            </Field>
            <Field label="Date paid" htmlFor="po-date">
              <TextInput id="po-date" type="date" value={form.paid_on} onChange={(e) => setForm({ ...form, paid_on: e.target.value })} />
            </Field>
          </div>
          <Field label="Transfer reference" htmlFor="po-ref">
            <TextInput id="po-ref" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="font-mono" />
          </Field>
          <Field label="Note" htmlFor="po-note" optional>
            <TextInput id="po-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </Field>
          <Button size="lg" block disabled={busy || !form.partner_id || !form.amount || form.reference.length < 3} onClick={record}>
            {busy && <Loader2 className="animate-spin" />} Record and email them
          </Button>
        </section>
      </div>
    </div>
  )
}

// Messages ----------------------------------------------------------------------------------------

const AUDIENCES: { id: MessageAudience; label: string }[] = [
  { id: "one", label: "One person" },
  { id: "owners", label: "All owners" },
  { id: "flyers", label: "All Flyers" },
  { id: "editors", label: "All editors" },
  { id: "state", label: "Everyone in a state" },
  { id: "everyone", label: "Everyone" },
]
const AUDIENCE_LABEL = Object.fromEntries(AUDIENCES.map((a) => [a.id, a.label])) as Record<MessageAudience, string>

export function MessagesPanel({ token }: { token: string }) {
  const api = useAdminApi(token)
  const [log, setLog] = useState<MessageLog[] | null>(null)
  const [people, setPeople] = useState<PartnerListItem[]>([])
  const [v, setV] = useState<{ audience: MessageAudience; target: string; subject: string; body: string }>({ audience: "owners", target: "", subject: "", body: "" })
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const load = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([api<{ messages: MessageLog[] }>("/api/admin/messages"), api<{ partners: PartnerListItem[] }>("/api/admin/partners")])
      setLog(m.messages)
      setPeople(p.partners)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load")
    }
  }, [api])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  const approved = people.filter((p) => p.status === "approved")
  const reach = new Set(
    (v.audience === "one"
      ? people.filter((p) => p.id === v.target)
      : v.audience === "owners"
        ? approved.filter((p) => p.kind === "owner")
        : v.audience === "flyers"
          ? approved.filter((p) => p.kind === "flyer")
          : v.audience === "editors"
            ? approved.filter((p) => p.kind === "editor")
          : v.audience === "state"
            ? approved.filter((p) => p.state === v.target)
            : approved
    ).map((p) => p.email),
  ).size

  const send = async () => {
    setBusy(true)
    try {
      const j = await api<{ log: MessageLog; messages: MessageLog[] }>("/api/admin/messages", "POST", { ...v, target: v.target || null })
      setLog(j.messages)
      toast.success(`Sent to ${j.log.recipients} ${j.log.recipients === 1 ? "person" : "people"}${j.log.failed ? `, ${j.log.failed} failed` : ""}`)
      setV({ ...v, subject: "", body: "" })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send")
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  const ready = v.subject.trim().length >= 3 && v.body.trim().length >= 5 && reach > 0

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
      <div>
        <PanelHeading eyebrow="Messages" title="Email owners, Flyers and editors" body="Messages go out from the website in the Astro_Fly email design. Bulk emails only go to approved people." />
        <p className="eyebrow mt-8 mb-3">Sent messages</p>
        {!log ? (
          <Skeleton className="h-40 rounded-3xl" />
        ) : log.length ? (
          <ul className="flex flex-col gap-2.5">
            {log.map((m) => (
              <li key={m.id} className="rounded-3xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[14.5px] font-semibold">{m.subject}</p>
                  <p className="font-mono text-[11px] text-subtle">{formatDateTime(m.created_at)}</p>
                </div>
                <p className="mt-1 text-[12.5px] text-subtle">
                  To {m.audience === "one" || m.audience === "state" ? m.target : AUDIENCE_LABEL[m.audience]} · {m.recipients} sent
                  {m.failed ? ` · ${m.failed} failed` : ""} · by {m.sent_by}
                </p>
                <p className="mt-2 line-clamp-3 text-[13px] whitespace-pre-line text-fg/80">{m.body}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-3xl border border-dashed border-fg/15 py-12 text-center text-subtle">No messages sent yet.</p>
        )}
      </div>

      <section className="flex h-fit flex-col gap-4 rounded-[28px] border border-signal/30 bg-signal/[0.04] p-5 lg:sticky lg:top-24">
        <p className="eyebrow">New message</p>
        <Field label="Send to">
          <div className="flex flex-wrap gap-2">
            {AUDIENCES.map((a) => (
              <Chip key={a.id} selected={v.audience === a.id} onClick={() => (setV({ ...v, audience: a.id, target: "" }), setConfirming(false))} className="min-h-10 py-1.5 text-[13px]">
                {a.label}
              </Chip>
            ))}
          </div>
        </Field>
        {v.audience === "one" && (
          <Field label="Person" htmlFor="ms-one">
            <SelectInput id="ms-one" value={v.target} onChange={(e) => setV({ ...v, target: e.target.value })}>
              <option value="">Choose a person</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({KIND_LABEL[p.kind]}, {p.status})
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
        {v.audience === "state" && (
          <Field label="State" htmlFor="ms-state">
            <SelectInput id="ms-state" value={v.target} onChange={(e) => setV({ ...v, target: e.target.value })}>
              <option value="">Choose a state</option>
              {NIGERIAN_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectInput>
          </Field>
        )}
        <Field label="Subject" htmlFor="ms-sub">
          <TextInput id="ms-sub" value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} />
        </Field>
        <Field label="Message" htmlFor="ms-body" hint="Each person is greeted by their first name.">
          <TextArea id="ms-body" value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} className="min-h-40" />
        </Field>
        <p className="text-[13px] text-subtle">
          Will reach <span className="font-semibold text-fg">{reach}</span> {reach === 1 ? "person" : "people"}.
        </p>
        {confirming ? (
          <div className="flex gap-2">
            <Button size="lg" disabled={busy} onClick={send}>
              {busy && <Loader2 className="animate-spin" />} Yes, send to {reach}
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setConfirming(false)}>
              Back
            </Button>
          </div>
        ) : (
          <Button size="lg" block disabled={!ready} onClick={() => (reach > 1 ? setConfirming(true) : send())}>
            Send email
          </Button>
        )}
      </section>
    </div>
  )
}
