"use client"
import { FileText, Loader2, RefreshCw, Search } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { Field, SelectInput, TextArea, TextInput } from "@/components/booking/fields"
import { useBooking } from "@/components/booking/booking-provider"
import { Pill } from "@/components/partners/pill"
import { Button } from "@/components/ui/button"
import { Sheet } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { NIGERIAN_STATES } from "@/lib/booking-schema"
import { formatDateTime, formatEventDate } from "@/lib/format"
import {
  ASSIGNMENT_LABEL,
  displayPhone,
  KIND_LABEL,
  NIGERIAN_BANKS,
  PARTNER_STATUS_LABEL,
  PARTNER_STATUSES,
  type Assignment,
  type BankRequest,
  type Partner,
  type PartnerDrone,
  type PartnerKind,
  type PartnerListItem,
  type PartnerStatus,
  type Payout,
} from "@/lib/partners"
import { formatNaira } from "@/lib/site"
import { cn } from "@/lib/utils"
import { useAdminApi, type AdminApi } from "./admin-api"

export const PARTNER_STYLE: Record<PartnerStatus, string> = {
  pending: "bg-amber-400/15 text-amber-600 dark:text-amber-300",
  approved: "bg-signal/15 text-signal-ink",
  rejected: "bg-destructive/15 text-destructive",
  suspended: "bg-orange-400/15 text-orange-600 dark:text-orange-300",
  removed: "bg-fg/10 text-fg/60",
}

export function PanelHeading({ eyebrow, title, body, action }: { eyebrow: string; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 text-[32px] font-semibold md:text-[40px]">{title}</h1>
        {body && <p className="mt-1.5 max-w-xl text-[14.5px] text-subtle">{body}</p>}
      </div>
      {action}
    </div>
  )
}

export function PartnerRow({ p, onOpen }: { p: PartnerListItem; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 rounded-3xl border border-line bg-surface p-4 text-left transition hover:border-signal/40 active:scale-[0.99] md:grid-cols-[auto_1.4fr_1fr_1fr_auto] md:p-5"
    >
      <span className="grid size-11 place-items-center rounded-full bg-signal/12 font-heading text-[16px] font-semibold text-signal-ink uppercase">
        {p.full_name[0]}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[14.5px] font-semibold">{p.full_name}</span>
        <span className="block truncate text-[12.5px] text-subtle">
          {displayPhone(p.phone)} · {p.email}
        </span>
      </span>
      <span className="justify-self-end md:order-last">
        <Pill className={PARTNER_STYLE[p.status]}>{PARTNER_STATUS_LABEL[p.status]}</Pill>
      </span>
      <span className="col-span-3 col-start-2 text-[13px] text-subtle md:col-span-1 md:col-start-auto">
        {p.city}, {p.state}
      </span>
      <span className="col-span-3 col-start-2 font-mono text-[12px] text-subtle md:col-span-1 md:col-start-auto">
        {p.bank_name.split(" (")[0]} {p.account_masked}
        {p.kind === "owner" ? ` · ${p.drones_count} drone${p.drones_count === 1 ? "" : "s"}` : ""} · {p.jobs_count} job{p.jobs_count === 1 ? "" : "s"}
        {p.rating_count ? ` · ★ ${p.rating_avg} (${p.rating_count})` : ""}
      </span>
    </button>
  )
}

/** Drone Owners and Flyers tabs: search, filter by state and status, open a person. */
export function PartnersPanel({ token, kind }: { token: string; kind: PartnerKind }) {
  const api = useAdminApi(token)
  const [list, setList] = useState<PartnerListItem[] | null>(null)
  const [status, setStatus] = useState<PartnerStatus | "all">("all")
  const [state, setState] = useState("")
  const [q, setQ] = useState("")
  const [open, setOpen] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const j = await api<{ partners: PartnerListItem[] }>(`/api/admin/partners?kind=${kind}`)
      setList(j.partners)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load")
    }
  }, [api, kind])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: list?.length ?? 0 }
    PARTNER_STATUSES.forEach((s) => (c[s] = list?.filter((p) => p.status === s).length ?? 0))
    return c
  }, [list])

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (list ?? [])
      .filter((p) => status === "all" || p.status === status)
      .filter((p) => !state || p.state === state)
      .filter((p) => !term || [p.full_name, p.email, p.phone, p.city, displayPhone(p.phone)].some((x) => x.toLowerCase().includes(term)))
  }, [list, status, state, q])

  return (
    <div>
      <PanelHeading
        eyebrow={kind === "owner" ? "Drone Owners" : kind === "flyer" ? "Flyers" : "Editors"}
        title={kind === "owner" ? "Drone owners" : kind === "flyer" ? "Flyers" : "Video editors"}
        body={
          kind === "owner"
            ? "People whose drones we book out. Tap someone to see their drones, documents and payouts."
            : kind === "flyer"
              ? "People who fly for us. Tap someone to see their ID, licence, jobs and payouts."
              : "People who edit the footage. Editing jobs go to every approved editor in the customer's state, and the first to accept gets it."
        }
        action={
          <Button variant="outline" size="md" onClick={load}>
            <RefreshCw /> Refresh
          </Button>
        }
      />
      <div className="mt-6 flex flex-wrap gap-2">
        {(["all", ...PARTNER_STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition active:scale-95",
              status === s ? "border-signal bg-signal/10" : "border-line bg-surface hover:border-fg/25",
            )}
          >
            {s === "all" ? "All" : PARTNER_STATUS_LABEL[s]}
            <span className="font-mono text-[11px] text-subtle">{counts[s]}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle" />
          <TextInput placeholder="Search name, email, phone or city" value={q} onChange={(e) => setQ(e.target.value)} className="pl-11" />
        </div>
        <SelectInput value={state} onChange={(e) => setState(e.target.value)} aria-label="Filter by state">
          <option value="">All states</option>
          {NIGERIAN_STATES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectInput>
      </div>
      <div className="mt-5 flex flex-col gap-2.5">
        {!list ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-3xl" />)
        ) : shown.length ? (
          shown.map((p) => <PartnerRow key={p.id} p={p} onOpen={() => setOpen(p.id)} />)
        ) : (
          <p className="rounded-3xl border border-dashed border-fg/15 py-16 text-center text-subtle">Nobody here yet.</p>
        )}
      </div>
      <PartnerDetail id={open} api={api} onClose={() => setOpen(null)} onChanged={load} />
    </div>
  )
}

interface Detail {
  partner: Partner
  drones: (PartnerDrone & { label: string })[]
  bankRequests: BankRequest[]
  assignments: (Assignment & { booking_reference: string; event_date: string; event_type: string })[]
  payouts: Payout[]
  files: Record<string, string>
  rating?: { average: number; count: number } | null
}

function Doc({ label, url, path }: { label: string; url?: string; path: string | null }) {
  if (!path) return null
  const pdf = path.endsWith(".pdf")
  const heic = /\.hei[cf]$/.test(path)
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="group flex flex-col gap-1.5">
      <span className="relative block aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-surface-2 transition group-hover:border-signal/50">
        {url && !pdf && !heic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center">
            <FileText className="size-7 text-signal-ink" />
          </span>
        )}
      </span>
      <span className="text-[12px] text-subtle">{label}</span>
    </a>
  )
}

/** Everything about one owner or Flyer, with every admin action. Used by the lists and Pending Approvals. */
export function PartnerDetail({ id, api, onClose, onChanged }: { id: string | null; api: AdminApi; onClose: () => void; onChanged: () => void }) {
  const { drones: catalogue } = useBooking()
  const [data, setData] = useState<Detail | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)
  const [mail, setMail] = useState({ subject: "", body: "" })

  const load = useCallback(async () => {
    if (!id) return
    try {
      setData(await api<Detail>(`/api/admin/partners/${id}`))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load")
    }
  }, [id, api])
  useEffect(() => {
    void Promise.resolve().then(() => {
      setRejecting(false)
      setConfirmDelete(false)
      setEditing(false)
      setReason("")
      return load()
    })
  }, [load])

  const act = async (action: string, extra: object = {}, done?: string) => {
    if (!id) return
    setBusy(action)
    try {
      const j = await api<{ emailed?: boolean }>(`/api/admin/partners/${id}`, "PATCH", { action, ...extra })
      toast.success(done ?? (j.emailed === false ? "Saved, but the email could not be sent" : "Saved"))
      setRejecting(false)
      setEditing(false)
      await load()
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save")
    } finally {
      setBusy(null)
    }
  }

  const destroy = async () => {
    if (!id) return
    setBusy("delete")
    try {
      await api(`/api/admin/partners/${id}`, "DELETE")
      toast.success("Deleted with all their files")
      onChanged()
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete")
    } finally {
      setBusy(null)
    }
  }

  const sendMail = async () => {
    if (!id) return
    setBusy("mail")
    try {
      await api("/api/admin/messages", "POST", { audience: "one", target: id, ...mail })
      toast.success("Email sent")
      setMail({ subject: "", body: "" })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send")
    } finally {
      setBusy(null)
    }
  }

  const p = data?.partner.id === id ? data?.partner : undefined

  return (
    <Sheet open={!!id} onClose={onClose} width="640px" title={p ? `${KIND_LABEL[p.kind]}: ${p.full_name}` : "Loading"}>
      {!p || !data ? (
        <div className="flex flex-col gap-3 p-5">
          <Skeleton className="h-24 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      ) : (
        <div className="flex flex-col gap-6 p-5 pb-12">
          <section className="rounded-3xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[18px] font-semibold">{p.full_name}</p>
                <p className="truncate text-[13.5px] text-subtle">{p.email}</p>
              </div>
              <Pill className={PARTNER_STYLE[p.status]}>{PARTNER_STATUS_LABEL[p.status]}</Pill>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`tel:${p.phone}`} className="rounded-full border border-line px-3.5 py-2 text-[13px] font-medium hover:border-signal/50">
                Call {displayPhone(p.phone)}
              </a>
              <a
                href={`https://wa.me/${p.whatsapp.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-[#25D366] px-3.5 py-2 text-[13px] font-semibold text-white"
              >
                WhatsApp
              </a>
            </div>
            {p.rejection_reason && p.status === "rejected" && <p className="mt-3 text-[13px] text-subtle">Rejected: {p.rejection_reason}</p>}
          </section>

          {/* Decisions */}
          <section className="flex flex-col gap-3 rounded-3xl border border-signal/30 bg-signal/[0.04] p-5">
            <p className="eyebrow">Actions</p>
            {rejecting ? (
              <>
                <Field label="Reason for the applicant" htmlFor="rj" hint="Sent to them in a polite email.">
                  <TextArea id="rj" value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-24" />
                </Field>
                <div className="flex gap-2">
                  <Button variant="danger" size="md" disabled={!!busy || reason.trim().length < 5} onClick={() => act("reject", { reason }, "Rejected and emailed")}>
                    {busy === "reject" && <Loader2 className="animate-spin" />} Reject and email
                  </Button>
                  <Button variant="ghost" size="md" onClick={() => setRejecting(false)}>
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(p.status === "pending" || p.status === "rejected") && (
                  <Button size="md" disabled={!!busy} onClick={() => act("approve", {}, "Approved. They got an email to set their password.")}>
                    {busy === "approve" && <Loader2 className="animate-spin" />} Approve
                  </Button>
                )}
                {p.status === "pending" && (
                  <Button variant="danger" size="md" disabled={!!busy} onClick={() => setRejecting(true)}>
                    Reject
                  </Button>
                )}
                {p.status === "approved" && (
                  <>
                    <Button variant="outline" size="md" disabled={!!busy} onClick={() => act("resend", {}, "Sign in link sent")}>
                      {busy === "resend" && <Loader2 className="animate-spin" />} Resend sign in link
                    </Button>
                    <Button variant="outline" size="md" disabled={!!busy} onClick={() => act("suspend", {}, "Suspended. Their open jobs were withdrawn.")}>
                      Suspend
                    </Button>
                  </>
                )}
                {(p.status === "suspended" || p.status === "removed") && (
                  <Button size="md" disabled={!!busy} onClick={() => act("reactivate", {}, "Active again")}>
                    Reactivate
                  </Button>
                )}
                {p.status !== "removed" && p.status !== "pending" && (
                  <Button variant="outline" size="md" disabled={!!busy} onClick={() => act("remove", {}, "Removed. Their history is kept.")}>
                    Remove
                  </Button>
                )}
                <Button variant="ghost" size="md" onClick={() => setEditing((v) => !v)}>
                  {editing ? "Close edit" : "Edit details"}
                </Button>
              </div>
            )}
          </section>

          {editing && <EditPartner p={p} busy={busy === "edit"} onSave={(patch) => act("edit", { patch }, "Details saved")} />}

          <dl className="divide-y divide-line rounded-3xl border border-line bg-surface/60 px-5 text-[14px]">
            {(
              [
                ["Phone", displayPhone(p.phone)],
                ["WhatsApp", displayPhone(p.whatsapp)],
                ["Address", `${p.address}, ${p.city}, ${p.state}`],
                ...(p.kind === "flyer"
                  ? [
                      ["Experience", `${p.years_experience ?? 0} years`],
                      [
                        "Can fly",
                        [
                          ...p.drones_can_fly.filter((d) => d !== "other").map((s) => catalogue.find((c) => c.slug === s)?.name ?? s),
                          ...(p.other_drones ? [p.other_drones] : []),
                        ].join(", ") || "Not given",
                      ],
                      ["Past work", p.portfolio_url ?? "Not given"],
                    ]
                  : p.kind === "editor"
                    ? [
                        ["Experience", `${p.years_experience ?? 0} years`],
                        ["Edits with", (p.editing_tools ?? []).join(", ") || "Not given"],
                        ["Past work", p.portfolio_url ?? "Not given"],
                      ]
                    : []),
                ["Bank", p.bank_name],
                ["Account number", p.account_number],
                ["Account name", p.account_name],
                ...(p.note ? [["Their note", p.note]] : []),
                ...(p.unavailable_dates.length ? [["Not free on", p.unavailable_dates.map((d) => formatEventDate(d, { short: true })).join(", ")]] : []),
                ...(p.kind !== "owner"
                  ? [["Customer rating", data.rating ? `★ ${data.rating.average} of 5 from ${data.rating.count} rating${data.rating.count === 1 ? "" : "s"}` : "No ratings yet"]]
                  : []),
                ["Applied", formatDateTime(p.created_at)],
                ...(p.admin_note ? [["Team note", p.admin_note]] : []),
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 py-3">
                <dt className="shrink-0 text-subtle">{k}</dt>
                <dd className={cn("text-right break-words", k === "Account number" && "font-mono")}>
                  {k === "Past work" && v.startsWith("http") ? (
                    <a href={v} target="_blank" rel="noopener noreferrer" className="text-signal-ink underline">
                      Open link
                    </a>
                  ) : (
                    v
                  )}
                </dd>
              </div>
            ))}
          </dl>

          {p.kind !== "owner" && (
            <section>
              <p className="eyebrow mb-3">Documents</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Doc label="ID front" path={p.id_front_path} url={p.id_front_path ? data.files[p.id_front_path] : undefined} />
                <Doc label="ID back" path={p.id_back_path} url={p.id_back_path ? data.files[p.id_back_path] : undefined} />
                <Doc label="Passport photo" path={p.passport_path} url={p.passport_path ? data.files[p.passport_path] : undefined} />
                {p.kind === "flyer" && <Doc label="Licence" path={p.licence_path} url={p.licence_path ? data.files[p.licence_path] : undefined} />}
              </div>
              {p.kind === "flyer" && !p.licence_path && <p className="mt-2 text-[12.5px] text-subtle">No licence uploaded.</p>}
            </section>
          )}

          {data.drones.length > 0 && (
            <section className="flex flex-col gap-3">
              <p className="eyebrow">Drones</p>
              {data.drones.map((d) => (
                <div key={d.id} className="rounded-3xl border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[15px] font-semibold">{d.label}</p>
                    <span className="flex gap-1.5">
                      <Pill className={d.review_status === "approved" ? "bg-signal/15 text-signal-ink" : d.review_status === "pending" ? "bg-amber-400/15 text-amber-600 dark:text-amber-300" : "bg-destructive/15 text-destructive"}>
                        {d.review_status}
                      </Pill>
                      <Pill className="bg-fg/10 text-fg/80">{d.available ? "Available" : "Unavailable"}</Pill>
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[12px] text-subtle">
                    Serial {d.serial_number} · {d.batteries} batteries · {d.condition}
                    {d.ncaa_number ? ` · NCAA ${d.ncaa_number}` : ""}
                  </p>
                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {d.photos.map((ph, i) => (
                      <Doc key={ph} label={`Photo ${i + 1}`} path={ph} url={data.files[ph]} />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {data.bankRequests.length > 0 && (
            <section>
              <p className="eyebrow mb-3">Bank change requests</p>
              <ul className="divide-y divide-line rounded-3xl border border-line bg-surface/60 px-5 text-[13.5px]">
                {data.bankRequests.map((r) => (
                  <li key={r.id} className="flex justify-between gap-4 py-3">
                    <span>
                      {r.bank_name}, <span className="font-mono">{r.account_number}</span>, {r.account_name}
                    </span>
                    <span className="shrink-0 text-subtle">{r.status}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <p className="eyebrow mb-3">Jobs and payouts</p>
            {data.assignments.length ? (
              <ul className="divide-y divide-line rounded-3xl border border-line bg-surface/60 px-5 text-[13.5px]">
                {data.assignments.map((a) => (
                  <li key={a.id} className="flex justify-between gap-4 py-3">
                    <span>
                      <span className="font-mono text-signal-ink">{a.booking_reference}</span> {a.event_type},{" "}
                      {a.event_date && formatEventDate(a.event_date, { short: true })}
                    </span>
                    <span className="shrink-0 text-subtle">{ASSIGNMENT_LABEL[a.status]}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-subtle">No jobs yet.</p>
            )}
            {data.payouts.length > 0 && (
              <p className="mt-3 text-[13.5px]">
                Paid in total: <span className="font-mono font-semibold">{formatNaira(data.payouts.reduce((s, x) => s + x.amount, 0))}</span> in{" "}
                {data.payouts.length} payout{data.payouts.length === 1 ? "" : "s"}
              </p>
            )}
          </section>

          <section className="flex flex-col gap-4 rounded-3xl border border-line bg-surface/60 p-5">
            <p className="eyebrow">Email {p.full_name.split(" ")[0]}</p>
            <Field label="Subject" htmlFor="pm-s">
              <TextInput id="pm-s" value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} />
            </Field>
            <Field label="Message" htmlFor="pm-b">
              <TextArea id="pm-b" value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} className="min-h-28" />
            </Field>
            <Button variant="outline" size="md" className="self-start" disabled={!!busy || mail.subject.length < 3 || mail.body.length < 5} onClick={sendMail}>
              {busy === "mail" && <Loader2 className="animate-spin" />} Send email
            </Button>
          </section>

          <section className="rounded-3xl border border-destructive/30 p-5">
            <p className="font-mono text-[11px] tracking-[0.18em] text-destructive uppercase">Danger zone</p>
            <p className="mt-2 text-[13px] leading-relaxed text-subtle">
              Deleting removes this person, their drones, jobs, payout history and every uploaded file for good. Use Remove instead to keep
              the history.
            </p>
            {confirmDelete ? (
              <div className="mt-3 flex gap-2">
                <Button variant="danger" size="md" disabled={!!busy} onClick={destroy}>
                  {busy === "delete" && <Loader2 className="animate-spin" />} Yes, delete for good
                </Button>
                <Button variant="ghost" size="md" onClick={() => setConfirmDelete(false)}>
                  Keep
                </Button>
              </div>
            ) : (
              <Button variant="danger" size="md" className="mt-3" onClick={() => setConfirmDelete(true)}>
                Delete permanently
              </Button>
            )}
          </section>
        </div>
      )}
    </Sheet>
  )
}

function EditPartner({ p, busy, onSave }: { p: Partner; busy: boolean; onSave: (patch: object) => void }) {
  const [v, setV] = useState({
    full_name: p.full_name,
    phone: displayPhone(p.phone),
    whatsapp: displayPhone(p.whatsapp),
    state: p.state,
    city: p.city,
    address: p.address,
    bank_name: p.bank_name,
    account_number: p.account_number,
    account_name: p.account_name,
    years_experience: p.years_experience === null ? "" : String(p.years_experience),
    admin_note: p.admin_note ?? "",
  })
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-line bg-surface/60 p-5">
      <p className="eyebrow">Edit details</p>
      <Field label="Full name" htmlFor="ed-name">
        <TextInput id="ed-name" value={v.full_name} onChange={set("full_name")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" htmlFor="ed-phone">
          <TextInput id="ed-phone" value={v.phone} onChange={set("phone")} />
        </Field>
        <Field label="WhatsApp" htmlFor="ed-wa">
          <TextInput id="ed-wa" value={v.whatsapp} onChange={set("whatsapp")} />
        </Field>
        <Field label="State" htmlFor="ed-state">
          <SelectInput id="ed-state" value={v.state} onChange={set("state")}>
            {NIGERIAN_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="City" htmlFor="ed-city">
          <TextInput id="ed-city" value={v.city} onChange={set("city")} />
        </Field>
      </div>
      <Field label="Address" htmlFor="ed-addr">
        <TextInput id="ed-addr" value={v.address} onChange={set("address")} />
      </Field>
      <Field label="Bank" htmlFor="ed-bank">
        <SelectInput id="ed-bank" value={v.bank_name} onChange={set("bank_name")}>
          {NIGERIAN_BANKS.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </SelectInput>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account number" htmlFor="ed-acct">
          <TextInput id="ed-acct" inputMode="numeric" maxLength={10} value={v.account_number} onChange={set("account_number")} className="font-mono" />
        </Field>
        <Field label="Account name" htmlFor="ed-acname">
          <TextInput id="ed-acname" value={v.account_name} onChange={set("account_name")} />
        </Field>
      </div>
      {p.kind !== "owner" && (
        <Field label="Years of experience" htmlFor="ed-years">
          <TextInput id="ed-years" inputMode="numeric" value={v.years_experience} onChange={set("years_experience")} />
        </Field>
      )}
      <Field label="Private team note" htmlFor="ed-note" optional>
        <TextArea id="ed-note" value={v.admin_note} onChange={set("admin_note")} className="min-h-20" />
      </Field>
      <Button
        size="md"
        className="self-start"
        disabled={busy}
        onClick={() =>
          onSave({
            ...v,
            years_experience: p.kind !== "owner" && v.years_experience !== "" ? Number(v.years_experience) : null,
            admin_note: v.admin_note || null,
          })
        }
      >
        {busy && <Loader2 className="animate-spin" />} Save details
      </Button>
    </section>
  )
}

// Pending Approvals -------------------------------------------------------------------------------

interface Approvals {
  owners: PartnerListItem[]
  flyers: PartnerListItem[]
  editors?: PartnerListItem[]
  drones: (PartnerDrone & { label: string; partner_name: string; photo_urls: string[] })[]
  bankRequests: (BankRequest & { partner_name: string; partner_kind: PartnerKind; current: string })[]
}

export function ApprovalsPanel({ token, onCount }: { token: string; onCount?: (n: number) => void }) {
  const api = useAdminApi(token)
  const [data, setData] = useState<Approvals | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const j = await api<Approvals>("/api/admin/approvals")
      setData(j)
      onCount?.(j.owners.length + j.flyers.length + (j.editors?.length ?? 0) + j.drones.length + j.bankRequests.length)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load")
    }
  }, [api, onCount])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  const decide = async (type: "drone" | "bank", id: string, approve: boolean) => {
    setBusy(id)
    try {
      await api("/api/admin/approvals", "POST", { type, id, approve })
      toast.success(approve ? "Approved and emailed" : "Rejected and emailed")
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save")
    } finally {
      setBusy(null)
    }
  }

  const empty = data && !data.owners.length && !data.flyers.length && !data.editors?.length && !data.drones.length && !data.bankRequests.length

  return (
    <div>
      <PanelHeading
        eyebrow="Pending Approvals"
        title="Waiting for you"
        body="New owners, Flyers and editors, drones added from dashboards, and bank detail changes."
        action={
          <Button variant="outline" size="md" onClick={load}>
            <RefreshCw /> Refresh
          </Button>
        }
      />
      {!data ? (
        <div className="mt-6 flex flex-col gap-3">
          <Skeleton className="h-20 rounded-3xl" />
          <Skeleton className="h-20 rounded-3xl" />
        </div>
      ) : empty ? (
        <p className="mt-6 rounded-3xl border border-dashed border-fg/15 py-16 text-center text-subtle">All clear. Nothing is waiting.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-8">
          {(
            [
              ["New drone owners", data.owners],
              ["New Flyers", data.flyers],
              ["New editors", data.editors ?? []],
            ] as const
          ).map(
            ([title, rows]) =>
              rows.length > 0 && (
                <section key={title}>
                  <p className="eyebrow mb-3">
                    {title} · {rows.length}
                  </p>
                  <div className="flex flex-col gap-2.5">
                    {rows.map((p) => (
                      <PartnerRow key={p.id} p={p} onOpen={() => setOpen(p.id)} />
                    ))}
                  </div>
                </section>
              ),
          )}

          {data.drones.length > 0 && (
            <section>
              <p className="eyebrow mb-3">Drones added by owners · {data.drones.length}</p>
              <div className="grid gap-3 md:grid-cols-2">
                {data.drones.map((d) => (
                  <div key={d.id} className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4">
                    <div>
                      <p className="text-[15px] font-semibold">{d.label}</p>
                      <p className="text-[12.5px] text-subtle">
                        From {d.partner_name} · {d.condition} · {d.batteries} batteries · Serial {d.serial_number}
                      </p>
                      {!d.drone_slug && <Pill className="mt-2 bg-amber-400/15 text-amber-600 dark:text-amber-300">Others: add it in Catalogue</Pill>}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {d.photo_urls.map((u, i) => (
                        <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={u} alt={`Photo ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />
                        </a>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busy === d.id} onClick={() => decide("drone", d.id, true)}>
                        Approve drone
                      </Button>
                      <Button variant="danger" size="sm" disabled={busy === d.id} onClick={() => decide("drone", d.id, false)}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {data.bankRequests.length > 0 && (
            <section>
              <p className="eyebrow mb-3">Bank detail changes · {data.bankRequests.length}</p>
              <div className="flex flex-col gap-3">
                {data.bankRequests.map((r) => (
                  <div key={r.id} className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4 md:flex-row md:items-center">
                    <div className="min-w-0 flex-1 text-[13.5px]">
                      <p className="text-[15px] font-semibold">
                        {r.partner_name} <span className="font-normal text-subtle">({KIND_LABEL[r.partner_kind]})</span>
                      </p>
                      <p className="mt-1 text-subtle">Now: {r.current}</p>
                      <p>
                        New: {r.bank_name}, <span className="font-mono">{r.account_number}</span>, {r.account_name}
                      </p>
                      <p className="text-[12px] text-subtle">Asked {formatDateTime(r.created_at)}. Check the new account name matches theirs.</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busy === r.id} onClick={() => decide("bank", r.id, true)}>
                        Approve change
                      </Button>
                      <Button variant="danger" size="sm" disabled={busy === r.id} onClick={() => decide("bank", r.id, false)}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      <PartnerDetail id={open} api={api} onClose={() => setOpen(null)} onChanged={load} />
    </div>
  )
}
