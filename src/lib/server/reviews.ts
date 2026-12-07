import "server-only"
import { cacheLife, cacheTag, revalidateTag } from "next/cache"
import { TeamNoticeEmail } from "@/emails/partner-emails"
import type { AdminReview, ReviewStatus, ReviewSummary } from "@/lib/reviews"
import { site } from "@/lib/site"
import { sendMail, teamRecipients } from "./email"
import { UserError } from "./partners"
import { get, insert, list, PT, remove, update } from "./store"
import { supabaseAdmin } from "./supabase"

const lagosToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" })

/** Approved reviews for the public site, newest first, with the average and total. */
export async function getPublicReviews(): Promise<ReviewSummary> {
  "use cache"
  cacheLife("minutes")
  cacheTag("reviews")
  try {
    const rows = await list<AdminReview>(PT.reviews, { eq: { status: "approved" }, order: { column: "created_at", ascending: false } })
    const total = rows.length
    const average = total ? Math.round((rows.reduce((s, r) => s + r.rating, 0) / total) * 10) / 10 : 0
    return {
      total,
      average,
      reviews: rows.slice(0, 60).map((r) => ({
        id: r.id,
        first_name: r.first_name ?? r.name.trim().split(/\s+/)[0],
        rating: r.rating,
        message: r.message,
        created_at: r.created_at,
      })),
    }
  } catch (e) {
    // Reviews table not set up yet: show the empty state
    console.warn("[reviews] skipped:", e instanceof Error ? e.message : e)
    return { reviews: [], average: 0, total: 0 }
  }
}

const refresh = () => revalidateTag("reviews", { expire: 0 })

export async function submitReview(
  input: { name: string; email: string; rating: number; message: string },
  opts: { alert?: boolean } = {},
): Promise<string | null> {
  const today = lagosToday()
  const already = await list<AdminReview>(PT.reviews, { eq: { email: input.email, review_day: today }, limit: 1 })
  if (already.length) throw new UserError("You already sent a review today. Thank you, we have it.")
  let id: string | null = null
  try {
    const row = await insert<{ id: string }>(PT.reviews, {
      name: input.name,
      email: input.email,
      rating: input.rating,
      message: input.message,
      status: "pending",
      review_day: today,
      reviewed_by: null,
      reviewed_at: null,
      // The database fills first_name itself; the local demo store needs it set here
      ...(supabaseAdmin() ? {} : { first_name: input.name.trim().split(/\s+/)[0] }),
    })
    id = row.id
  } catch (e) {
    if (e instanceof Error && e.message === "duplicate") throw new UserError("You already sent a review today. Thank you, we have it.")
    throw e
  }
  // Ratings send their own team email
  if (opts.alert === false) return id
  const stars = "★".repeat(input.rating) + "☆".repeat(5 - input.rating)
  const team = await teamRecipients()
  await Promise.all(
    team.map((to) =>
      sendMail(
        to,
        `New review to approve: ${input.rating} of 5 from ${input.name}`,
        TeamNoticeEmail({
          title: "New review waiting for approval",
          lines: [`${input.name} left a review on the website. It stays hidden until you approve it.`, `"${input.message}"`],
          rows: [
            ["Rating", `${stars} (${input.rating} of 5)`],
            ["Name", input.name],
            ["Email", input.email],
          ],
          cta: { href: `${site.url}/admin?tab=reviews`, label: "Approve or reject" },
          siteUrl: site.url,
        }),
        "review-alert",
        input.email,
      ),
    ),
  )
  return id
}

export function listReviews() {
  return list<AdminReview>(PT.reviews, { order: { column: "created_at", ascending: false }, limit: 1000 })
}

export async function setReviewStatus(id: string, status: Exclude<ReviewStatus, "pending">, by: string) {
  const r = await get<AdminReview>(PT.reviews, { id })
  if (!r) throw new UserError("Review not found")
  await update(PT.reviews, { id }, { status, reviewed_by: by, reviewed_at: new Date().toISOString() })
  refresh()
}

export async function deleteReview(id: string) {
  await remove(PT.reviews, { id })
  refresh()
}
