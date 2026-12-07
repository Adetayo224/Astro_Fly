import { Section, Text } from "@react-email/components"
import { formatEventDate, formatTime } from "@/lib/format"
import { KIND_LABEL, type PartnerKind } from "@/lib/partners"
import { formatNaira } from "@/lib/site"
import { C, Divider, EmailLayout, GreenButton, H, P, Rows } from "./layout"

/** Emails for drone owners, Flyers and editors. All use the green and black Astro_Fly layout. */

const first = (name: string) => name.trim().split(/\s+/)[0] || "there"
const role = (k: PartnerKind) => (k === "owner" ? "drone owner" : k === "flyer" ? "Flyer" : "video editor")

function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((para, i) => (
        <P key={i}>
          {para.split("\n").map((line, j) => (
            <span key={j}>
              {j > 0 && <br />}
              {line}
            </span>
          ))}
        </P>
      ))}
    </>
  )
}

function Badge({ label, value }: { label: string; value: string }) {
  return (
    <Section style={{ border: `1px solid ${C.green}`, borderRadius: 12, padding: "14px 16px", margin: "8px 0 20px", background: "#0B1A12" }}>
      <Text style={{ margin: 0, color: C.muted, fontSize: 11, letterSpacing: 2, fontFamily: "monospace" }}>{label}</Text>
      <Text style={{ margin: "4px 0 0", color: C.green, fontSize: 20, fontWeight: 700 }}>{value}</Text>
    </Section>
  )
}

export function EnrollmentReceivedEmail({ name, kind, siteUrl }: { name: string; kind: PartnerKind; siteUrl: string }) {
  return (
    <EmailLayout preview="We received your enrollment" siteUrl={siteUrl}>
      <H>We received your enrollment</H>
      <P>Hello {first(name)},</P>
      <P>
        Thank you for applying to join Astro_Fly as {kind === "editor" ? "a video editor" : `a ${role(kind)}`}. Your details are with our team and your application is now
        pending review.
      </P>
      <Badge label="STATUS" value="Pending review" />
      <P>
        We check every application by hand, including your documents{kind === "owner" ? " and drone photos" : ""}. This usually
        takes two to five working days. We will email you as soon as there is a decision.
      </P>
      <P>If any of your details change before then, reply to this email and let us know.</P>
      <P>The Astro_Fly team</P>
    </EmailLayout>
  )
}

export function EnrollmentAlertEmail({
  name,
  kind,
  rows,
  siteUrl,
}: {
  name: string
  kind: PartnerKind
  rows: [string, string][]
  siteUrl: string
}) {
  return (
    <EmailLayout preview={`New ${KIND_LABEL[kind].toLowerCase()} application from ${name}`} siteUrl={siteUrl}>
      <H>New {KIND_LABEL[kind].toLowerCase()} application</H>
      <P>{name} has applied. Review the documents and approve or reject them in the dashboard.</P>
      <Rows rows={rows} />
      <GreenButton href={`${siteUrl}/admin?tab=approvals`}>Open Pending Approvals</GreenButton>
    </EmailLayout>
  )
}

export function PartnerApprovedEmail({
  name,
  kind,
  link,
  existingAccount,
  siteUrl,
}: {
  name: string
  kind: PartnerKind
  link: string
  existingAccount: boolean
  siteUrl: string
}) {
  return (
    <EmailLayout preview={`You are now an Astro_Fly ${role(kind)}`} siteUrl={siteUrl}>
      <H>You are now an Astro_Fly {role(kind)}</H>
      <P>Hello {first(name)},</P>
      <P>
        Good news. Your application has been approved and you are now part of the Astro_Fly network.{" "}
        {kind === "editor"
          ? "When a customer near you wants their footage edited, we email you the job. The first editor to accept it gets it."
          : `When a customer books a shoot near you, we can assign the job to you${kind === "owner" ? " and your drone" : ""}.`}
      </P>
      <Badge label="STATUS" value="Approved" />
      <P>
        {existingAccount
          ? "You already have a Samfred login with this email. Use the button below if you need to set a new password, then sign in to your dashboard."
          : "Tap the button below to set your password. Then sign in to your dashboard."}
      </P>
      <GreenButton href={link}>Set your password</GreenButton>
      <P>
        <span style={{ fontSize: 13 }}>
          The button works once and expires after a short time. If it has expired, open {siteUrl}/partner and use Forgot
          password.
        </span>
      </P>
      <Divider />
      <P>In your dashboard you can:</P>
      <Rows
        rows={
          kind === "editor"
            ? [
                ["Jobs", "Accept editing jobs near you"],
                ["Footage", "Open the raw footage link and paste back your finished video link"],
                ["Payments", "See every payout we send you"],
              ]
            : kind === "owner"
            ? [
                ["Drones", "Add drones and mark each one Available or Unavailable"],
                ["Dates", "Set the days you are not free"],
                ["Jobs", "Accept or decline jobs we assign to you"],
                ["Payments", "See every payout we send you"],
              ]
            : [
                ["Dates", "Set the days you are not free"],
                ["Jobs", "Accept or decline jobs we assign to you"],
                ["Payments", "See every payout we send you"],
              ]
        }
      />
      <P>Welcome aboard. The Astro_Fly team</P>
    </EmailLayout>
  )
}

export function PartnerRejectedEmail({
  name,
  kind,
  reason,
  siteUrl,
}: {
  name: string
  kind: PartnerKind
  reason: string
  siteUrl: string
}) {
  return (
    <EmailLayout preview="An update on your Astro_Fly application" siteUrl={siteUrl}>
      <H>An update on your application</H>
      <P>Hello {first(name)},</P>
      <P>
        Thank you for your interest in joining Astro_Fly as a {role(kind)}. After reviewing your application, we are not able to
        approve it at this time.
      </P>
      <Section style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: "14px 16px", margin: "8px 0 18px" }}>
        <Text style={{ margin: "0 0 6px", color: C.muted, fontSize: 11, letterSpacing: 2, fontFamily: "monospace" }}>REASON</Text>
        <Paragraphs text={reason} />
      </Section>
      <P>
        You are welcome to apply again once this is sorted. If you have questions, simply reply to this email and we will be glad
        to help.
      </P>
      <P>Kind regards, the Astro_Fly team</P>
    </EmailLayout>
  )
}

export interface JobEmailInfo {
  reference: string
  event_type: string
  event_date: string
  start_time: string
  duration: string
  venue_name: string
  address: string
  city: string
  state: string
  drone_name: string
}

function jobRows(job: JobEmailInfo, role: PartnerKind, droneLabel: string | null, fee: number | null): [string, string][] {
  return [
    ["Booking", job.reference],
    ["Event", job.event_type],
    ["Date", `${formatEventDate(job.event_date)} at ${formatTime(job.start_time)}`],
    ["Duration", job.duration],
    ["Venue", `${job.venue_name}, ${job.address}, ${job.city}, ${job.state}`],
    ["Your role", KIND_LABEL[role]],
    ...(role === "editor" ? [] : ([["Drone", droneLabel || job.drone_name]] as [string, string][])),
    ...(fee ? ([["Your fee", formatNaira(fee)]] as [string, string][]) : []),
  ]
}

export function JobAssignedEmail({
  name,
  role,
  job,
  droneLabel,
  fee,
  siteUrl,
  openOffer = false,
}: {
  name: string
  role: PartnerKind
  job: JobEmailInfo
  droneLabel: string | null
  fee: number | null
  siteUrl: string
  /** Sent to several editors at once: the first to accept gets the job */
  openOffer?: boolean
}) {
  if (role === "editor") {
    return (
      <EmailLayout preview={`Editing job near you: ${job.event_type} on ${formatEventDate(job.event_date, { short: true })}`} siteUrl={siteUrl}>
        <H>{openOffer ? "An editing job is available near you" : "You have a new editing job"}</H>
        <P>Hello {first(name)},</P>
        <P>
          {openOffer
            ? "A customer wants their drone footage edited. We sent this job to the editors near them, and the first one to accept gets it. Tap Accept the job to take it."
            : "We would like you to edit the footage from this shoot. Please open your dashboard and accept or decline it as soon as you can."}
        </P>
        <Rows rows={jobRows(job, role, null, fee)} />
        <GreenButton href={`${siteUrl}/partner?tab=jobs`}>Accept the job</GreenButton>
        <P>
          <span style={{ fontSize: 13 }}>
            Once you accept, you get the raw footage link in your dashboard and by email as soon as the shoot crew uploads it. When you
            finish, paste your edited video link in the dashboard.
          </span>
        </P>
      </EmailLayout>
    )
  }
  return (
    <EmailLayout preview={`New job: ${job.event_type} on ${formatEventDate(job.event_date, { short: true })}`} siteUrl={siteUrl}>
      <H>You have a new job</H>
      <P>Hello {first(name)},</P>
      <P>We would like you on this shoot. Please open your dashboard and accept or decline it as soon as you can.</P>
      <Rows rows={jobRows(job, role, droneLabel, fee)} />
      <GreenButton href={`${siteUrl}/partner?tab=jobs`}>Accept or decline</GreenButton>
      <P>
        <span style={{ fontSize: 13 }}>If you cannot make it, decline quickly so we can find someone else for the customer.</span>
      </P>
    </EmailLayout>
  )
}

export function JobReminderEmail({
  name,
  role,
  job,
  droneLabel,
  siteUrl,
}: {
  name: string
  role: PartnerKind
  job: JobEmailInfo
  droneLabel: string | null
  siteUrl: string
}) {
  return (
    <EmailLayout preview={`Reminder: your shoot is tomorrow at ${formatTime(job.start_time)}`} siteUrl={siteUrl}>
      <H>Your shoot is tomorrow</H>
      <P>Hello {first(name)},</P>
      <P>
        A quick reminder about tomorrow&apos;s job. Please charge every battery, clear the memory cards and plan to arrive at least
        45 minutes early.
      </P>
      <Rows rows={jobRows(job, role, droneLabel, null)} />
      <GreenButton href={`${siteUrl}/partner?tab=jobs`}>View the job</GreenButton>
    </EmailLayout>
  )
}

export function PayoutEmail({
  name,
  amount,
  paidOn,
  reference,
  bank,
  job,
  siteUrl,
}: {
  name: string
  amount: number
  paidOn: string
  reference: string
  bank: string
  job: JobEmailInfo | null
  siteUrl: string
}) {
  return (
    <EmailLayout preview={`Payout of ${formatNaira(amount)} sent`} siteUrl={siteUrl}>
      <H>{job ? "Job completed and payout sent" : "Payout sent"}</H>
      <P>Hello {first(name)},</P>
      <P>
        {job
          ? `Thank you for a great job at the ${job.event_type.toLowerCase()} on ${formatEventDate(job.event_date)}. We have marked it completed and sent your payout.`
          : "We have sent you a payout."}
      </P>
      <Badge label="AMOUNT" value={formatNaira(amount)} />
      <Rows
        rows={[
          ["Date paid", formatEventDate(paidOn)],
          ["Payment reference", reference],
          ["Paid to", bank],
          ...(job ? ([["Booking", job.reference]] as [string, string][]) : []),
        ]}
      />
      <GreenButton href={`${siteUrl}/partner?tab=payments`}>See your payment history</GreenButton>
      <P>
        <span style={{ fontSize: 13 }}>Transfers can take a few hours to show. If it has not arrived after a day, reply to this email.</span>
      </P>
    </EmailLayout>
  )
}

export function PartnerMessageEmail({
  name,
  subject,
  message,
  siteUrl,
  cta,
}: {
  name: string
  subject: string
  message: string
  siteUrl: string
  cta?: { href: string; label: string }
}) {
  return (
    <EmailLayout preview={subject} siteUrl={siteUrl}>
      <H>{subject}</H>
      <P>Hello {first(name)},</P>
      <Paragraphs text={message} />
      {cta && <GreenButton href={cta.href}>{cta.label}</GreenButton>}
      <P>The Astro_Fly team</P>
      {!cta && <GreenButton href={`${siteUrl}/partner`}>Open your dashboard</GreenButton>}
    </EmailLayout>
  )
}

export function TeamNoticeEmail({
  title,
  lines,
  rows,
  cta,
  siteUrl,
}: {
  title: string
  lines: string[]
  rows?: [string, string][]
  cta?: { href: string; label: string }
  siteUrl: string
}) {
  return (
    <EmailLayout preview={title} siteUrl={siteUrl}>
      <H>{title}</H>
      {lines.map((l, i) => (
        <P key={i}>{l}</P>
      ))}
      {rows && <Rows rows={rows} />}
      {cta && <GreenButton href={cta.href}>{cta.label}</GreenButton>}
    </EmailLayout>
  )
}
