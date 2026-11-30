"use client"
import { Check, Loader2, RefreshCw, Trash2, X } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Segmented } from "@/components/booking/fields"
import { Stars } from "@/components/reviews/stars"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDateTime } from "@/lib/format"
import { REVIEW_STATUSES, type AdminReview, type ReviewStatus } from "@/lib/reviews"
import { useAdminApi } from "./admin-api"
import { PanelHeading } from "./partners-panel"

const LABEL: Record<ReviewStatus, string> = { pending: "Pending", approved: "Approved", rejected: "Rejected" }

/** Approve, reject or delete reviews written on the website. Only approved ones show publicly. */
export function ReviewsPanel({ token, onCount }: { token: string; onCount?: (n: number) => void }) {
  const api = useAdminApi(token)
  const [reviews, setReviews] = useState<AdminReview[] | null>(null)
  const [tab, setTab] = useState<ReviewStatus>("pending")
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const apply = useCallback(
    (list: AdminReview[]) => {
      setReviews(list)
      onCount?.(list.filter((r) => r.status === "pending").length)
    },
    [onCount],
  )

  const load = useCallback(async () => {
    try {
      apply((await api<{ reviews: AdminReview[] }>("/api/admin/reviews")).reviews)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load reviews")
    }
  }, [api, apply])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])

  const decide = async (id: string, status: "approved" | "rejected") => {
    setBusy(id)
    try {
      apply((await api<{ reviews: AdminReview[] }>("/api/admin/reviews", "PATCH", { id, status })).reviews)
      toast.success(status === "approved" ? "Approved. It now shows on the website." : "Rejected. It stays hidden.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save")
    } finally {
      setBusy(null)
    }
  }

  const destroy = async (id: string) => {
    setBusy(id)
    try {
      apply((await api<{ reviews: AdminReview[] }>(`/api/admin/reviews?id=${id}`, "DELETE")).reviews)
      toast.success("Review deleted")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete")
    } finally {
      setBusy(null)
      setConfirmDelete(null)
    }
  }

  const count = (s: ReviewStatus) => reviews?.filter((r) => r.status === s).length ?? 0
  const shown = reviews?.filter((r) => r.status === tab) ?? []

  return (
    <div>
      <PanelHeading
        eyebrow="Reviews"
        title="Customer reviews"
        body="Reviews written on the website wait here. Only approved ones show on the home page, with the first name only."
        action={
          <Button variant="outline" size="md" onClick={load}>
            <RefreshCw /> Refresh
          </Button>
        }
      />
      <div className="mt-6 max-w-md">
        <Segmented value={tab} onChange={setTab} options={REVIEW_STATUSES.map((s) => ({ id: s, label: `${LABEL[s]} ${count(s)}` }))} />
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {!reviews ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-3xl" />)
        ) : shown.length ? (
          shown.map((r) => (
            <article key={r.id} className="rounded-3xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Stars value={r.rating} />
                  <p className="mt-2 text-[15px] font-semibold">
                    {r.name} <span className="text-[13px] font-normal break-all text-subtle">{r.email}</span>
                  </p>
                  <p className="font-mono text-[11px] text-subtle">
                    {formatDateTime(r.created_at)}
                    {r.reviewed_by ? ` · ${LABEL[r.status].toLowerCase()} by ${r.reviewed_by}` : ""}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-[14.5px] leading-relaxed break-words whitespace-pre-line">{r.message}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {r.status !== "approved" && (
                  <Button size="sm" disabled={busy === r.id} onClick={() => decide(r.id, "approved")}>
                    {busy === r.id ? <Loader2 className="animate-spin" /> : <Check />} Approve
                  </Button>
                )}
                {r.status !== "rejected" && (
                  <Button variant="outline" size="sm" disabled={busy === r.id} onClick={() => decide(r.id, "rejected")}>
                    <X /> {r.status === "approved" ? "Hide (reject)" : "Reject"}
                  </Button>
                )}
                {confirmDelete === r.id ? (
                  <>
                    <Button variant="danger" size="sm" disabled={busy === r.id} onClick={() => destroy(r.id)}>
                      Yes, delete
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(null)}>
                      Keep
                    </Button>
                  </>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(r.id)}>
                    <Trash2 /> Delete
                  </Button>
                )}
              </div>
            </article>
          ))
        ) : (
          <p className="rounded-3xl border border-dashed border-fg/15 py-16 text-center text-subtle">
            {tab === "pending" ? "No reviews waiting. New ones show here and you get an email." : `No ${LABEL[tab].toLowerCase()} reviews.`}
          </p>
        )}
      </div>
    </div>
  )
}
