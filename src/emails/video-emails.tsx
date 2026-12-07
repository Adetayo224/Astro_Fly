import { Section, Text } from "@react-email/components"
import { formatEventDate } from "@/lib/format"
import type { Booking } from "@/lib/types"
import { C, EmailLayout, GreenButton, H, P, RefBadge, Rows } from "./layout"

/** Emails sent when raw footage or the finished edit is shared as a link. */

const first = (name: string) => name.trim().split(/\s+/)[0] || "there"

function LinkBox({ label, url }: { label: string; url: string }) {
  return (
    <Section style={{ border: `1px solid ${C.green}`, borderRadius: 12, padding: "14px 16px", margin: "8px 0 16px", background: "#0B1A12" }}>
      <Text style={{ margin: 0, color: C.muted, fontSize: 11, letterSpacing: 2, fontFamily: "monospace" }}>{label}</Text>
      <Text style={{ margin: "6px 0 0", color: C.green, fontSize: 13, wordBreak: "break-all" }}>{url}</Text>
    </Section>
  )
}

/** To the customer when the raw footage link is added */
export function RawFootageCustomerEmail({ booking, siteUrl }: { booking: Booking; siteUrl: string }) {
  return (
    <EmailLayout preview={`Your raw footage is ready (${booking.reference})`} siteUrl={siteUrl}>
      <H>Your raw footage is ready</H>
      <P>Hello {first(booking.full_name)},</P>
      <P>
        The footage from your {booking.event_type.toLowerCase()} on {formatEventDate(booking.event_date)} is uploaded. Open the link below
        to watch or download it.
        {booking.needs_editor ? " Your editor is now working on the final video, and we will email you the moment it is ready." : ""}
      </P>
      <LinkBox label="RAW FOOTAGE" url={booking.raw_video_url ?? ""} />
      <GreenButton href={booking.raw_video_url ?? siteUrl}>Open the raw footage</GreenButton>
      <P>
        <span style={{ fontSize: 13 }}>
          You can also find this link any time on your booking page: {siteUrl.replace(/^https?:\/\//, "")}/bookings?ref={booking.reference}
        </span>
      </P>
    </EmailLayout>
  )
}

/** To the customer when the edited video is delivered */
export function EditedVideoCustomerEmail({ booking, siteUrl }: { booking: Booking; siteUrl: string }) {
  return (
    <EmailLayout preview={`Your edited video is ready (${booking.reference})`} siteUrl={siteUrl}>
      <H>Your edited video is ready</H>
      <P>Hello {first(booking.full_name)},</P>
      <P>
        Your finished video from the {booking.event_type.toLowerCase()} on {formatEventDate(booking.event_date)} is done. Thank you for
        flying with Astro_Fly. We hope you love it.
      </P>
      <LinkBox label="EDITED VIDEO" url={booking.edited_video_url ?? ""} />
      <GreenButton href={booking.edited_video_url ?? siteUrl}>Watch your video</GreenButton>
      {booking.raw_video_url ? (
        <P>
          <span style={{ fontSize: 13 }}>Raw footage: {booking.raw_video_url}</span>
        </P>
      ) : null}
      <RefBadge reference={booking.reference} />
      <P>How did we do? Tap a few stars to rate the website, your Flyer and your editor. It takes a few seconds.</P>
      <GreenButton href={`${siteUrl}/bookings?ref=${booking.reference}#rate`}>Rate your experience</GreenButton>
      <P>
        <span style={{ fontSize: 13 }}>Please download your files soon. Shared links may not stay online forever.</span>
      </P>
    </EmailLayout>
  )
}

/** To the editor when the raw footage for their job is ready */
export function RawFootageEditorEmail({ name, booking, siteUrl }: { name: string; booking: Booking; siteUrl: string }) {
  return (
    <EmailLayout preview={`Raw footage ready to edit (${booking.reference})`} siteUrl={siteUrl}>
      <H>Raw footage is ready to edit</H>
      <P>Hello {first(name)},</P>
      <P>
        The footage for your editing job is uploaded. Download it from the link below. When the video is done, upload it to Google
        Drive (or similar), set the link so anyone with it can view, and paste it in your dashboard. We send it to the customer
        straight away.
      </P>
      <Rows
        rows={[
          ["Booking", booking.reference],
          ["Event", booking.event_type],
          ["Date", formatEventDate(booking.event_date)],
          ["Venue", `${booking.venue_name}, ${booking.city}, ${booking.state}`],
        ]}
      />
      <LinkBox label="RAW FOOTAGE" url={booking.raw_video_url ?? ""} />
      <GreenButton href={`${siteUrl}/partner?tab=jobs`}>Open the job</GreenButton>
    </EmailLayout>
  )
}

/** To the team when a link is added */
export function VideoTeamEmail({
  booking,
  kind,
  by,
  siteUrl,
}: {
  booking: Booking
  kind: "raw" | "edited"
  by: string
  siteUrl: string
}) {
  const url = kind === "raw" ? booking.raw_video_url : booking.edited_video_url
  return (
    <EmailLayout preview={`${kind === "raw" ? "Raw footage" : "Edited video"} added for ${booking.reference}`} siteUrl={siteUrl}>
      <H>{kind === "raw" ? "Raw footage added" : "Edited video delivered"}</H>
      <P>
        {by} added the {kind === "raw" ? "raw footage" : "edited video"} link for {booking.reference} ({booking.event_type},{" "}
        {formatEventDate(booking.event_date)}). The customer has been emailed
        {kind === "raw" && booking.needs_editor ? ", and so has the editor if one has accepted" : ""}.
      </P>
      <LinkBox label={kind === "raw" ? "RAW FOOTAGE" : "EDITED VIDEO"} url={url ?? ""} />
      <GreenButton href={`${siteUrl}/admin?booking=${booking.reference}`}>Open the booking</GreenButton>
    </EmailLayout>
  )
}
