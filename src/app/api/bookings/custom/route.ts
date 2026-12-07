import { NextResponse } from "next/server"
import { customBookingSchema } from "@/lib/booking-schema"
import { issuesToErrors } from "@/lib/partners"
import { createCustomBooking } from "@/lib/server/bookings"
import { sendBookingEmails } from "@/lib/server/email"
import { pushToTeam } from "@/lib/server/push"

/** Custom bookings: jobs we agreed in person, registered on the site so they can be tracked and paid. */
export async function POST(req: Request) {
  const parsed = customBookingSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    const errors = issuesToErrors(parsed.error.issues)
    return NextResponse.json({ error: Object.values(errors)[0] ?? "Check the form", errors }, { status: 422 })
  }
  try {
    const booking = await createCustomBooking(parsed.data)
    await Promise.all([
      sendBookingEmails(booking),
      pushToTeam({
        title: `Custom booking ${booking.reference}`,
        body: `${booking.full_name}: ${booking.event_type} on ${booking.event_date}, told NGN ${parsed.data.amount.toLocaleString("en-NG")}. Check and accept it.`,
        url: `/admin?booking=${booking.reference}`,
        tag: `booking-${booking.reference}`,
      }).catch((e) => console.error("[push]", e)),
    ])
    return NextResponse.json({ reference: booking.reference, email: booking.email })
  } catch (e) {
    console.error("[bookings] custom create failed", e)
    return NextResponse.json({ error: "We could not save your booking. Please try again or message us on WhatsApp." }, { status: 500 })
  }
}
