import { z } from "zod"

/** Customer reviews written on the website. Shared by the form and the server. */

export const REVIEW_MAX = 500
export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export const reviewSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80, "Use 80 characters or fewer"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  rating: z.number({ message: "Tap the stars to rate us" }).int().min(1, "Tap the stars to rate us").max(5),
  message: z.string().trim().min(1, "Write a few words about your shoot").max(REVIEW_MAX, `Keep it to ${REVIEW_MAX} characters`),
  /** Honeypot: hidden from people, bots fill it in */
  website: z.string().optional(),
})
export type ReviewInput = z.input<typeof reviewSchema>

/** What the public sees: first name only, never the email */
export interface PublicReview {
  id: string
  first_name: string
  rating: number
  message: string
  created_at: string
}

export interface ReviewSummary {
  reviews: PublicReview[]
  average: number
  total: number
}

export interface AdminReview extends PublicReview {
  name: string
  email: string
  status: ReviewStatus
  review_day: string
  reviewed_by: string | null
  reviewed_at: string | null
}

export function formatReviewDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

// Ratings after a completed booking -----------------------------------------------------------

const star = (msg: string) => z.number({ message: msg }).int().min(1, msg).max(5)

export const ratingSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  reference: z.string().trim().toUpperCase().regex(/^AF\d{4}[A-Z0-9]{4}$/),
  site_rating: star("Rate the website and app"),
  flyer_rating: star("Rate your Flyer").optional(),
  editor_rating: star("Rate your editor").optional(),
  message: z.string().trim().max(REVIEW_MAX, `Keep it to ${REVIEW_MAX} characters`).optional(),
})
export type RatingInput = z.input<typeof ratingSchema>

export interface BookingRating {
  id: string
  booking_id: string
  site_rating: number
  flyer_rating: number | null
  flyer_partner_id: string | null
  flyer_name: string | null
  editor_rating: number | null
  editor_partner_id: string | null
  editor_name: string | null
  message: string | null
  review_id: string | null
  created_at: string
}

/** Who the customer can rate on a completed booking, and their rating if already given */
export interface RatingState {
  can_rate: boolean
  flyer_name: string | null
  editor_name: string | null
  rating: Pick<BookingRating, "site_rating" | "flyer_rating" | "editor_rating" | "message" | "created_at"> | null
}

export interface RatingSummary {
  average: number
  count: number
}
