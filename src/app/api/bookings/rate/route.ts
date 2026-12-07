import { NextResponse } from "next/server"
import { issuesToErrors } from "@/lib/partners"
import { ratingSchema } from "@/lib/reviews"
import { lookupBooking } from "@/lib/server/bookings"
import { ratingState, submitRating } from "@/lib/server/ratings"
import { handle } from "@/lib/server/route"

/** Customer stars for a completed booking: the website or app, their Flyer and their editor, plus an optional review. */
export async function POST(req: Request) {
  const parsed = ratingSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    const errors = issuesToErrors(parsed.error.issues)
    return NextResponse.json({ error: Object.values(errors)[0], errors }, { status: 422 })
  }
  return handle(async () => {
    await submitRating(parsed.data)
    const found = await lookupBooking(parsed.data.reference, parsed.data.email)
    return { rating: found ? await ratingState(found.booking) : null }
  })
}
