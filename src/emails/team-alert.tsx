import type { Booking } from "@/lib/types"
import { deliverableLabels, formatEventDate, formatTime } from "@/lib/format"
import { EmailLayout, GreenButton, H, P, RefBadge, Rows } from "./layout"

export default function TeamAlertEmail({ booking, siteUrl }: { booking: Booking; siteUrl: string }) {
  return (
    <EmailLayout preview={`New booking ${booking.reference} from ${booking.full_name}`} siteUrl={siteUrl}>
      <H>{booking.is_custom ? "New custom booking to check" : "New booking request"}</H>
      {booking.is_custom ? (
        <P>
          {booking.full_name} registered a booking we agreed in person: a {booking.event_type.toLowerCase()} on{" "}
          {formatEventDate(booking.event_date)}. They say they were told to pay NGN {(booking.custom_amount ?? 0).toLocaleString("en-NG")}.
          Check it matches, then accept or decline it in the dashboard.
        </P>
      ) : (
        <P>
          {booking.full_name} wants a {booking.drone_name} for a {booking.event_type.toLowerCase()} on{" "}
          {formatEventDate(booking.event_date)}.
        </P>
      )}
      <RefBadge reference={booking.reference} />
      <Rows
        rows={[
          ["Name", booking.full_name],
          ["Email", booking.email],
          ["Phone", booking.phone],
          ["WhatsApp", booking.whatsapp],
          ["Event", booking.event_type],
          ["Date and time", `${formatEventDate(booking.event_date)} at ${formatTime(booking.start_time)}`],
          ["Duration", booking.duration === "Custom" ? booking.custom_duration || "Custom" : booking.duration],
          ["Venue", booking.venue_name],
          ["Address", `${booking.address}, ${booking.city}, ${booking.state}`],
          ["Setting", booking.setting],
          ...(booking.guests ? [["Guests", booking.guests] as [string, string]] : []),
          ["Drone", booking.drone_name],
          ["Deliverables", deliverableLabels(booking.deliverables).join(", ")],
          ["Editor", booking.needs_editor ? "Wants an edited video, match an editor" : "Not needed"],
          ...(booking.is_custom ? [["Amount they were told", `NGN ${(booking.custom_amount ?? 0).toLocaleString("en-NG")}`] as [string, string]] : []),
          [
            "Pilot",
            booking.needs_pilot
              ? `Match them with an Astro_Fly pilot (+NGN ${booking.pilot_fee.toLocaleString("en-NG")})`
              : "They have their own pilot",
          ],
          ["Notes", booking.notes || "None"],
          ["Payment", booking.pay_option === "deposit" ? "Wants to pay a deposit now" : "Pay after confirmation"],
        ]}
      />
      <GreenButton href={`${siteUrl}/admin?booking=${booking.reference}`}>Open the booking</GreenButton>
    </EmailLayout>
  )
}
