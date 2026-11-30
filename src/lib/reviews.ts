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
