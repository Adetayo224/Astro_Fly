import type { Booking } from "@/lib/types"
import { deliverableLabels, formatEventDate, formatTime } from "@/lib/format"
import { BankDetails, Divider, EmailLayout, GreenButton, H, P, RefBadge, Rows } from "./layout"

export default function BookingConfirmationEmail({
  booking,
  siteUrl,
  depositNaira = 20000,
}: {
  booking: Booking
  siteUrl: string
  depositNaira?: number
}) {
  const first = booking.full_name.split(" ")[0]
  const wa = `https://wa.me/2349069583537?text=${encodeURIComponent(
    `Hello Astro_Fly, my booking reference is ${booking.reference}.`,
  )}`
  return (
    <EmailLayout preview={`We have your booking. Reference ${booking.reference}`} siteUrl={siteUrl}>
      <H>Thank you, {first}. We have your booking.</H>
      {booking.is_custom ? (
        <P>
          We are checking that these details match what we agreed with you. Once we accept your booking, we email you the amount to
          pay and our bank details. Your shoot is scheduled as soon as payment lands. Keep this reference handy.
        </P>
      ) : (
        <P>
          Our team will check your event details and confirm your date within 24 hours. Keep this reference handy. You will need it to check your booking.
        </P>
      )}
      <RefBadge reference={booking.reference} />
      {booking.is_custom ? (
        <Rows
          rows={[
            ["Event", booking.event_type],
            ["Date", `${formatEventDate(booking.event_date)} at ${formatTime(booking.start_time)}`],
            ["Venue", `${booking.venue_name}, ${booking.city}, ${booking.state}`],
            ["Amount you were told", `NGN ${(booking.custom_amount ?? 0).toLocaleString("en-NG")}`],
            ["Edited video", booking.needs_editor ? "Yes, we match you with an editor" : "No, raw footage only"],
          ]}
        />
      ) : (
      <Rows
        rows={[
          ["Event", booking.event_type],
          ["Date", formatEventDate(booking.event_date)],
          ["Start time", formatTime(booking.start_time)],
          ["Booked for", booking.duration === "Full day" ? "Full day" : booking.duration === "Custom" ? booking.custom_duration || "Custom" : `${booking.duration}, by the hour`],
          ["Venue", `${booking.venue_name}, ${booking.city}`],
          ["Drone", booking.drone_name],
          ["You want", deliverableLabels(booking.deliverables).join(", ")],
          ["Pilot", booking.needs_pilot ? "We will match you with an Astro_Fly pilot" : "Your own pilot"],
          ["Price", booking.price ? `NGN ${booking.price.toLocaleString("en-NG")}` : "To be confirmed"],
        ]}
      />
      )}
      {booking.pay_option === "deposit" ? (
        <>
          <Divider />
          <P>You chose to pay now to hold your date. Transfer it to the account below. Your date is held once we confirm it by email.</P>
          <BankDetails
            reference={booking.reference}
            amount={`NGN ${Math.min(depositNaira + booking.pilot_fee, booking.price || Infinity).toLocaleString("en-NG")}${booking.pilot_fee ? ` (includes NGN ${booking.pilot_fee.toLocaleString("en-NG")} for your pilot)` : ""}`}
          />
        </>
      ) : null}
      <Divider />
      <P>Questions before then? Message us on WhatsApp and quote your reference.</P>
      <GreenButton href={wa}>Chat with us on WhatsApp</GreenButton>
      <P>
        <span style={{ fontSize: 13 }}>
          Track your booking any time at {siteUrl.replace(/^https?:\/\//, "")}/bookings
        </span>
      </P>
    </EmailLayout>
  )
}
