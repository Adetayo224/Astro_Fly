import "server-only"
import { TeamNoticeEmail } from "@/emails/partner-emails"
import type { Assignment, Partner } from "@/lib/partners"
import type { BookingRating, RatingState, RatingSummary } from "@/lib/reviews"
import { site } from "@/lib/site"
import type { Booking } from "@/lib/types"
import { addNote, getBookingByReference } from "./bookings"
import { sendMail, teamRecipients } from "./email"
import { UserError } from "./partners"
import { submitReview } from "./reviews"
import { get, insert, list, PT, update } from "./store"

const stars = (n: number) => `${"★".repeat(n)}${"☆".repeat(5 - n)} (${n} of 5)`

/** The Flyer and editor who worked on the booking, from accepted or completed jobs, else the names on the booking. */
async function crew(b: Booking) {
  const jobs = await list<Assignment>(PT.assignments, { eq: { booking_id: b.id }, in: { status: ["accepted", "completed"] } }).catch(() => [])
  const pick = async (role: "flyer" | "editor", fallback: string | null) => {
    const job = jobs.filter((a) => a.role === role).sort((x, y) => Number(y.status === "completed") - Number(x.status === "completed"))[0]
    const p = job ? await get<Partner>(PT.partners, { id: job.partner_id }) : null
    if (p) return { id: p.id as string | null, name: p.full_name }
    return fallback ? { id: null, name: fallback } : null
  }
  return { flyer: await pick("flyer", b.needs_pilot ? b.pilot_name : null), editor: await pick("editor", b.editor_name) }
}

export async function ratingState(b: Booking): Promise<RatingState> {
  try {
    const [existing, c] = await Promise.all([get<BookingRating>(PT.ratings, { booking_id: b.id }), crew(b)])
    const first = (n?: string | null) => (n ? n.trim().split(/\s+/)[0] : null)
    return {
      can_rate: b.status === "completed" && !existing,
      flyer_name: first(c.flyer?.name),
      editor_name: first(c.editor?.name),
      rating: existing
        ? { site_rating: existing.site_rating, flyer_rating: existing.flyer_rating, editor_rating: existing.editor_rating, message: existing.message, created_at: existing.created_at }
        : null,
    }
  } catch (e) {
    // Ratings table not set up yet
    console.warn("[ratings] skipped:", e instanceof Error ? e.message : e)
    return { can_rate: false, flyer_name: null, editor_name: null, rating: null }
  }
}

export async function submitRating(input: {
  email: string
  reference: string
  site_rating: number
  flyer_rating?: number
  editor_rating?: number
  message?: string
}) {
  const b = await getBookingByReference(input.reference)
  if (!b || b.email.toLowerCase() !== input.email) throw new UserError("We could not find that booking")
  if (b.status !== "completed") throw new UserError("You can rate us once your booking is completed")
  if (await get(PT.ratings, { booking_id: b.id })) throw new UserError("You already rated this booking. Thank you!")
  const c = await crew(b)
  if (c.flyer && !input.flyer_rating) throw new UserError("Rate your Flyer")
  if (c.editor && !input.editor_rating) throw new UserError("Rate your editor")
  const message = input.message?.trim() || null

  let row: BookingRating
  try {
    row = await insert<BookingRating>(PT.ratings, {
      booking_id: b.id,
      site_rating: input.site_rating,
      flyer_rating: c.flyer ? input.flyer_rating : null,
      flyer_partner_id: c.flyer?.id ?? null,
      flyer_name: c.flyer?.name ?? null,
      editor_rating: c.editor ? input.editor_rating : null,
      editor_partner_id: c.editor?.id ?? null,
      editor_name: c.editor?.name ?? null,
      message,
      review_id: null,
    })
  } catch (e) {
    if (e instanceof Error && e.message === "duplicate") throw new UserError("You already rated this booking. Thank you!")
    throw e
  }

  // A written review also joins the public reviews, after the team approves it
  if (message) {
    try {
      const reviewId = await submitReview({ name: b.full_name, email: b.email, rating: input.site_rating, message }, { alert: false })
      if (reviewId) await update(PT.ratings, { id: row.id }, { review_id: reviewId })
    } catch (e) {
      // For example a review already sent today: the rating itself is saved
      console.warn("[ratings] review not added:", e instanceof Error ? e.message : e)
    }
  }

  await addNote(b.id, b.status, "Thank you for rating us")
  const rows: [string, string][] = [
    ["Website and app", stars(input.site_rating)],
    ...(c.flyer && input.flyer_rating ? ([[`Flyer: ${c.flyer.name}`, stars(input.flyer_rating)]] as [string, string][]) : []),
    ...(c.editor && input.editor_rating ? ([[`Editor: ${c.editor.name}`, stars(input.editor_rating)]] as [string, string][]) : []),
    ["Booking", b.reference],
  ]
  const team = await teamRecipients()
  await Promise.all(
    team.map((to) =>
      sendMail(
        to,
        `New rating: ${input.site_rating} of 5 from ${b.full_name} (${b.reference})`,
        TeamNoticeEmail({
          title: "A customer rated their booking",
          lines: [
            `${b.full_name} rated their ${b.event_type.toLowerCase()} on ${b.event_date}.`,
            ...(message ? [`"${message}"`, "Their written review is waiting in the Reviews tab for your approval."] : ["They did not write a review."]),
          ],
          rows,
          cta: { href: `${site.url}/admin?booking=${b.reference}`, label: "Open the booking" },
          siteUrl: site.url,
        }),
        "rating-alert",
        b.email,
      ),
    ),
  )
  return row
}

export async function bookingRating(bookingId: string) {
  return get<BookingRating>(PT.ratings, { booking_id: bookingId }).catch(() => null)
}

/** Average stars per partner, for Flyers and editors. */
export async function partnerRatings(): Promise<Map<string, RatingSummary>> {
  const rows = await list<BookingRating>(PT.ratings).catch(() => [] as BookingRating[])
  const acc = new Map<string, number[]>()
  for (const r of rows) {
    if (r.flyer_partner_id && r.flyer_rating) acc.set(r.flyer_partner_id, [...(acc.get(r.flyer_partner_id) ?? []), r.flyer_rating])
    if (r.editor_partner_id && r.editor_rating) acc.set(r.editor_partner_id, [...(acc.get(r.editor_partner_id) ?? []), r.editor_rating])
  }
  const out = new Map<string, RatingSummary>()
  for (const [id, xs] of acc) out.set(id, { average: Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10, count: xs.length })
  return out
}
