import { NextResponse } from "next/server"
import { z } from "zod"
import { BOOKING_STATUSES } from "@/lib/types"
import { requireAdmin } from "@/lib/server/admin-auth"
import { addNote, getBookingById, listEvents, updateBooking } from "@/lib/server/bookings"
import { sendPilotEmail, sendStatusEmail } from "@/lib/server/email"
import { autoOfferEditing } from "@/lib/server/partners"
import { bookingRating } from "@/lib/server/ratings"

export async function GET(req: Request, ctx: RouteContext<"/api/admin/bookings/[id]">) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  const { id } = await ctx.params
  const booking = await getBookingById(id)
  if (!booking) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json({ booking, events: await listEvents(id), rating: await bookingRating(id) })
}

const patchSchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  price: z.number().int().min(0).max(100_000_000).nullable().optional(),
  admin_note: z.string().max(2000).nullable().optional(),
  notify: z.boolean().default(true),
  message: z.string().max(1000).nullable().optional(),
  pilot_name: z.string().trim().max(120).nullable().optional(),
  pilot_phone: z.string().trim().max(40).nullable().optional(),
})

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/bookings/[id]">) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  const { id } = await ctx.params
  const parsed = patchSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Invalid update" }, { status: 422 })
  const { notify, message, ...patch } = parsed.data
  const result = await updateBooking(id, patch, message || undefined)
  if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 })
  let emailed = false
  if (notify && (result.statusChanged || message)) {
    await sendStatusEmail(result.booking, message)
    emailed = true
  }
  // Confirmed or paid: send the editing job to editors near them (once)
  if (result.statusChanged) await autoOfferEditing(result.booking)
  // A newly matched (or changed) pilot is introduced to the customer by email
  const pilotChanged =
    Boolean(result.booking.pilot_name) &&
    (result.booking.pilot_name !== result.previous.pilot_name || result.booking.pilot_phone !== result.previous.pilot_phone)
  if (pilotChanged) {
    await addNote(id, result.booking.status, `Pilot matched: ${result.booking.pilot_name}`)
    if (notify) {
      await sendPilotEmail(result.booking)
      emailed = true
    }
  }
  return NextResponse.json({ booking: result.booking, events: await listEvents(id), emailed })
}
