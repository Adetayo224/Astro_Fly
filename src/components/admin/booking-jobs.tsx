"use client"
import { Loader2 } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { CheckRow, Field, Segmented, SelectInput, TextInput } from "@/components/booking/fields"
import { Pill } from "@/components/partners/pill"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ASSIGNMENT_LABEL, displayPhone, KIND_LABEL, type Assignment, type AssignmentStatus, type PartnerKind } from "@/lib/partners"
import { formatNaira } from "@/lib/site"
import type { Booking } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useAdminApi } from "./admin-api"

interface Candidate {
  id: string
  full_name: string
  phone: string
  state: string
  city: string
  same_state: boolean
  unavailable: boolean
  busy: boolean
  drones?: { id: string; label: string; matches: boolean; available: boolean }[]
  can_fly_booked_drone?: boolean
}
type Job = Assignment & { partner_name: string; partner_phone: string; partner_email: string; drone_label: string | null; paid: number }
interface JobsData {
  assignments: Job[]
  owners: Candidate[]
  flyers: Candidate[]
  editors: Candidate[]
}

const STYLE: Record<AssignmentStatus, string> = {
  assigned: "bg-amber-400/15 text-amber-600 dark:text-amber-300",
  accepted: "bg-signal/15 text-signal-ink",
  declined: "bg-destructive/15 text-destructive",
  completed: "bg-fg/10 text-fg/80",
  cancelled: "bg-fg/10 text-fg/60",
}

const todayISO = () => new Date().toLocaleDateString("en-CA")

/** Assign owners and Flyers to a booking, follow their replies, complete jobs and record payouts. */
export function BookingJobs({ booking, token }: { booking: Booking; token: string }) {
  const api = useAdminApi(token)
  const [data, setData] = useState<JobsData | null>(null)
  const [role, setRole] = useState<PartnerKind>(booking.needs_pilot ? "flyer" : "owner")
  const [allStates, setAllStates] = useState(false)
  const [pick, setPick] = useState("")
  const [droneId, setDroneId] = useState("")
  const [fee, setFee] = useState("")
  const [busy, setBusy] = useState<string | null>(null)
  const [completing, setCompleting] = useState<string | null>(null)
  const [pay, setPay] = useState({ amount: "", paid_on: todayISO(), reference: "" })

  const load = useCallback(async () => {
    try {
      setData(await api<JobsData>(`/api/admin/bookings/${booking.id}/jobs`))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load jobs")
    }
  }, [api, booking.id])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  const candidates = (role === "owner" ? data?.owners : role === "flyer" ? data?.flyers : data?.editors)?.filter((c) => allStates || c.same_state) ?? []
  const editorTaken = data?.assignments.some((a) => a.role === "editor" && (a.status === "accepted" || a.status === "completed"))
  const editorOffers = data?.assignments.filter((a) => a.role === "editor" && a.status === "assigned").length ?? 0

  const offerEditors = async () => {
    setBusy("offer")
    try {
      const j = await api<JobsData & { offered: number; emailed: number; local: boolean }>(`/api/admin/bookings/${booking.id}/editors`, "POST")
      setData(j)
      toast.success(
        j.offered
          ? `Sent to ${j.offered} editor${j.offered === 1 ? "" : "s"}${j.local ? ` in ${booking.state}` : " (none in this state, so all editors)"}. The first to accept gets it.`
          : "Every editor has already been offered this job",
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send")
    } finally {
      setBusy(null)
    }
  }
  const chosen = candidates.find((c) => c.id === pick)

  const assign = async () => {
    setBusy("assign")
    try {
      const j = await api<JobsData & { emailed: boolean }>(`/api/admin/bookings/${booking.id}/jobs`, "POST", {
        partner_id: pick,
        role,
        partner_drone_id: role === "owner" ? droneId : null,
        fee: fee ? Number(fee) : null,
      })
      setData(j)
      setPick("")
      setDroneId("")
      setFee("")
      toast.success(j.emailed ? "Assigned. They got an email to accept or decline." : "Assigned, but the email could not be sent")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not assign")
    } finally {
      setBusy(null)
    }
  }

  const jobAction = async (id: string, body: object, done: string) => {
    setBusy(id)
    try {
      await api(`/api/admin/jobs/${id}`, "PATCH", body)
      toast.success(done)
      setCompleting(null)
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save")
    } finally {
      setBusy(null)
    }
  }

  const recordPayout = async (job: Job) => {
    setBusy(job.id)
    try {
      await api("/api/admin/payouts", "POST", {
        partner_id: job.partner_id,
        assignment_id: job.id,
        amount: Number(pay.amount),
        paid_on: pay.paid_on,
        reference: pay.reference,
      })
      toast.success("Payout recorded and emailed")
      setCompleting(null)
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not record")
    } finally {
      setBusy(null)
    }
  }

  const openPay = (job: Job) => {
    setCompleting(job.id)
    setPay({ amount: job.fee ? String(job.fee) : "", paid_on: todayISO(), reference: "" })
  }

  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-line bg-surface/60 p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="eyebrow">Owners, Flyers and editors</p>
        <span className="text-[12px] text-subtle">{booking.state}</span>
      </div>

      {!data ? (
        <Skeleton className="h-24 rounded-2xl" />
      ) : (
        <>
          {data.assignments.length > 0 && (
            <ul className="flex flex-col gap-2">
              {data.assignments.map((a) => {
                const payValid = Number(pay.amount) > 0 && pay.reference.trim().length >= 3 && pay.paid_on
                return (
                  <li key={a.id} className="rounded-2xl border border-line bg-surface p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 text-[13.5px]">
                        <p className="font-semibold">
                          {a.partner_name} <span className="font-normal text-subtle">· {KIND_LABEL[a.role]}</span>
                        </p>
                        <p className="text-[12.5px] text-subtle">
                          {displayPhone(a.partner_phone)}
                          {a.drone_label ? ` · ${a.drone_label}` : ""}
                          {a.fee ? ` · Fee ${formatNaira(a.fee)}` : ""}
                          {a.paid ? ` · Paid ${formatNaira(a.paid)}` : ""}
                        </p>
                        {a.status === "declined" && <p className="mt-1 text-[12.5px] text-destructive">Declined{a.decline_reason ? `: ${a.decline_reason}` : ""}. Assign someone else below.</p>}
                      </div>
                      <Pill className={STYLE[a.status]}>{ASSIGNMENT_LABEL[a.status]}</Pill>
                    </div>
                    {completing === a.id ? (
                      <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3">
                        <div className="grid grid-cols-2 gap-2">
                          <Field label="Amount paid" htmlFor={`pa-${a.id}`}>
                            <TextInput id={`pa-${a.id}`} inputMode="numeric" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value.replace(/\D/g, "") })} className="font-mono" />
                          </Field>
                          <Field label="Date paid" htmlFor={`pd-${a.id}`}>
                            <TextInput id={`pd-${a.id}`} type="date" value={pay.paid_on} onChange={(e) => setPay({ ...pay, paid_on: e.target.value })} />
                          </Field>
                        </div>
                        <Field label="Transfer reference" htmlFor={`pr-${a.id}`}>
                          <TextInput id={`pr-${a.id}`} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} className="font-mono" />
                        </Field>
                        <div className="flex flex-wrap gap-2">
                          {a.status === "completed" ? (
                            <Button size="sm" disabled={!payValid || busy === a.id} onClick={() => recordPayout(a)}>
                              {busy === a.id && <Loader2 className="animate-spin" />} Record payout and email
                            </Button>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                disabled={!payValid || busy === a.id}
                                onClick={() =>
                                  jobAction(
                                    a.id,
                                    { action: "complete", payout: { amount: Number(pay.amount), paid_on: pay.paid_on, reference: pay.reference } },
                                    "Completed, payout recorded and emailed",
                                  )
                                }
                              >
                                {busy === a.id && <Loader2 className="animate-spin" />} Complete and record payout
                              </Button>
                              <Button variant="outline" size="sm" disabled={busy === a.id} onClick={() => jobAction(a.id, { action: "complete", payout: null }, "Marked completed. Record the payout when you pay.")}>
                                Complete, pay later
                              </Button>
                            </>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => setCompleting(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      (a.status === "assigned" || a.status === "accepted" || (a.status === "completed" && !a.paid)) && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {a.status !== "completed" ? (
                            <>
                              <Button size="sm" variant="outline" onClick={() => openPay(a)}>
                                Mark completed
                              </Button>
                              <Button size="sm" variant="ghost" disabled={busy === a.id} onClick={() => jobAction(a.id, { action: "cancel" }, "Withdrawn. They got an email.")}>
                                Withdraw
                              </Button>
                            </>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => openPay(a)}>
                              Record payout
                            </Button>
                          )}
                        </div>
                      )
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {booking.needs_editor && !editorTaken && booking.status !== "cancelled" && (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-signal/30 bg-signal/[0.05] p-3.5">
              <p className="text-[13.5px] font-medium">This customer wants an edited video</p>
              <p className="text-[12.5px] leading-relaxed text-subtle">
                {editorOffers
                  ? `${editorOffers} editor${editorOffers === 1 ? " has" : "s have"} the offer and no one has accepted yet. Send it again to reach editors added since.`
                  : "It goes out by itself once the booking is confirmed or paid. You can also send it now: every approved editor in the customer's state gets an email, and the first to accept gets the job."}
              </p>
              <Button size="sm" className="self-start" disabled={busy === "offer"} onClick={offerEditors}>
                {busy === "offer" && <Loader2 className="animate-spin" />} Send to editors near them
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <p className="text-[13px] font-medium">Assign someone</p>
            <Segmented
              value={role}
              onChange={(r) => (setRole(r), setPick(""), setDroneId(""))}
              options={[
                { id: "owner", label: "Drone owner" },
                { id: "flyer", label: "Flyer" },
                { id: "editor", label: "Editor" },
              ]}
            />
            <CheckRow checked={allStates} onChange={(c) => (setAllStates(c), setPick(""))}>
              Show people in other states
            </CheckRow>
            {candidates.length ? (
              <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto pr-1">
                {candidates.map((c) => {
                  const warn = c.unavailable ? "Not free that day" : c.busy ? "Has another job that day" : null
                  const good = role === "owner" ? c.drones?.some((d) => d.matches && d.available) : c.can_fly_booked_drone
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => (setPick(c.id), setDroneId(c.drones?.find((d) => d.matches)?.id ?? c.drones?.[0]?.id ?? ""))}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition",
                        pick === c.id ? "border-signal bg-signal/10" : "border-line bg-surface hover:border-fg/25",
                      )}
                    >
                      <span className="min-w-0 text-[13.5px]">
                        <span className="block font-medium">{c.full_name}</span>
                        <span className="block text-[12px] text-subtle">
                          {c.city}, {c.state}
                          {good ? (role === "owner" ? " · has this model free" : " · flies this model") : ""}
                        </span>
                      </span>
                      {warn && <span className="shrink-0 text-[11.5px] text-amber-600 dark:text-amber-300">{warn}</span>}
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="text-[13px] text-subtle">
                No approved {role === "owner" ? "drone owners" : role === "flyer" ? "Flyers" : "editors"} {allStates ? "yet" : `in ${booking.state} yet`}.
              </p>
            )}
            {chosen && role === "owner" && (
              <Field label="Which drone" htmlFor="as-drone">
                <SelectInput id="as-drone" value={droneId} onChange={(e) => setDroneId(e.target.value)}>
                  {chosen.drones?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                      {d.available ? "" : " (marked Unavailable)"}
                      {d.matches ? " (booked model)" : ""}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            )}
            {chosen && (
              <Field label="Their fee in naira" htmlFor="as-fee" optional hint="Shown to them before they accept.">
                <TextInput id="as-fee" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value.replace(/\D/g, ""))} className="font-mono" />
              </Field>
            )}
            <Button size="md" disabled={!pick || busy === "assign" || (role === "owner" && !droneId)} onClick={assign}>
              {busy === "assign" && <Loader2 className="animate-spin" />} Assign and email them
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
