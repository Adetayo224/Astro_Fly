import { NextResponse } from "next/server"
import { issuesToErrors } from "@/lib/partners"
import { reviewSchema } from "@/lib/reviews"
import { submitReview } from "@/lib/server/reviews"
import { handle } from "@/lib/server/route"

/** Public review form. Saved as pending; the team approves it before it shows. */
export async function POST(req: Request) {
  const parsed = reviewSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    const errors = issuesToErrors(parsed.error.issues)
    return NextResponse.json({ error: Object.values(errors)[0], errors }, { status: 422 })
  }
  const { website, ...review } = parsed.data
  // Honeypot filled in: pretend it worked so the bot moves on, but save nothing
  if (website) return NextResponse.json({ ok: true })
  return handle(async () => {
    await submitReview(review)
    return { ok: true }
  })
}
