"use client"
import { AnimatePresence, motion } from "framer-motion"
import { Banknote, CalendarX2, Check, ExternalLink, Film, Loader2, LogOut, MapPin, Phone, Plus, RefreshCw, X } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { useBooking } from "@/components/booking/booking-provider"
import { Calendar } from "@/components/booking/date-time"
import { Chip, Field, PasswordInput, Segmented, SelectInput, TextArea, TextInput } from "@/components/booking/fields"
import { Logo, LogoMark } from "@/components/brand/logo"
import { Pill } from "@/components/partners/pill"
import { FileDrop, fileType, requestTarget, type Uploaded } from "@/components/partners/upload"
import { ThemeToggle } from "@/components/shell/theme-toggle"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { NIGERIAN_STATES, videoLinkSchema } from "@/lib/booking-schema"
import { formatEventDate, formatTime } from "@/lib/format"
import {
  ASSIGNMENT_LABEL,
  bankSchema,
  displayPhone,
  DRONE_CONDITIONS,
  droneEntrySchema,
  EDITING_TOOLS,
  issuesToErrors,
  KIND_LABEL,
  NIGERIAN_BANKS,
  OTHER,
  profileEditSchema,
  type AssignmentStatus,
  type BankRequest,
  type Partner,
  type PartnerDrone,
  type PartnerJob,
  type Payout,
} from "@/lib/partners"
import { formatNaira } from "@/lib/site"
import { supabaseBrowser, supabaseConfigured } from "@/lib/supabase-browser"
import { cn } from "@/lib/utils"

const MOCK_PREFIX = "mock-partner:"

type PartnerView = Omit<Partner, "account_number" | "admin_note"> & { account_masked: string }
interface Me {
  email: string
  partners: PartnerView[]
  drones: (PartnerDrone & { label: string; photo_urls: string[] })[]
  jobs: PartnerJob[]
  payouts: (Payout & { booking_reference: string })[]
  bankRequests: BankRequest[]
  passport: Record<string, string | null>
  ratings?: Record<string, { average: number; count: number } | null>
}

const JOB_STYLE: Record<AssignmentStatus, string> = {
  assigned: "bg-amber-400/15 text-amber-600 dark:text-amber-300",
  accepted: "bg-signal/15 text-signal-ink",
  declined: "bg-destructive/15 text-destructive",
  completed: "bg-fg/10 text-fg/80",
  cancelled: "bg-fg/10 text-fg/60",
}


// Session ----------------------------------------------------------------------------------------

export function PartnerApp() {
  const [token, setToken] = useState<string | null>(null)
  const [checking, setChecking] = useState(supabaseConfigured)

  useEffect(() => {
    const sb = supabaseBrowser()
    if (!sb) return
    sb.auth.getSession().then(({ data }) => {
      if (data.session) setToken(data.session.access_token)
      setChecking(false)
    })
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => setToken(session?.access_token ?? null))
    return () => sub.subscription.unsubscribe()
  }, [])

  const signOut = useCallback(async () => {
    await supabaseBrowser()?.auth.signOut()
    setToken(null)
  }, [])

  if (checking) {
    return (
      <div className="grid min-h-svh place-items-center">
        <Loader2 className="size-8 animate-spin text-signal-ink" />
      </div>
    )
  }
  if (!token) return <PartnerLogin onToken={setToken} />
  return <Dashboard token={token} onSignOut={signOut} />
}

function PartnerLogin({ onToken }: { onToken: (t: string) => void }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [mode, setMode] = useState<"signin" | "reset" | "sent">("signin")

  useEffect(() => {
    const demo = new URLSearchParams(window.location.search).get("demo")
    if (demo) void Promise.resolve().then(() => setEmail(demo))
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(undefined)
    const clean = email.trim().toLowerCase()
    if (!supabaseConfigured) return onToken(`${MOCK_PREFIX}${clean}`)
    setLoading(true)
    if (mode === "reset") {
      const res = await fetch("/api/partner/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      }).catch(() => null)
      setLoading(false)
      if (!res?.ok) {
        const j = (await res?.json().catch(() => null)) as { error?: string } | null
        return setError(j?.error || "Could not send the email. Try again shortly.")
      }
      return setMode("sent")
    }
    const { data, error } = await supabaseBrowser()!.auth.signInWithPassword({ email: clean, password })
    setLoading(false)
    if (error || !data.session) return setError(error?.message === "Invalid login credentials" ? "That email and password do not match" : error?.message || "Sign in failed")
    onToken(data.session.access_token)
  }

  return (
    <div className="relative grid min-h-svh place-items-center px-5 py-10">
      <div className="noise absolute inset-0" />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="brackets glass relative w-full max-w-sm rounded-[28px] p-7">
        <Logo />
        <h1 className="mt-8 text-[26px] font-semibold">{mode === "signin" ? "Partner sign in" : "Set a new password"}</h1>
        {mode === "signin" && <p className="mt-1.5 text-[13px] text-subtle">For drone owners, Flyers and editors.</p>}
        {mode === "sent" ? (
          <div className="mt-4 flex flex-col gap-5">
            <p className="text-[14px] leading-relaxed text-subtle">
              If {email} belongs to an approved owner, Flyer or editor, a link is on its way. Open it on this device to choose your password.
            </p>
            <Button variant="outline" size="lg" block onClick={() => setMode("signin")}>
              Back to sign in
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
            {!supabaseConfigured && (
              <p className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-[12.5px] text-amber-700 dark:text-amber-200">
                Demo mode. Enter the email of an approved owner, Flyer or editor to open their dashboard.
              </p>
            )}
            {mode === "reset" && (
              <p className="text-[13.5px] leading-relaxed text-subtle">Enter your email and we will send you a link to set your password.</p>
            )}
            <Field label="Email" htmlFor="p-email">
              <TextInput id="p-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            {mode === "signin" && supabaseConfigured && (
              <Field label="Password" htmlFor="p-pass">
                <PasswordInput id="p-pass" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            )}
            {error && <p className="text-[13px] text-destructive">{error}</p>}
            <Button type="submit" size="xl" block disabled={loading || !email}>
              {loading && <Loader2 className="animate-spin" />} {mode === "signin" ? "Sign in" : "Send me a link"}
            </Button>
            {supabaseConfigured && (
              <button
                type="button"
                onClick={() => (setError(undefined), setMode(mode === "signin" ? "reset" : "signin"))}
                className="text-[13px] font-medium text-signal-ink"
              >
                {mode === "signin" ? "Forgot password or link expired?" : "Back to sign in"}
              </button>
            )}
            <p className="text-center text-[12.5px] text-subtle">
              Not enrolled yet?{" "}
              <Link href="/join" className="font-medium text-signal-ink">
                Join Astro_Fly
              </Link>
            </p>
          </form>
        )}
      </motion.div>
    </div>
  )
}

// Dashboard --------------------------------------------------------------------------------------

type Tab = "overview" | "jobs" | "drones" | "dates" | "payments" | "profile"
const TAB_LABEL: Record<Tab, string> = {
  overview: "Overview",
  jobs: "Jobs",
  drones: "Drones",
  dates: "Dates",
  payments: "Payments",
  profile: "Profile",
}

function useApi(token: string, onAuthFail: () => void) {
  return useCallback(
    async <T,>(url: string, method = "GET", body?: unknown): Promise<T> => {
      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      })
      const json = await res.json().catch(() => ({}))
      if (res.status === 401) {
        onAuthFail()
        throw new Error("Please sign in again")
      }
      if (!res.ok) {
        const err = new Error(json.error || "Something went wrong") as Error & { errors?: Record<string, string> }
        err.errors = json.errors
        throw err
      }
      return json as T
    },
    [token, onAuthFail],
  )
}

function Dashboard({ token, onSignOut }: { token: string; onSignOut: () => void }) {
  const [me, setMe] = useState<Me | null>(null)
  const [denied, setDenied] = useState(false)
  const [tab, setTab] = useState<Tab>("overview")
  const [activeId, setActiveId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const api = useApi(token, onSignOut)

  const load = useCallback(async (): Promise<void> => {
    const res = await fetch("/api/partner/me", { headers: { Authorization: `Bearer ${token}` } }).catch(() => null)
    if (res?.status === 401) {
      setDenied(true)
      return
    }
    if (!res?.ok) {
      toast.error("Could not load your dashboard")
      return
    }
    const json = (await res.json()) as Me
    setMe(json)
    setActiveId((id) => (id && json.partners.some((p) => p.id === id) ? id : json.partners[0]?.id ?? null))
  }, [token])

  useEffect(() => {
    void Promise.resolve().then(load)
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null
    if (t && t in TAB_LABEL) void Promise.resolve().then(() => setTab(t))
  }, [load])

  const refresh = async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }

  if (denied) {
    return (
      <div className="grid min-h-svh place-items-center px-5">
        <div className="glass w-full max-w-sm rounded-[28px] p-7 text-center">
          <Logo className="justify-center" />
          <h1 className="mt-6 text-[22px] font-semibold">No dashboard for this login</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-subtle">
            This email is not an approved Astro_Fly owner, Flyer or editor yet. If you applied recently, we will email you when you are approved.
          </p>
          <Button className="mt-6" size="lg" block onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      </div>
    )
  }

  const active = me?.partners.find((p) => p.id === activeId) ?? me?.partners[0]
  const isOwner = Boolean(me?.partners.some((p) => p.kind === "owner"))
  const tabs = (Object.keys(TAB_LABEL) as Tab[]).filter((t) => t !== "drones" || isOwner)
  const waiting = me?.jobs.filter((j) => j.assignment.status === "assigned").length ?? 0

  return (
    <div className="min-h-svh pb-[calc(env(safe-area-inset-bottom)+40px)]">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/80 pt-safe backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4 md:px-8">
          <Logo compact className="hidden shrink-0 sm:flex" />
          <Link href="/" aria-label="Astro_Fly home" className="shrink-0 sm:hidden">
            <LogoMark />
          </Link>
          <span className="truncate text-[13px] text-subtle">{me?.email}</span>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <button
              onClick={refresh}
              aria-label="Refresh"
              className="grid size-10 place-items-center rounded-full border border-line transition hover:border-signal/50 active:scale-95"
            >
              <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
            </button>
            <ThemeToggle />
            <button
              onClick={onSignOut}
              aria-label="Sign out"
              className="flex h-10 items-center gap-2 rounded-full border border-line px-3 text-[13px] font-medium transition hover:border-signal/50 active:scale-95"
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        <nav aria-label="Dashboard sections" className="mx-auto max-w-5xl overflow-x-auto px-4 pb-3 md:px-8 [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max gap-1 rounded-full border border-line bg-surface p-1">
            {tabs.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                aria-current={tab === t ? "page" : undefined}
                className={cn("relative h-9 rounded-full px-3.5 text-[13px] font-medium transition-colors", tab === t ? "text-ink" : "text-subtle hover:text-fg")}
              >
                {tab === t && <motion.span layoutId="partner-tab" className="absolute inset-0 rounded-full bg-signal" />}
                <span className="relative">
                  {TAB_LABEL[t]}
                  {t === "jobs" && waiting > 0 && (
                    <span className="ml-1.5 inline-grid size-5 place-items-center rounded-full bg-amber-400 font-mono text-[10.5px] text-ink">{waiting}</span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6 md:px-8">
        {!me || !active ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-36 rounded-3xl" />
            <Skeleton className="h-24 rounded-3xl" />
            <Skeleton className="h-24 rounded-3xl" />
          </div>
        ) : (
          <>
            {me.partners.length > 1 && (tab === "profile" || tab === "payments") && (
              <div className="mb-5 max-w-sm">
                <Segmented
                  value={active.id}
                  onChange={setActiveId}
                  options={me.partners.map((p) => ({ id: p.id, label: KIND_LABEL[p.kind] }))}
                />
              </div>
            )}
            {me.partners.some((p) => p.status === "suspended") && (
              <p className="mb-5 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-[13.5px] text-amber-700 dark:text-amber-200">
                Your account is on hold, so you will not get new jobs for now. Please contact us on WhatsApp if you have questions.
              </p>
            )}
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                {tab === "overview" && <Overview me={me} api={api} reload={load} goTo={setTab} />}
                {tab === "jobs" && <Jobs me={me} api={api} reload={load} />}
                {tab === "drones" && <Drones me={me} api={api} reload={load} token={token} />}
                {tab === "dates" && <Dates me={me} api={api} reload={load} />}
                {tab === "payments" && <Payments me={me} partner={active} api={api} reload={load} />}
                {tab === "profile" && <Profile partner={active} passport={me.passport[active.id]} api={api} reload={load} />}
              </motion.div>
            </AnimatePresence>
          </>
        )}
      </main>
    </div>
  )
}

type Api = ReturnType<typeof useApi>
interface PanelProps {
  me: Me
  api: Api
  reload: () => Promise<void>
}

function Heading({ eyebrow, title, body }: { eyebrow: string; title: string; body?: string }) {
  return (
    <div className="mb-5">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold md:text-[36px]">{title}</h1>
      {body && <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-subtle">{body}</p>}
    </div>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-3xl border border-dashed border-fg/15 px-5 py-12 text-center text-[14px] text-subtle">{children}</p>
}

// Overview ---------------------------------------------------------------------------------------

function Overview({ me, api, reload, goTo }: PanelProps & { goTo: (t: Tab) => void }) {
  const first = me.partners[0].full_name.split(" ")[0]
  const today = new Date().toLocaleDateString("en-CA")
  const waiting = me.jobs.filter((j) => j.assignment.status === "assigned")
  const upcoming = me.jobs.filter((j) => j.assignment.status === "accepted" && j.booking.event_date >= today)
  const paid = me.payouts.reduce((s, p) => s + p.amount, 0)
  const freeDrones = me.drones.filter((d) => d.review_status === "approved" && d.available).length
  const photo = me.passport[me.partners.find((p) => p.passport_path)?.id ?? ""]

  return (
    <div className="flex flex-col gap-5">
      <section className="brackets relative flex items-center gap-4 rounded-[28px] border border-line bg-surface p-5 md:p-6">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="size-16 rounded-2xl object-cover" />
        ) : (
          <span className="grid size-16 place-items-center rounded-2xl bg-signal/12 font-heading text-[24px] font-semibold text-signal-ink">{first[0]}</span>
        )}
        <div className="min-w-0">
          <p className="text-[13px] text-subtle">Welcome back</p>
          <h1 className="truncate text-[24px] font-semibold md:text-[30px]">{me.partners[0].full_name}</h1>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {me.partners.map((p) => (
              <Pill key={p.id} className={p.status === "approved" ? "bg-signal/15 text-signal-ink" : "bg-amber-400/15 text-amber-600 dark:text-amber-300"}>
                {KIND_LABEL[p.kind]} · {p.status}
              </Pill>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Need your reply", String(waiting.length), "jobs" as Tab],
          ["Upcoming jobs", String(upcoming.length), "jobs" as Tab],
          ["Paid to date", formatNaira(paid), "payments" as Tab],
          ...(() => {
            const r = me.partners.map((p) => me.ratings?.[p.id]).find(Boolean)
            return r ? [["Customer rating", `★ ${r.average} (${r.count})`, "jobs" as Tab]] : []
          })(),
          ...(me.drones.length ? [["Drones available", `${freeDrones} of ${me.drones.length}`, "drones" as Tab]] : [["Days off set", String(me.partners[0].unavailable_dates.length), "dates" as Tab]]),
        ].map(([k, v, t]) => (
          <button key={k} onClick={() => goTo(t as Tab)} className="rounded-3xl border border-line bg-surface p-4 text-left transition hover:border-signal/40 active:scale-[0.98]">
            <p className="font-mono text-[10.5px] tracking-[0.14em] text-subtle uppercase">{k}</p>
            <p className="mt-2 truncate font-heading text-[22px] font-semibold tabular-nums md:text-[26px]">{v}</p>
          </button>
        ))}
      </div>

      <div>
        <p className="eyebrow mb-3">Needs your reply</p>
        {waiting.length ? (
          <div className="flex flex-col gap-3">
            {waiting.map((j) => (
              <JobCard key={j.assignment.id} job={j} api={api} reload={reload} />
            ))}
          </div>
        ) : (
          <Empty>Nothing waiting. New jobs show here and we email you too.</Empty>
        )}
      </div>
      {upcoming.length > 0 && (
        <div>
          <p className="eyebrow mb-3">Coming up</p>
          <div className="flex flex-col gap-3">
            {upcoming.slice(0, 3).map((j) => (
              <JobCard key={j.assignment.id} job={j} api={api} reload={reload} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Jobs -------------------------------------------------------------------------------------------

function JobCard({ job, api, reload }: { job: PartnerJob; api: Api; reload: () => Promise<void> }) {
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const a = job.assignment
  const b = job.booking

  const respond = async (accept: boolean) => {
    setBusy(true)
    try {
      await api(`/api/partner/jobs/${a.id}`, "POST", { accept, reason: reason || undefined })
      toast.success(accept ? "Job accepted. See you there." : "Job declined. Thank you for letting us know.")
      await reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save")
    } finally {
      setBusy(false)
    }
  }

  const editing = a.role === "editor"
  return (
    <article className={cn("rounded-3xl border bg-surface p-5", a.status === "assigned" ? "border-amber-400/40" : "border-line")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[12px] tracking-wider text-signal-ink">{b.reference}</p>
          <h3 className="mt-1 text-[18px] font-semibold">
            {editing ? "Editing: " : ""}
            {b.event_type} · {formatEventDate(b.event_date, { short: true })}
          </h3>
        </div>
        <Pill className={JOB_STYLE[a.status]}>{ASSIGNMENT_LABEL[a.status]}</Pill>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-[13.5px] sm:grid-cols-2">
        {editing ? (
          <div className="flex gap-2 sm:col-span-2">
            <dt className="text-subtle">Role</dt>
            <dd>Editor: turn the drone footage into the finished video</dd>
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <dt className="text-subtle">Time</dt>
              <dd>
                {formatTime(b.start_time)}, {b.duration}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-subtle">Role</dt>
              <dd>
                {KIND_LABEL[a.role]}
                {job.drone_label ? ` with your ${job.drone_label}` : ` (${b.drone_name})`}
              </dd>
            </div>
          </>
        )}
        <div className="flex gap-2 sm:col-span-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-subtle" />
          <dd>
            {b.venue_name}, {b.address}, {b.city}, {b.state}
          </dd>
        </div>
        {a.fee ? (
          <div className="flex gap-2">
            <dt className="text-subtle">Your fee</dt>
            <dd className="font-mono font-semibold">{formatNaira(a.fee)}</dd>
          </div>
        ) : null}
        {b.customer_phone && (
          <div className="flex gap-2 sm:col-span-2">
            <Phone className="mt-0.5 size-4 shrink-0 text-subtle" />
            <dd>
              {b.customer_first_name}:{" "}
              <a className="font-medium text-signal-ink" href={`tel:${b.customer_phone}`}>
                {b.customer_phone}
              </a>
            </dd>
          </div>
        )}
      </dl>
      {editing && a.status === "assigned" && (
        <p className="mt-3 text-[13px] leading-relaxed text-subtle">
          We sent this job to the editors near the customer. The first to accept gets it.
        </p>
      )}
      {(a.status === "accepted" || a.status === "completed") && (
        <VideoLinks job={job} api={api} reload={reload} />
      )}
      {a.status === "assigned" && (
        <div className="mt-4">
          {declining ? (
            <div className="flex flex-col gap-3">
              <Field label="Why can you not take it?" htmlFor={`r-${a.id}`} optional>
                <TextArea id={`r-${a.id}`} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} className="min-h-20" />
              </Field>
              <div className="flex gap-2">
                <Button variant="danger" size="lg" onClick={() => respond(false)} disabled={busy}>
                  {busy && <Loader2 className="animate-spin" />} Decline job
                </Button>
                <Button variant="ghost" size="lg" onClick={() => setDeclining(false)}>
                  Back
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" onClick={() => respond(true)} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <Check />} Accept
              </Button>
              <Button variant="outline" size="lg" onClick={() => setDeclining(true)} disabled={busy}>
                <X /> Decline
              </Button>
            </div>
          )}
        </div>
      )}
      {a.status === "declined" && a.decline_reason && <p className="mt-3 text-[13px] text-subtle">Your reason: {a.decline_reason}</p>}
    </article>
  )
}

function LinkRow({ label, url }: { label: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between gap-3 rounded-2xl border border-signal/30 bg-signal/[0.06] px-4 py-3 transition hover:border-signal/60"
    >
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold">{label}</span>
        <span className="block truncate font-mono text-[11.5px] text-subtle">{url}</span>
      </span>
      <ExternalLink className="size-4 shrink-0 text-signal-ink" />
    </a>
  )
}

/** Raw footage (shared by the shoot crew) and the edited video (shared by the editor), as Google Drive or similar links. */
function VideoLinks({ job, api, reload }: { job: PartnerJob; api: Api; reload: () => Promise<void> }) {
  const a = job.assignment
  const b = job.booking
  const editing = a.role === "editor"
  const kind = editing ? "edited" : "raw"
  const current = editing ? b.edited_video_url : b.raw_video_url
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState("")
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const send = async () => {
    const parsed = videoLinkSchema.safeParse(url)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message)
    setBusy(true)
    try {
      await api(`/api/partner/jobs/${a.id}/video`, "POST", { kind, url: parsed.data })
      toast.success(editing ? "Edited video sent. The customer and our team got it by email." : "Raw footage link shared. The customer, editor and our team got it by email.")
      setOpen(false)
      setUrl("")
      await reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send the link")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-2.5 border-t border-line pt-4">
      <p className="flex items-center gap-2 text-[13px] font-medium">
        <Film className="size-4 text-signal-ink" /> Footage
      </p>
      {b.raw_video_url ? (
        <LinkRow label="Raw footage" url={b.raw_video_url} />
      ) : (
        <p className="text-[13px] text-subtle">
          {editing ? "Waiting for the shoot crew to upload the raw footage. We email you the link the moment it is in." : "No raw footage link yet."}
        </p>
      )}
      {b.edited_video_url && <LinkRow label="Edited video" url={b.edited_video_url} />}
      {!editing && b.needs_editor && (
        <p className="text-[12.5px] text-subtle">{b.editor_name ? `Editor: ${b.editor_name}` : "We are matching an editor for this footage."}</p>
      )}
      {open ? (
          <div className="flex flex-col gap-2">
            <Field
              label={editing ? "Link to the edited video" : "Link to the raw footage"}
              htmlFor={`v-${a.id}`}
              error={error}
              hint="Upload to Google Drive, set sharing to anyone with the link, then paste the link here."
            >
              <TextInput
                id={`v-${a.id}`}
                type="url"
                inputMode="url"
                placeholder="https://drive.google.com/..."
                value={url}
                invalid={!!error}
                onChange={(e) => (setUrl(e.target.value), setError(undefined))}
              />
            </Field>
            <div className="flex gap-2">
              <Button size="md" onClick={send} disabled={busy || !url.trim()}>
                {busy && <Loader2 className="animate-spin" />} {editing ? "Send to the customer" : "Share the footage"}
              </Button>
              <Button variant="ghost" size="md" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button variant={current ? "outline" : "primary"} size="md" className="self-start" onClick={() => setOpen(true)}>
            {current ? "Replace the link" : editing ? "Paste the edited video link" : "Paste the raw footage link"}
          </Button>
        )}
    </div>
  )
}

function Jobs({ me, api, reload }: PanelProps) {
  const [filter, setFilter] = useState<"open" | "done">("open")
  const list = me.jobs.filter((j) => (filter === "open" ? ["assigned", "accepted"] : ["completed", "declined"]).includes(j.assignment.status))
  return (
    <div>
      <Heading eyebrow="Jobs" title="Your shoots" body="Accept or decline each job. Once you accept, you will see the customer's number and we remind you the day before." />
      <div className="mb-4 max-w-xs">
        <Segmented value={filter} onChange={setFilter} options={[{ id: "open", label: "Open" }, { id: "done", label: "Past" }]} />
      </div>
      {list.length ? (
        <div className="flex flex-col gap-3">
          {list.map((j) => (
            <JobCard key={j.assignment.id} job={j} api={api} reload={reload} />
          ))}
        </div>
      ) : (
        <Empty>{filter === "open" ? "No open jobs right now. Keep your dates up to date so we can match you." : "Past jobs show here."}</Empty>
      )}
    </div>
  )
}

// Drones -----------------------------------------------------------------------------------------

const REVIEW_STYLE = {
  pending: "bg-amber-400/15 text-amber-600 dark:text-amber-300",
  approved: "bg-signal/15 text-signal-ink",
  rejected: "bg-destructive/15 text-destructive",
}
const REVIEW_LABEL = { pending: "In review", approved: "Approved", rejected: "Not approved" }

function Drones({ me, api, reload, token }: PanelProps & { token: string }) {
  const [adding, setAdding] = useState(false)
  const owner = me.partners.find((p) => p.kind === "owner")!

  const toggle = async (id: string, available: boolean) => {
    try {
      await api(`/api/partner/drones/${id}`, "PATCH", { available })
      toast.success(available ? "Marked Available" : "Marked Unavailable")
      await reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update")
    }
  }

  return (
    <div>
      <Heading eyebrow="Drones" title="Your drones" body="Only drones marked Available can be booked. Switch one off whenever you need it yourself." />
      <div className="flex flex-col gap-3">
        {me.drones.map((d) => (
          <article key={d.id} className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {d.photo_urls[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.photo_urls[0]} alt="" className="size-20 shrink-0 rounded-2xl object-cover" />
              ) : (
                <span className="size-20 shrink-0 rounded-2xl bg-surface-2" />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[16px] font-semibold">{d.label}</h3>
                  <Pill className={REVIEW_STYLE[d.review_status]}>{REVIEW_LABEL[d.review_status]}</Pill>
                </div>
                <p className="mt-1 font-mono text-[12px] text-subtle">
                  {d.serial_number} · {d.batteries} batteries · {d.condition}
                </p>
              </div>
            </div>
            {d.review_status === "approved" && owner.status === "approved" && (
              <div className="w-full sm:w-64">
                <Segmented
                  value={d.available ? "on" : "off"}
                  onChange={(v) => toggle(d.id, v === "on")}
                  options={[
                    { id: "on", label: "Available" },
                    { id: "off", label: "Unavailable" },
                  ]}
                />
              </div>
            )}
          </article>
        ))}
      </div>
      {owner.status === "approved" &&
        (adding ? (
          <AddDrone partnerId={owner.id} token={token} api={api} onDone={async () => (setAdding(false), await reload())} onCancel={() => setAdding(false)} />
        ) : (
          <Button variant="outline" size="lg" className="mt-4" onClick={() => setAdding(true)}>
            <Plus /> Add another drone
          </Button>
        ))}
    </div>
  )
}

function AddDrone({ partnerId, token, api, onDone, onCancel }: { partnerId: string; token: string; api: Api; onDone: () => void; onCancel: () => void }) {
  const { drones } = useBooking()
  const [v, setV] = useState({ drone_slug: "", other_model: "", serial_number: "", batteries: "", condition: "", ncaa_number: "" })
  const [photos, setPhotos] = useState<Uploaded[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof v>) => (setV((x) => ({ ...x, ...p })), setErrors({}))

  const save = async () => {
    const drone = { ...v, photos: photos.map((p) => p.path) }
    const parsed = droneEntrySchema.safeParse(drone)
    if (!parsed.success) return setErrors(issuesToErrors(parsed.error.issues))
    setBusy(true)
    try {
      await api("/api/partner/drones", "POST", { partner_id: partnerId, drone })
      toast.success("Drone added. We will review it shortly.")
      onDone()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add the drone")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mt-4 flex flex-col gap-5 rounded-3xl border border-signal/30 bg-signal/[0.04] p-5">
      <p className="eyebrow">Add a drone</p>
      <Field label="Drone model" htmlFor="ad-model" error={errors.drone_slug}>
        <SelectInput id="ad-model" value={v.drone_slug} invalid={!!errors.drone_slug} onChange={(e) => set({ drone_slug: e.target.value })}>
          <option value="">Choose the model</option>
          {drones.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.name}
            </option>
          ))}
          <option value={OTHER}>Others</option>
        </SelectInput>
      </Field>
      {v.drone_slug === OTHER && (
        <Field label="Drone brand and model" htmlFor="ad-other" error={errors.other_model}>
          <TextInput id="ad-other" value={v.other_model} onChange={(e) => set({ other_model: e.target.value })} />
        </Field>
      )}
      <Field label="Drone photos" error={errors.photos} hint="At least 2 photos, up to 5 MB each">
        <FileDrop
          slot="drone"
          max={8}
          value={photos}
          onChange={setPhotos}
          label="Add photos"
          invalid={!!errors.photos}
          getTarget={(file) => requestTarget("/api/partner/upload", { partner_id: partnerId, contentType: fileType(file), size: file.size }, token)}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Serial number" htmlFor="ad-serial" error={errors.serial_number}>
          <TextInput id="ad-serial" value={v.serial_number} onChange={(e) => set({ serial_number: e.target.value })} className="font-mono" />
        </Field>
        <Field label="Number of batteries" htmlFor="ad-bat" error={errors.batteries}>
          <TextInput id="ad-bat" inputMode="numeric" value={v.batteries} onChange={(e) => set({ batteries: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
        </Field>
      </div>
      <Field label="Condition" error={errors.condition}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DRONE_CONDITIONS.map((c) => (
            <Chip key={c} selected={v.condition === c} onClick={() => set({ condition: c })}>
              {c}
            </Chip>
          ))}
        </div>
      </Field>
      <Field label="NCAA drone registration number" htmlFor="ad-ncaa" optional>
        <TextInput id="ad-ncaa" value={v.ncaa_number} onChange={(e) => set({ ncaa_number: e.target.value })} className="font-mono" />
      </Field>
      <div className="flex gap-2">
        <Button size="lg" onClick={save} disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Send for review
        </Button>
        <Button variant="ghost" size="lg" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </section>
  )
}

// Dates ------------------------------------------------------------------------------------------

function Dates({ me, api, reload }: PanelProps) {
  const initial = useMemo(() => [...new Set(me.partners.flatMap((p) => p.unavailable_dates))].sort(), [me])
  const [dates, setDates] = useState<string[]>(initial)
  const [busy, setBusy] = useState(false)
  const dirty = dates.join() !== initial.join()
  const editable = me.partners.filter((p) => p.status === "approved")

  const toggle = (iso: string) => setDates((d) => (d.includes(iso) ? d.filter((x) => x !== iso) : [...d, iso].sort()))
  const save = async () => {
    setBusy(true)
    try {
      for (const p of editable) await api("/api/partner/dates", "PUT", { partner_id: p.id, dates })
      toast.success("Your dates are saved")
      await reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_320px]">
      <div>
        <Heading eyebrow="Availability" title="Days you are not free" body="Tap days to mark them. We will not assign you jobs on these days, and your drones show as unavailable." />
        <Calendar selectedDates={dates} onChange={toggle} />
      </div>
      <div className="flex flex-col gap-3 md:pt-28">
        <p className="eyebrow">{dates.length ? `${dates.length} day${dates.length === 1 ? "" : "s"} off` : "No days off"}</p>
        <div className="flex flex-wrap gap-2">
          {dates.map((d) => (
            <button
              key={d}
              onClick={() => toggle(d)}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[12.5px] transition hover:border-destructive/50"
            >
              <CalendarX2 className="size-3.5 text-subtle" />
              {formatEventDate(d, { short: true })}
              <X className="size-3.5 text-subtle" />
            </button>
          ))}
        </div>
        <Button size="lg" onClick={save} disabled={busy || !dirty || !editable.length}>
          {busy && <Loader2 className="animate-spin" />} Save dates
        </Button>
      </div>
    </div>
  )
}

// Payments ---------------------------------------------------------------------------------------

function Payments({ me, partner, api, reload }: PanelProps & { partner: PartnerView }) {
  const total = me.payouts.reduce((s, p) => s + p.amount, 0)
  const pending = me.bankRequests.find((r) => r.partner_id === partner.id && r.status === "pending")
  const [changing, setChanging] = useState(false)
  const [v, setV] = useState({ bank_name: "", account_number: "", account_name: "" })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const parsed = bankSchema.safeParse(v)
    if (!parsed.success) return setErrors(issuesToErrors(parsed.error.issues))
    setBusy(true)
    try {
      await api("/api/partner/bank", "POST", { partner_id: partner.id, ...v })
      toast.success("Request sent. We will email you once it is approved.")
      setChanging(false)
      setV({ bank_name: "", account_number: "", account_name: "" })
      await reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Heading eyebrow="Payments" title="Payment history" />
      <div className="grid gap-4 md:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-3">
          <div className="rounded-3xl border border-signal/30 bg-signal/[0.05] p-5">
            <p className="font-mono text-[10.5px] tracking-[0.14em] text-subtle uppercase">Paid to you so far</p>
            <p className="mt-2 font-heading text-[32px] font-semibold">{formatNaira(total)}</p>
          </div>
          {me.payouts.length ? (
            <ul className="divide-y divide-line rounded-3xl border border-line bg-surface">
              {me.payouts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-semibold">{formatEventDate(p.paid_on, { short: true })}</p>
                    <p className="truncate font-mono text-[12px] text-subtle">
                      Ref {p.reference}
                      {p.booking_reference ? ` · ${p.booking_reference}` : ""}
                    </p>
                    {p.note && <p className="text-[12.5px] text-subtle">{p.note}</p>}
                  </div>
                  <p className="shrink-0 font-mono text-[15px] font-semibold text-signal-ink">{formatNaira(p.amount)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No payouts yet. After each completed job, your payout shows here.</Empty>
          )}
        </div>
        <div className="h-fit rounded-3xl border border-line bg-surface p-5">
          <div className="flex items-center gap-2">
            <Banknote className="size-5 text-signal-ink" />
            <p className="eyebrow">We pay you at</p>
          </div>
          <p className="mt-3 text-[15px] font-semibold">{partner.bank_name}</p>
          <p className="font-mono text-[14px]">{partner.account_masked}</p>
          <p className="text-[13px] text-subtle">{partner.account_name}</p>
          {pending ? (
            <p className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-[12.5px] text-amber-700 dark:text-amber-200">
              Change to {pending.bank_name} {pending.account_number} is waiting for approval.
            </p>
          ) : null}
          {partner.status === "approved" &&
            (changing ? (
              <div className="mt-4 flex flex-col gap-4">
                <Field label="Bank" htmlFor="b-bank" error={errors.bank_name}>
                  <SelectInput id="b-bank" value={v.bank_name} onChange={(e) => (setV({ ...v, bank_name: e.target.value }), setErrors({}))}>
                    <option value="">Choose your bank</option>
                    {NIGERIAN_BANKS.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label="Account number" htmlFor="b-num" error={errors.account_number}>
                  <TextInput
                    id="b-num"
                    inputMode="numeric"
                    maxLength={10}
                    value={v.account_number}
                    onChange={(e) => (setV({ ...v, account_number: e.target.value.replace(/\D/g, "").slice(0, 10) }), setErrors({}))}
                    className="font-mono"
                  />
                </Field>
                <Field label="Account name" htmlFor="b-name" error={errors.account_name}>
                  <TextInput id="b-name" value={v.account_name} onChange={(e) => (setV({ ...v, account_name: e.target.value }), setErrors({}))} />
                </Field>
                <div className="flex gap-2">
                  <Button size="md" onClick={submit} disabled={busy}>
                    {busy && <Loader2 className="animate-spin" />} Send for approval
                  </Button>
                  <Button variant="ghost" size="md" onClick={() => setChanging(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" size="md" block className="mt-4" onClick={() => setChanging(true)}>
                Request a change
              </Button>
            ))}
          <p className="mt-3 text-[12px] leading-relaxed text-subtle">To keep your money safe, bank details only change after our team approves the request.</p>
        </div>
      </div>
    </div>
  )
}

// Profile ----------------------------------------------------------------------------------------

function Profile({ partner, passport, api, reload }: { partner: PartnerView; passport: string | null; api: Api; reload: () => Promise<void> }) {
  const { drones } = useBooking()
  const [v, setV] = useState({
    phone: displayPhone(partner.phone),
    whatsapp: displayPhone(partner.whatsapp),
    state: partner.state,
    city: partner.city,
    address: partner.address,
    years_experience: partner.years_experience === null ? "" : String(partner.years_experience),
    drones_can_fly: partner.drones_can_fly,
    other_drones: partner.other_drones ?? "",
    portfolio_url: partner.portfolio_url ?? "",
    note: partner.note ?? "",
    editing_tools: partner.editing_tools ?? [],
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof v>) => (setV((x) => ({ ...x, ...p })), setErrors({}))
  const flyer = partner.kind === "flyer"
  const editor = partner.kind === "editor"
  const locked = partner.status !== "approved"

  const save = async () => {
    const body = flyer
      ? { ...v, editing_tools: undefined }
      : editor
        ? { ...v, drones_can_fly: undefined, other_drones: undefined }
        : { ...v, years_experience: undefined, drones_can_fly: undefined, other_drones: undefined, portfolio_url: undefined, editing_tools: undefined }
    const parsed = profileEditSchema.safeParse(body)
    if (!parsed.success) return setErrors(issuesToErrors(parsed.error.issues))
    setBusy(true)
    try {
      await api("/api/partner/profile", "PATCH", { partner_id: partner.id, ...body })
      toast.success("Profile saved")
      await reload()
    } catch (e) {
      const errs = (e as { errors?: Record<string, string> }).errors
      if (errs) setErrors(errs)
      toast.error(e instanceof Error ? e.message : "Could not save")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Heading eyebrow={KIND_LABEL[partner.kind]} title="Your profile" />
      <div className="grid gap-4 md:grid-cols-[280px_1fr]">
        <div className="h-fit rounded-3xl border border-line bg-surface p-5">
          {passport ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={passport} alt="" className="aspect-square w-full rounded-2xl object-cover" />
          ) : null}
          <p className={cn("text-[18px] font-semibold", passport && "mt-4")}>{partner.full_name}</p>
          <p className="text-[13px] break-all text-subtle">{partner.email}</p>
          <Pill className="mt-3 bg-signal/15 text-signal-ink">{partner.status}</Pill>
          <p className="mt-3 text-[12px] leading-relaxed text-subtle">To change your name or email, message us on WhatsApp. Joined {formatEventDate(partner.created_at.slice(0, 10), { short: true })}.</p>
        </div>
        <div className="flex flex-col gap-5 rounded-3xl border border-line bg-surface/60 p-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Phone number" htmlFor="pr-phone" error={errors.phone}>
              <TextInput id="pr-phone" type="tel" inputMode="tel" disabled={locked} value={v.phone} onChange={(e) => set({ phone: e.target.value })} />
            </Field>
            <Field label="WhatsApp number" htmlFor="pr-wa" error={errors.whatsapp}>
              <TextInput id="pr-wa" type="tel" inputMode="tel" disabled={locked} value={v.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} />
            </Field>
            <Field label="State" htmlFor="pr-state" error={errors.state}>
              <SelectInput id="pr-state" disabled={locked} value={v.state} onChange={(e) => set({ state: e.target.value })}>
                {NIGERIAN_STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </SelectInput>
            </Field>
            <Field label="City or area" htmlFor="pr-city" error={errors.city}>
              <TextInput id="pr-city" disabled={locked} value={v.city} onChange={(e) => set({ city: e.target.value })} />
            </Field>
          </div>
          <Field label="Full address" htmlFor="pr-addr" error={errors.address}>
            <TextInput id="pr-addr" disabled={locked} value={v.address} onChange={(e) => set({ address: e.target.value })} />
          </Field>
          {flyer && (
            <>
              <Field label="Years of flying experience" htmlFor="pr-years" error={errors.years_experience}>
                <TextInput id="pr-years" inputMode="numeric" disabled={locked} value={v.years_experience} onChange={(e) => set({ years_experience: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
              </Field>
              <Field label="Drones you can fly">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[...drones.map((d) => ({ id: d.slug, name: d.name })), { id: OTHER, name: "Others" }].map((d) => (
                    <Chip
                      key={d.id}
                      multi
                      disabled={locked}
                      className="justify-start"
                      selected={v.drones_can_fly.includes(d.id)}
                      onClick={() =>
                        set({ drones_can_fly: v.drones_can_fly.includes(d.id) ? v.drones_can_fly.filter((x) => x !== d.id) : [...v.drones_can_fly, d.id] })
                      }
                    >
                      {d.name}
                    </Chip>
                  ))}
                </div>
              </Field>
              {v.drones_can_fly.includes(OTHER) && (
                <Field label="Which other drones?" htmlFor="pr-other">
                  <TextInput id="pr-other" disabled={locked} value={v.other_drones} onChange={(e) => set({ other_drones: e.target.value })} />
                </Field>
              )}
              <Field label="Link to your past drone work" htmlFor="pr-port" optional error={errors.portfolio_url}>
                <TextInput id="pr-port" type="url" disabled={locked} value={v.portfolio_url} onChange={(e) => set({ portfolio_url: e.target.value })} />
              </Field>
            </>
          )}
          {editor && (
            <>
              <Field label="Years of editing experience" htmlFor="pr-eyears" error={errors.years_experience}>
                <TextInput id="pr-eyears" inputMode="numeric" disabled={locked} value={v.years_experience} onChange={(e) => set({ years_experience: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
              </Field>
              <Field label="Software you edit with">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[...new Set([...EDITING_TOOLS, ...v.editing_tools])].map((t) => (
                    <Chip
                      key={t}
                      multi
                      disabled={locked}
                      className="justify-start"
                      selected={v.editing_tools.includes(t)}
                      onClick={() => set({ editing_tools: v.editing_tools.includes(t) ? v.editing_tools.filter((x) => x !== t) : [...v.editing_tools, t] })}
                    >
                      {t}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Link to videos you have edited" htmlFor="pr-eport" error={errors.portfolio_url}>
                <TextInput id="pr-eport" type="url" disabled={locked} value={v.portfolio_url} onChange={(e) => set({ portfolio_url: e.target.value })} />
              </Field>
            </>
          )}
          <Field label="Note to the team" htmlFor="pr-note" optional>
            <TextArea id="pr-note" disabled={locked} value={v.note} maxLength={1000} onChange={(e) => set({ note: e.target.value })} className="min-h-20" />
          </Field>
          <Button size="lg" onClick={save} disabled={busy || locked} className="self-start">
            {busy && <Loader2 className="animate-spin" />} Save profile
          </Button>
        </div>
      </div>
    </div>
  )
}
