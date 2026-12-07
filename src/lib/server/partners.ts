import "server-only"
import type { z } from "zod"
import {
  EnrollmentAlertEmail,
  EnrollmentReceivedEmail,
  JobAssignedEmail,
  JobReminderEmail,
  PartnerApprovedEmail,
  PartnerMessageEmail,
  PartnerRejectedEmail,
  PayoutEmail,
  TeamNoticeEmail,
  type JobEmailInfo,
} from "@/emails/partner-emails"
import { EditedVideoCustomerEmail, RawFootageCustomerEmail, RawFootageEditorEmail, VideoTeamEmail } from "@/emails/video-emails"
import {
  displayPhone,
  KIND_LABEL,
  KIND_PHRASE,
  maskAccount,
  OTHER,
  type Assignment,
  type BankRequest,
  type droneEntrySchema,
  type editorEnrollSchema,
  type flyerEnrollSchema,
  type MessageAudience,
  type MessageLog,
  type ownerEnrollSchema,
  type Partner,
  type PartnerDrone,
  type PartnerJob,
  type PartnerKind,
  type PartnerListItem,
  type PartnerStatus,
  type Payout,
  type profileEditSchema,
} from "@/lib/partners"
import { site } from "@/lib/site"
import type { Booking, Drone, DroneCategory } from "@/lib/types"
import { addNote, getBookingById, listBookings, updateBooking } from "./bookings"
import { addCatalogueDrone, getCatalogueFresh, refreshCatalogue } from "./drones"
import { sendMail, sendPilotEmail, teamRecipients } from "./email"
import { listFolder, publishToCatalogue, removeFolder, signedViewUrls } from "./files"
import { createPasswordLink, ownsPartner, type PartnerSession } from "./partner-auth"
import { partnerRatings } from "./ratings"
import { get, insert, list, PT, remove, update } from "./store"

/** Errors whose message is safe and useful to show the person. */
export class UserError extends Error {}

const now = () => new Date().toISOString()
const lagosDate = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * 86400000).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" })

async function droneNames() {
  const all = await getCatalogueFresh()
  return new Map(all.map((d) => [d.slug, d.name]))
}
function droneLabel(d: Pick<PartnerDrone, "drone_slug" | "other_model">, names: Map<string, string>) {
  if (d.drone_slug) return names.get(d.drone_slug) ?? d.drone_slug
  return `${d.other_model ?? "Other drone"} (not in catalogue yet)`
}

function jobInfo(b: Booking): JobEmailInfo {
  return {
    reference: b.reference,
    event_type: b.event_type,
    event_date: b.event_date,
    start_time: b.start_time,
    duration: b.duration,
    venue_name: b.venue_name,
    address: b.address,
    city: b.city,
    state: b.state,
    drone_name: b.drone_name,
  }
}

async function alertTeam(subject: string, title: string, lines: string[], rows?: [string, string][], tab = "approvals") {
  const team = await teamRecipients()
  await Promise.all(
    team.map((to) =>
      sendMail(
        to,
        subject,
        TeamNoticeEmail({ title, lines, rows, cta: { href: `${site.url}/admin?tab=${tab}`, label: "Open the dashboard" }, siteUrl: site.url }),
        "team-partner",
      ),
    ),
  )
}

// Enrollment -------------------------------------------------------------------------------

async function assertNoLiveApplication(kind: PartnerKind, email: string) {
  const rows = await list<Partner>(PT.partners, { eq: { kind, email }, in: { status: ["pending", "approved", "suspended"] } })
  const row = rows[0]
  if (!row) return
  if (row.status === "pending") throw new UserError("We already have your application with this email. We will email you once it is reviewed.")
  if (row.status === "approved")
    throw new UserError(`You are already with Astro_Fly as ${KIND_PHRASE[kind]}. Sign in to your dashboard instead.`)
  throw new UserError("Your account is on hold. Please contact us on WhatsApp so we can help.")
}

async function assertUploaded(folder: string, paths: string[]) {
  if (paths.some((p) => !p.startsWith(`${folder}/`))) throw new UserError("Please add your files again and resubmit.")
  const have = new Set(await listFolder(folder))
  if (paths.some((p) => !have.has(p))) throw new UserError("One of your files did not finish uploading. Please add it again.")
}

async function assertFreshEnrollment(id: string) {
  if (await get(PT.partners, { id })) throw new UserError("This form was already sent. Refresh the page to start again.")
}

async function assertCatalogueSlug(slug: string) {
  if (slug === OTHER) return
  const names = await droneNames()
  if (!names.has(slug)) throw new UserError("Choose a drone model from the list, or pick Others.")
}

function baseRow(
  input: z.output<typeof ownerEnrollSchema> | z.output<typeof flyerEnrollSchema> | z.output<typeof editorEnrollSchema>,
  kind: PartnerKind,
) {
  return {
    id: input.enrollment_id,
    kind,
    status: "pending" as PartnerStatus,
    user_id: null,
    full_name: input.full_name,
    email: input.email,
    phone: input.phone,
    whatsapp: input.whatsapp,
    state: input.state,
    city: input.city,
    address: input.address,
    bank_name: input.bank_name,
    account_number: input.account_number,
    account_name: input.account_name,
    years_experience: null as number | null,
    drones_can_fly: [] as string[],
    other_drones: null as string | null,
    editing_tools: [] as string[],
    id_front_path: null as string | null,
    id_back_path: null as string | null,
    licence_path: null as string | null,
    passport_path: null as string | null,
    portfolio_url: null as string | null,
    note: null as string | null,
    unavailable_dates: [] as string[],
    rejection_reason: null,
    admin_note: null,
    terms_accepted_at: now(),
    approved_at: null,
  }
}

async function insertPartner(row: ReturnType<typeof baseRow>) {
  try {
    return await insert<Partner>(PT.partners, row)
  } catch (e) {
    if (e instanceof Error && e.message === "duplicate") throw new UserError("We already have an application with this email.")
    throw e
  }
}

function droneRow(partnerId: string, d: z.output<typeof droneEntrySchema>, review: "pending" | "approved") {
  return {
    partner_id: partnerId,
    drone_slug: d.drone_slug === OTHER ? null : d.drone_slug,
    other_model: d.drone_slug === OTHER ? d.other_model || null : null,
    photos: d.photos,
    serial_number: d.serial_number,
    batteries: d.batteries,
    condition: d.condition,
    ncaa_number: d.ncaa_number || null,
    review_status: review,
    available: true,
  }
}

async function sendEnrollmentEmails(p: Partner, rows: [string, string][]) {
  const team = await teamRecipients()
  await Promise.all([
    sendMail(p.email, "We received your enrollment", EnrollmentReceivedEmail({ name: p.full_name, kind: p.kind, siteUrl: site.url }), "partner-received"),
    ...team.map((to) =>
      sendMail(
        to,
        `New ${KIND_LABEL[p.kind].toLowerCase()} application: ${p.full_name} (${p.state})`,
        EnrollmentAlertEmail({ name: p.full_name, kind: p.kind, rows, siteUrl: site.url }),
        "partner-alert",
        p.email,
      ),
    ),
  ])
}

export async function enrollOwner(input: z.output<typeof ownerEnrollSchema>) {
  await assertNoLiveApplication("owner", input.email)
  await assertFreshEnrollment(input.enrollment_id)
  await assertCatalogueSlug(input.drone.drone_slug)
  await assertUploaded(input.enrollment_id, input.drone.photos)
  const partner = await insertPartner({ ...baseRow(input, "owner"), note: input.note || null })
  await insert<PartnerDrone>(PT.partnerDrones, droneRow(partner.id, input.drone, "pending"))
  const names = await droneNames()
  const model = input.drone.drone_slug === OTHER ? `${input.drone.other_model} (Others, not in catalogue)` : names.get(input.drone.drone_slug)!
  await sendEnrollmentEmails(partner, [
    ["Name", partner.full_name],
    ["Email", partner.email],
    ["Phone", displayPhone(partner.phone)],
    ["Location", `${partner.city}, ${partner.state}`],
    ["Drone", model],
    ["Condition", input.drone.condition],
  ])
  return partner
}

export async function enrollFlyer(input: z.output<typeof flyerEnrollSchema>) {
  await assertNoLiveApplication("flyer", input.email)
  await assertFreshEnrollment(input.enrollment_id)
  const files = [input.id_front_path, input.id_back_path, input.passport_path, input.licence_path].filter(Boolean) as string[]
  await assertUploaded(input.enrollment_id, files)
  const names = await droneNames()
  const canFly = input.drones_can_fly.filter((s) => s === OTHER || names.has(s))
  const partner = await insertPartner({
    ...baseRow(input, "flyer"),
    years_experience: input.years_experience,
    drones_can_fly: canFly,
    other_drones: canFly.includes(OTHER) ? input.other_drones || null : null,
    id_front_path: input.id_front_path,
    id_back_path: input.id_back_path,
    licence_path: input.licence_path || null,
    passport_path: input.passport_path,
    portfolio_url: input.portfolio_url || null,
  })
  await sendEnrollmentEmails(partner, [
    ["Name", partner.full_name],
    ["Email", partner.email],
    ["Phone", displayPhone(partner.phone)],
    ["Location", `${partner.city}, ${partner.state}`],
    ["Experience", `${input.years_experience} years`],
    ["Licence", input.licence_path ? "Uploaded" : "Not provided"],
  ])
  return partner
}

export async function enrollEditor(input: z.output<typeof editorEnrollSchema>) {
  await assertNoLiveApplication("editor", input.email)
  await assertFreshEnrollment(input.enrollment_id)
  await assertUploaded(input.enrollment_id, [input.id_front_path, input.id_back_path, input.passport_path])
  const tools = [
    ...input.editing_tools.filter((t) => t !== OTHER),
    ...(input.editing_tools.includes(OTHER) && input.other_tools ? [input.other_tools] : []),
  ]
  const partner = await insertPartner({
    ...baseRow(input, "editor"),
    years_experience: input.years_experience,
    editing_tools: tools,
    id_front_path: input.id_front_path,
    id_back_path: input.id_back_path,
    passport_path: input.passport_path,
    portfolio_url: input.portfolio_url,
  })
  await sendEnrollmentEmails(partner, [
    ["Name", partner.full_name],
    ["Email", partner.email],
    ["Phone", displayPhone(partner.phone)],
    ["Location", `${partner.city}, ${partner.state}`],
    ["Experience", `${input.years_experience} years`],
    ["Edits with", tools.join(", ")],
    ["Past work", input.portfolio_url],
  ])
  return partner
}

// Admin: lists and details ---------------------------------------------------------------------

function toListItem(p: Partner, drones: PartnerDrone[], jobs: Assignment[]): PartnerListItem {
  const { account_number, ...rest } = p
  return {
    ...rest,
    account_masked: maskAccount(account_number),
    drones_count: drones.filter((d) => d.partner_id === p.id).length,
    jobs_count: jobs.filter((a) => a.partner_id === p.id).length,
  }
}

export async function listPartnersForAdmin(kind?: PartnerKind): Promise<PartnerListItem[]> {
  const [partners, drones, jobs, ratings] = await Promise.all([
    list<Partner>(PT.partners, { eq: kind ? { kind } : {}, order: { column: "created_at", ascending: false } }),
    list<PartnerDrone>(PT.partnerDrones),
    list<Assignment>(PT.assignments),
    partnerRatings(),
  ])
  return partners.map((p) => ({
    ...toListItem(p, drones, jobs),
    rating_avg: ratings.get(p.id)?.average,
    rating_count: ratings.get(p.id)?.count,
  }))
}

export async function partnerDetail(id: string) {
  const partner = await get<Partner>(PT.partners, { id })
  if (!partner) return null
  const [drones, bankRequests, assignments, payouts, names, bookings] = await Promise.all([
    list<PartnerDrone>(PT.partnerDrones, { eq: { partner_id: id }, order: { column: "created_at" } }),
    list<BankRequest>(PT.bankRequests, { eq: { partner_id: id }, order: { column: "created_at", ascending: false } }),
    list<Assignment>(PT.assignments, { eq: { partner_id: id }, order: { column: "created_at", ascending: false } }),
    list<Payout>(PT.payouts, { eq: { partner_id: id }, order: { column: "paid_on", ascending: false } }),
    droneNames(),
    listBookings(),
  ])
  const byId = new Map(bookings.map((b) => [b.id, b]))
  const docPaths = [partner.id_front_path, partner.id_back_path, partner.licence_path, partner.passport_path].filter(Boolean) as string[]
  const files = await signedViewUrls([...docPaths, ...drones.flatMap((d) => d.photos)])
  return {
    partner,
    drones: drones.map((d) => ({ ...d, label: droneLabel(d, names) })),
    bankRequests,
    assignments: assignments.map((a) => {
      const b = byId.get(a.booking_id)
      return { ...a, booking_reference: b?.reference ?? "", event_date: b?.event_date ?? "", event_type: b?.event_type ?? "" }
    }),
    payouts,
    files,
    rating: (await partnerRatings()).get(id) ?? null,
  }
}

// Admin: decisions ------------------------------------------------------------------------------

async function mustGetPartner(id: string) {
  const p = await get<Partner>(PT.partners, { id })
  if (!p) throw new UserError("That person was not found")
  return p
}

async function sendApprovalEmail(p: Partner, origin?: string) {
  const { link, userId, existingAccount } = await createPasswordLink(p.email, origin)
  const sent = await sendMail(
    p.email,
    `You are now an Astro_Fly ${p.kind === "owner" ? "drone owner" : p.kind === "flyer" ? "Flyer" : "editor"}`,
    PartnerApprovedEmail({ name: p.full_name, kind: p.kind, link, existingAccount, siteUrl: site.url }),
    "partner-approved",
  )
  return { userId, sent }
}

export async function approvePartner(id: string, origin?: string) {
  const p = await mustGetPartner(id)
  if (p.status === "approved") throw new UserError("Already approved")
  const { userId, sent } = await sendApprovalEmail(p, origin)
  await update(PT.partners, { id }, { status: "approved", approved_at: now(), rejection_reason: null, user_id: userId ?? p.user_id })
  await update(PT.partnerDrones, { partner_id: id, review_status: "pending" }, { review_status: "approved" })
  refreshCatalogue()
  return { emailed: sent }
}

export async function resendLoginLink(id: string, origin?: string) {
  const p = await mustGetPartner(id)
  if (p.status !== "approved") throw new UserError("Only approved people can sign in")
  const { userId, sent } = await sendApprovalEmail(p, origin)
  if (userId && !p.user_id) await update(PT.partners, { id }, { user_id: userId })
  return { emailed: sent }
}

export async function rejectPartner(id: string, reason: string) {
  const p = await mustGetPartner(id)
  await update(PT.partners, { id }, { status: "rejected", rejection_reason: reason })
  await update(PT.partnerDrones, { partner_id: id, review_status: "pending" }, { review_status: "rejected" })
  refreshCatalogue()
  const sent = await sendMail(
    p.email,
    "An update on your Astro_Fly application",
    PartnerRejectedEmail({ name: p.full_name, kind: p.kind, reason, siteUrl: site.url }),
    "partner-rejected",
  )
  return { emailed: sent }
}

/** Suspend, reactivate (approved) or remove. Removing keeps the record and history but hides them everywhere. */
export async function setPartnerStatus(id: string, status: "approved" | "suspended" | "removed") {
  const p = await mustGetPartner(id)
  if (status === "approved" && !["suspended", "removed"].includes(p.status)) throw new UserError("Use Approve for new applications")
  await update(PT.partners, { id }, { status })
  if (status !== "approved") {
    // Open jobs go back to the team to reassign
    const open = await list<Assignment>(PT.assignments, { eq: { partner_id: id }, in: { status: ["assigned", "accepted"] } })
    for (const a of open) await update(PT.assignments, { id: a.id }, { status: "cancelled" })
  }
  refreshCatalogue()
}

export async function adminEditPartner(id: string, patch: Partial<Partner>) {
  await mustGetPartner(id)
  const [row] = await update<Partner>(PT.partners, { id }, patch)
  refreshCatalogue()
  return row
}

/** Deletes the person, their drones, jobs, payouts and every uploaded file. Their login is kept (shared Samfred project). */
export async function deletePartner(id: string) {
  await mustGetPartner(id)
  await removeFolder(id)
  // Supabase cascades these; the local demo store does not
  await remove(PT.payouts, { partner_id: id })
  await remove(PT.assignments, { partner_id: id })
  await remove(PT.bankRequests, { partner_id: id })
  await remove(PT.partnerDrones, { partner_id: id })
  await remove(PT.partners, { id })
  refreshCatalogue()
}

// Admin: pending approvals --------------------------------------------------------------------

export async function pendingApprovals() {
  const [partners, drones, bankReqs, names] = await Promise.all([
    list<Partner>(PT.partners, { order: { column: "created_at", ascending: true } }),
    list<PartnerDrone>(PT.partnerDrones, { eq: { review_status: "pending" } }),
    list<BankRequest>(PT.bankRequests, { eq: { status: "pending" } }),
    droneNames(),
  ])
  const byId = new Map(partners.map((p) => [p.id, p]))
  const allDrones = await list<PartnerDrone>(PT.partnerDrones)
  const jobs = await list<Assignment>(PT.assignments)
  const newDrones = drones.filter((d) => byId.get(d.partner_id)?.status === "approved")
  const files = await signedViewUrls(newDrones.flatMap((d) => d.photos))
  return {
    owners: partners.filter((p) => p.kind === "owner" && p.status === "pending").map((p) => toListItem(p, allDrones, jobs)),
    flyers: partners.filter((p) => p.kind === "flyer" && p.status === "pending").map((p) => toListItem(p, allDrones, jobs)),
    editors: partners.filter((p) => p.kind === "editor" && p.status === "pending").map((p) => toListItem(p, allDrones, jobs)),
    drones: newDrones.map((d) => ({
      ...d,
      label: droneLabel(d, names),
      partner_name: byId.get(d.partner_id)?.full_name ?? "",
      photo_urls: d.photos.map((p) => files[p]).filter(Boolean),
    })),
    bankRequests: bankReqs.map((r) => {
      const p = byId.get(r.partner_id)
      return {
        ...r,
        partner_name: p?.full_name ?? "",
        partner_kind: p?.kind ?? "owner",
        current: p ? `${p.bank_name}, ${p.account_number}, ${p.account_name}` : "",
      }
    }),
  }
}

export async function reviewPartnerDrone(id: string, approve: boolean) {
  const d = await get<PartnerDrone>(PT.partnerDrones, { id })
  if (!d) throw new UserError("Drone not found")
  await update(PT.partnerDrones, { id }, { review_status: approve ? "approved" : "rejected" })
  refreshCatalogue()
  const p = await get<Partner>(PT.partners, { id: d.partner_id })
  if (p) {
    const names = await droneNames()
    const label = droneLabel(d, names)
    await sendMail(
      p.email,
      approve ? "Your drone is approved" : "About the drone you added",
      PartnerMessageEmail({
        name: p.full_name,
        subject: approve ? "Your drone is approved" : "About the drone you added",
        message: approve
          ? `Your ${label} is now approved. Customers can book it whenever you mark it Available in your dashboard.`
          : `We could not approve the ${label} you added. Reply to this email if you would like to know more.`,
        siteUrl: site.url,
      }),
      "partner-drone",
    )
  }
}

export async function decideBankRequest(id: string, approve: boolean, by: string) {
  const r = await get<BankRequest>(PT.bankRequests, { id })
  if (!r || r.status !== "pending") throw new UserError("That request was already handled")
  if (approve) {
    await update(PT.partners, { id: r.partner_id }, { bank_name: r.bank_name, account_number: r.account_number, account_name: r.account_name })
  }
  await update(PT.bankRequests, { id }, { status: approve ? "approved" : "rejected", decided_by: by, decided_at: now() })
  const p = await get<Partner>(PT.partners, { id: r.partner_id })
  if (p) {
    await sendMail(
      p.email,
      approve ? "Your bank details were updated" : "Your bank details were not changed",
      PartnerMessageEmail({
        name: p.full_name,
        subject: approve ? "Your bank details were updated" : "Your bank details were not changed",
        message: approve
          ? `From now on we will pay you at ${r.bank_name}, account ${maskAccount(r.account_number)} (${r.account_name}).`
          : "We could not approve the new bank details you sent, so we will keep paying into your current account. Reply to this email if you have questions.",
        siteUrl: site.url,
      }),
      "partner-bank",
    )
  }
}

// Catalogue -------------------------------------------------------------------------------------

export async function catalogueOverview() {
  const [catalogue, partners, drones] = await Promise.all([
    getCatalogueFresh(),
    list<Partner>(PT.partners),
    list<PartnerDrone>(PT.partnerDrones),
  ])
  const byId = new Map(partners.map((p) => [p.id, p]))
  const live = (d: PartnerDrone) => byId.get(d.partner_id)?.status === "approved" && d.review_status === "approved"
  const others = drones.filter((d) => !d.drone_slug && d.review_status !== "rejected" && byId.get(d.partner_id)?.status !== "removed")
  const files = await signedViewUrls(others.flatMap((d) => d.photos))
  return {
    catalogue: catalogue.map((c) => ({
      ...c,
      owner_count: drones.filter((d) => d.drone_slug === c.slug && live(d)).length,
    })),
    others: others.map((d) => ({
      ...d,
      partner_name: byId.get(d.partner_id)?.full_name ?? "",
      partner_status: byId.get(d.partner_id)?.status ?? "pending",
      photo_urls: d.photos.map((p) => ({ path: p, url: files[p] })).filter((x) => x.url),
    })),
  }
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)

export interface CatalogueInput {
  name: string
  tagline: string
  category: DroneCategory
  camera: string
  video: string
  flight_time: string
  weight: string
  range: string
  photo_path?: string
  image_url?: string
}

/** One click: turn an owner's "Others" drone into a catalogue model and link it to that owner. */
export async function addOtherToCatalogue(partnerDroneId: string, input: CatalogueInput) {
  const d = await get<PartnerDrone>(PT.partnerDrones, { id: partnerDroneId })
  if (!d) throw new UserError("Drone not found")
  if (d.drone_slug) throw new UserError("This drone is already in the catalogue")
  const slug = slugify(input.name)
  if (!slug) throw new UserError("Enter a name")
  let image = input.image_url || ""
  if (!image) {
    const path = input.photo_path && d.photos.includes(input.photo_path) ? input.photo_path : d.photos[0]
    if (!path) throw new UserError("Choose a photo")
    image = await publishToCatalogue(path, slug)
  }
  const catalogue = await getCatalogueFresh()
  const drone: Omit<Drone, "id" | "available_count"> = {
    slug,
    name: input.name,
    tagline: input.tagline,
    description: input.tagline,
    status: "coming_soon",
    category: input.category,
    image,
    weight: input.weight,
    flight_time: input.flight_time,
    camera: input.camera,
    video: input.video,
    range: input.range,
    sensing: "",
    best_for: [],
    sort_order: Math.max(0, ...catalogue.map((c) => c.sort_order)) + 1,
    fleet_count: 0,
  }
  await addCatalogueDrone(drone)
  await update(PT.partnerDrones, { id: partnerDroneId }, { drone_slug: slug })
  refreshCatalogue()
  return slug
}

export async function linkDroneToModel(partnerDroneId: string, slug: string) {
  const names = await droneNames()
  if (!names.has(slug)) throw new UserError("Pick a model from the catalogue")
  await update(PT.partnerDrones, { id: partnerDroneId }, { drone_slug: slug })
  refreshCatalogue()
}

// Jobs ------------------------------------------------------------------------------------------

export interface Candidate {
  id: string
  full_name: string
  phone: string
  state: string
  city: string
  same_state: boolean
  unavailable: boolean
  busy: boolean
  drones?: { id: string; label: string; matches: boolean; available: boolean }[]
  can_fly_booked_drone?: boolean
}

export async function bookingJobs(bookingId: string) {
  const booking = await getBookingById(bookingId)
  if (!booking) throw new UserError("Booking not found")
  const [assignments, partners, drones, allJobs, bookings, names, payouts] = await Promise.all([
    list<Assignment>(PT.assignments, { eq: { booking_id: bookingId }, order: { column: "created_at" } }),
    list<Partner>(PT.partners, { eq: { status: "approved" } }),
    list<PartnerDrone>(PT.partnerDrones, { eq: { review_status: "approved" } }),
    list<Assignment>(PT.assignments, { in: { status: ["assigned", "accepted"] } }),
    listBookings(),
    droneNames(),
    list<Payout>(PT.payouts),
  ])
  const dateOf = new Map(bookings.map((b) => [b.id, b.event_date]))
  const busyIds = new Set(
    allJobs.filter((a) => a.booking_id !== bookingId && dateOf.get(a.booking_id) === booking.event_date).map((a) => a.partner_id),
  )
  const people = new Map<string, Partner>()
  for (const id of new Set(assignments.map((a) => a.partner_id))) {
    const p = await get<Partner>(PT.partners, { id })
    if (p) people.set(id, p)
  }
  const pdById = new Map(drones.map((d) => [d.id, d]))
  const cand = (p: Partner): Candidate => ({
    id: p.id,
    full_name: p.full_name,
    phone: p.phone,
    state: p.state,
    city: p.city,
    same_state: p.state === booking.state,
    unavailable: (p.unavailable_dates ?? []).includes(booking.event_date),
    busy: busyIds.has(p.id),
  })
  const sortCand = (a: Candidate, b: Candidate) =>
    Number(b.same_state) - Number(a.same_state) ||
    Number(a.unavailable || a.busy) - Number(b.unavailable || b.busy) ||
    a.full_name.localeCompare(b.full_name)

  return {
    assignments: assignments.map((a) => {
      const p = people.get(a.partner_id)
      const pd = a.partner_drone_id ? pdById.get(a.partner_drone_id) : null
      return {
        ...a,
        partner_name: p?.full_name ?? "Removed",
        partner_phone: p?.phone ?? "",
        partner_email: p?.email ?? "",
        drone_label: pd ? droneLabel(pd, names) : null,
        paid: payouts.filter((x) => x.assignment_id === a.id).reduce((s, x) => s + x.amount, 0),
      }
    }),
    owners: partners
      .filter((p) => p.kind === "owner")
      .map((p) => ({
        ...cand(p),
        drones: drones
          .filter((d) => d.partner_id === p.id)
          .map((d) => ({ id: d.id, label: droneLabel(d, names), matches: d.drone_slug === booking.drone_slug, available: d.available })),
      }))
      .filter((c) => c.drones.length)
      .sort(
        (a, b) =>
          Number(b.drones.some((d) => d.matches && d.available)) - Number(a.drones.some((d) => d.matches && d.available)) ||
          sortCand(a, b),
      ),
    flyers: partners
      .filter((p) => p.kind === "flyer")
      .map((p) => ({ ...cand(p), can_fly_booked_drone: Boolean(booking.drone_slug && p.drones_can_fly.includes(booking.drone_slug)) }))
      .sort(sortCand),
    editors: partners
      .filter((p) => p.kind === "editor")
      // Editors work after the shoot, so the event day does not block them
      .map((p) => ({ ...cand(p), unavailable: false, busy: false }))
      .sort(sortCand),
  }
}

// Editing jobs ----------------------------------------------------------------------------------

const OPEN = ["assigned", "accepted"] as const

/**
 * Sends an editing job to every approved editor in the booking's state (or every editor when the state has none).
 * The first to accept gets it; the other offers close. Skips people already offered this booking.
 */
export async function offerEditingJob(bookingId: string, by: string) {
  const booking = await getBookingById(bookingId)
  if (!booking) throw new UserError("Booking not found")
  if (booking.status === "cancelled") throw new UserError("This booking is cancelled")
  const existing = await list<Assignment>(PT.assignments, { eq: { booking_id: bookingId, role: "editor" } })
  if (existing.some((a) => a.status === "accepted" || a.status === "completed")) {
    throw new UserError("An editor has already accepted this job")
  }
  const editors = await list<Partner>(PT.partners, { eq: { kind: "editor", status: "approved" } })
  const local = editors.filter((p) => p.state === booking.state)
  const already = new Set(existing.map((a) => a.partner_id))
  const targets = (local.length ? local : editors).filter((p) => !already.has(p.id))
  if (!targets.length) {
    if (!editors.length) throw new UserError("There are no approved editors yet. Approve one in the Editors tab first.")
    return { offered: 0, emailed: 0, local: local.length > 0 }
  }
  let emailed = 0
  for (const p of targets) {
    await insert<Assignment>(PT.assignments, {
      booking_id: booking.id,
      partner_id: p.id,
      role: "editor",
      partner_drone_id: null,
      status: "assigned",
      fee: null,
      decline_reason: null,
      assigned_by: by,
      responded_at: null,
      completed_at: null,
      reminder_sent_at: null,
    })
    const ok = await sendMail(
      p.email,
      `Editing job near you: ${booking.event_type} in ${booking.city} (${booking.reference})`,
      JobAssignedEmail({ name: p.full_name, role: "editor", job: jobInfo(booking), droneLabel: null, fee: null, siteUrl: site.url, openOffer: targets.length > 1 }),
      "editor-offer",
    )
    if (ok) emailed++
    if (targets.length > 1) await new Promise((r) => setTimeout(r, 300))
  }
  await addNote(booking.id, booking.status, "We are matching you with a video editor")
  return { offered: targets.length, emailed, local: local.length > 0 }
}

/** Called when a booking becomes confirmed or paid: offers the editing job once, if the customer wants an edit. */
export async function autoOfferEditing(booking: Booking) {
  if (!booking.needs_editor || booking.edited_video_url || !["confirmed", "paid"].includes(booking.status)) return
  try {
    const existing = await list<Assignment>(PT.assignments, { eq: { booking_id: booking.id, role: "editor" } })
    if (existing.length) return
    await offerEditingJob(booking.id, "auto")
  } catch (e) {
    // No editors yet, or the partner tables are missing: the team can still send it by hand
    if (!(e instanceof UserError)) console.error("[editing] auto offer failed", e)
  }
}

// Video links -----------------------------------------------------------------------------------

export type VideoKind = "raw" | "edited"

/**
 * Saves the raw footage or edited video link on a booking and tells everyone who needs it.
 * Raw: the customer, the accepted editor and the team. Edited: the customer and the team, and the booking is delivered.
 */
export async function saveVideoLink(bookingId: string, kind: VideoKind, url: string, by: string) {
  const booking = await getBookingById(bookingId)
  if (!booking) throw new UserError("Booking not found")
  if (booking.status === "cancelled") throw new UserError("This booking is cancelled")
  const at = now()
  const res =
    kind === "raw"
      ? await updateBooking(bookingId, { raw_video_url: url, raw_video_at: at, raw_video_by: by })
      : await updateBooking(
          bookingId,
          { edited_video_url: url, edited_video_at: at, edited_video_by: by, status: "completed" },
          "Your edited video is ready",
        )
  if (!res) throw new UserError("Booking not found")
  const b = res.booking
  if (kind === "raw") await addNote(b.id, b.status, "Raw footage uploaded. Open the link on your booking page")

  const editorJobs = await list<Assignment>(PT.assignments, { eq: { booking_id: b.id, role: "editor" }, in: { status: ["accepted", "completed"] } })
  if (kind === "edited") {
    // The editor's job is done once the video is in
    for (const a of editorJobs.filter((x) => x.status === "accepted")) {
      await update(PT.assignments, { id: a.id }, { status: "completed", completed_at: at })
    }
    const open = await list<Assignment>(PT.assignments, { eq: { booking_id: b.id, role: "editor", status: "assigned" } })
    for (const a of open) await update(PT.assignments, { id: a.id }, { status: "cancelled" })
  }

  const team = await teamRecipients()
  await Promise.all([
    sendMail(
      b.email,
      kind === "raw" ? `Your raw footage is ready (${b.reference})` : `Your edited video is ready (${b.reference})`,
      kind === "raw" ? RawFootageCustomerEmail({ booking: b, siteUrl: site.url }) : EditedVideoCustomerEmail({ booking: b, siteUrl: site.url }),
      kind === "raw" ? "video-raw" : "video-edited",
    ),
    ...team.map((to) =>
      sendMail(
        to,
        `${kind === "raw" ? "Raw footage" : "Edited video"} added: ${b.reference}`,
        VideoTeamEmail({ booking: b, kind, by, siteUrl: site.url }),
        "video-team",
      ),
    ),
  ])
  if (kind === "raw") {
    for (const a of editorJobs.filter((x) => x.status === "accepted")) {
      const p = await get<Partner>(PT.partners, { id: a.partner_id })
      if (p) await sendMail(p.email, `Raw footage ready to edit (${b.reference})`, RawFootageEditorEmail({ name: p.full_name, booking: b, siteUrl: site.url }), "video-editor")
    }
  }
  return b
}

/** A Flyer or owner on the shoot shares the raw footage; the accepted editor shares the edit. */
export async function partnerVideoLink(s: PartnerSession, assignmentId: string, kind: VideoKind, url: string) {
  const a = await get<Assignment>(PT.assignments, { id: assignmentId })
  if (!a) throw new UserError("Job not found")
  const p = activePartner(s, a.partner_id)
  if (!["accepted", "completed"].includes(a.status)) throw new UserError("Accept the job first")
  if (kind === "raw" && a.role === "editor") throw new UserError("The shoot crew uploads the raw footage")
  if (kind === "edited" && a.role !== "editor") throw new UserError("Only the editor on this job can send the edited video")
  return saveVideoLink(a.booking_id, kind, url, `${p.full_name} (${KIND_LABEL[a.role]})`)
}

export async function assignPartner(
  input: { booking_id: string; partner_id: string; role: PartnerKind; partner_drone_id?: string | null; fee?: number | null },
  by: string,
) {
  const booking = await getBookingById(input.booking_id)
  if (!booking) throw new UserError("Booking not found")
  if (booking.status === "cancelled") throw new UserError("This booking is cancelled")
  const p = await mustGetPartner(input.partner_id)
  if (p.status !== "approved") throw new UserError("Only approved people can be assigned")
  if (p.kind !== input.role) throw new UserError(`${p.full_name} is not ${KIND_PHRASE[input.role]}`)
  if (input.role === "editor") {
    const taken = await list<Assignment>(PT.assignments, { eq: { booking_id: booking.id, role: "editor" }, in: { status: ["accepted", "completed"] } })
    if (taken.length) throw new UserError("An editor has already accepted this job. Withdraw them first.")
  }
  let droneLabelText: string | null = null
  if (input.role === "owner") {
    const d = input.partner_drone_id ? await get<PartnerDrone>(PT.partnerDrones, { id: input.partner_drone_id }) : null
    if (!d || d.partner_id !== p.id || d.review_status !== "approved") throw new UserError("Choose one of this owner's approved drones")
    droneLabelText = droneLabel(d, await droneNames())
  }
  const open = await list<Assignment>(PT.assignments, {
    eq: { booking_id: booking.id, role: input.role },
    in: { status: [...OPEN] },
  })
  if (open.some((a) => a.partner_id === p.id)) throw new UserError(`${p.full_name} is already on this job`)
  const a = await insert<Assignment>(PT.assignments, {
    booking_id: booking.id,
    partner_id: p.id,
    role: input.role,
    partner_drone_id: input.role === "owner" ? input.partner_drone_id : null,
    status: "assigned",
    fee: input.fee ?? null,
    decline_reason: null,
    assigned_by: by,
    responded_at: null,
    completed_at: null,
    reminder_sent_at: null,
  })
  await addNote(booking.id, booking.status, `${KIND_LABEL[input.role]} assigned: ${p.full_name}`)
  const emailed = await sendMail(
    p.email,
    `New job: ${booking.event_type} on ${booking.event_date} (${booking.reference})`,
    JobAssignedEmail({ name: p.full_name, role: input.role, job: jobInfo(booking), droneLabel: droneLabelText, fee: a.fee, siteUrl: site.url }),
    "job-assigned",
  )
  return { assignment: a, emailed }
}

export async function cancelAssignment(id: string) {
  const a = await get<Assignment>(PT.assignments, { id })
  if (!a) throw new UserError("Job not found")
  if (!["assigned", "accepted"].includes(a.status)) throw new UserError("Only open jobs can be withdrawn")
  await update(PT.assignments, { id }, { status: "cancelled" })
  const [p, b] = await Promise.all([get<Partner>(PT.partners, { id: a.partner_id }), getBookingById(a.booking_id)])
  // Withdrawing the editor who accepted frees the job for someone else
  if (a.role === "editor" && a.status === "accepted" && b && p && b.editor_name === p.full_name) {
    await updateBooking(b.id, { editor_name: null })
  }
  if (p && b) {
    await sendMail(
      p.email,
      `Job withdrawn: ${b.reference}`,
      PartnerMessageEmail({
        name: p.full_name,
        subject: "A job was withdrawn",
        message: `We no longer need you for the ${b.event_type.toLowerCase()} on ${b.event_date} (${b.reference}). Thank you, and we hope to work with you again soon.`,
        siteUrl: site.url,
      }),
      "job-cancelled",
    )
  }
}

export interface PayoutInput {
  amount: number
  paid_on: string
  reference: string
  note?: string | null
}

export async function recordPayout(partnerId: string, assignmentId: string | null, pay: PayoutInput, by: string) {
  const p = await mustGetPartner(partnerId)
  let booking: Booking | null = null
  if (assignmentId) {
    const a = await get<Assignment>(PT.assignments, { id: assignmentId })
    if (!a || a.partner_id !== partnerId) throw new UserError("That job does not belong to this person")
    booking = await getBookingById(a.booking_id)
  }
  const payout = await insert<Payout>(PT.payouts, {
    partner_id: partnerId,
    assignment_id: assignmentId,
    amount: pay.amount,
    paid_on: pay.paid_on,
    reference: pay.reference,
    note: pay.note || null,
    created_by: by,
  })
  const emailed = await sendMail(
    p.email,
    `${booking ? "Job completed and payout sent" : "Payout sent"}: NGN ${pay.amount.toLocaleString("en-NG")}`,
    PayoutEmail({
      name: p.full_name,
      amount: pay.amount,
      paidOn: pay.paid_on,
      reference: pay.reference,
      bank: `${p.bank_name}, ${maskAccount(p.account_number)}`,
      job: booking ? jobInfo(booking) : null,
      siteUrl: site.url,
    }),
    "payout",
  )
  return { payout, emailed }
}

/** Marks the job completed and, when given, records the payout (one email covers both). */
export async function completeAssignment(id: string, pay: PayoutInput | null, by: string) {
  const a = await get<Assignment>(PT.assignments, { id })
  if (!a) throw new UserError("Job not found")
  if (!["assigned", "accepted", "completed"].includes(a.status)) throw new UserError("This job was declined or withdrawn")
  if (a.status !== "completed") await update(PT.assignments, { id }, { status: "completed", completed_at: now() })
  if (!pay) return { emailed: false }
  return recordPayout(a.partner_id, id, pay, by)
}

export async function listAllPayouts() {
  const [payouts, partners, assignments, bookings] = await Promise.all([
    list<Payout>(PT.payouts, { order: { column: "paid_on", ascending: false } }),
    list<Partner>(PT.partners),
    list<Assignment>(PT.assignments),
    listBookings(),
  ])
  const pById = new Map(partners.map((p) => [p.id, p]))
  const aById = new Map(assignments.map((a) => [a.id, a]))
  const bById = new Map(bookings.map((b) => [b.id, b]))
  // Completed jobs with nothing paid yet
  const paidJobs = new Set(payouts.map((p) => p.assignment_id))
  const unpaid = assignments
    .filter((a) => a.status === "completed" && !paidJobs.has(a.id))
    .map((a) => ({
      assignment_id: a.id,
      partner_id: a.partner_id,
      partner_name: pById.get(a.partner_id)?.full_name ?? "",
      role: a.role,
      fee: a.fee,
      booking_reference: bById.get(a.booking_id)?.reference ?? "",
      event_date: bById.get(a.booking_id)?.event_date ?? "",
    }))
  return {
    payouts: payouts.map((x) => {
      const p = pById.get(x.partner_id)
      const a = x.assignment_id ? aById.get(x.assignment_id) : null
      return {
        ...x,
        partner_name: p?.full_name ?? "",
        partner_kind: p?.kind ?? "owner",
        partner_state: p?.state ?? "",
        account_masked: p ? `${p.bank_name}, ${maskAccount(p.account_number)}` : "",
        booking_reference: a ? bById.get(a.booking_id)?.reference ?? "" : "",
      }
    }),
    unpaid,
    partners: partners.filter((p) => p.status === "approved").map((p) => ({ id: p.id, full_name: p.full_name, kind: p.kind })),
  }
}

// Messages --------------------------------------------------------------------------------------

export async function sendPartnerMessage(
  input: { audience: MessageAudience; target?: string | null; subject: string; body: string },
  by: string,
) {
  let people: Partner[]
  if (input.audience === "one") {
    const p = input.target ? await get<Partner>(PT.partners, { id: input.target }) : null
    if (!p) throw new UserError("Choose who to write to")
    people = [p]
  } else {
    const approved = await list<Partner>(PT.partners, { eq: { status: "approved" } })
    people =
      input.audience === "owners"
        ? approved.filter((p) => p.kind === "owner")
        : input.audience === "flyers"
          ? approved.filter((p) => p.kind === "flyer")
          : input.audience === "editors"
          ? approved.filter((p) => p.kind === "editor")
          : input.audience === "state"
            ? approved.filter((p) => p.state === input.target)
            : approved
  }
  // Someone who is more than one kind (owner and Flyer, say) gets one email
  const byEmail = new Map(people.map((p) => [p.email, p]))
  if (!byEmail.size) throw new UserError("Nobody matches that choice yet")
  let ok = 0
  let failed = 0
  for (const p of byEmail.values()) {
    const sent = await sendMail(
      p.email,
      input.subject,
      PartnerMessageEmail({ name: p.full_name, subject: input.subject, message: input.body, siteUrl: site.url }),
      "partner-message",
    )
    if (sent) ok++
    else failed++
    // Stay under the email provider's rate limit
    if (byEmail.size > 1) await new Promise((r) => setTimeout(r, 350))
  }
  const target =
    input.audience === "one" ? `${people[0].full_name} <${people[0].email}>` : input.audience === "state" ? input.target ?? null : null
  const log = await insert<MessageLog>(PT.messages, {
    audience: input.audience,
    target,
    subject: input.subject,
    body: input.body,
    recipients: ok,
    failed,
    sent_by: by,
  })
  return log
}

export function listMessages() {
  return list<MessageLog>(PT.messages, { order: { column: "created_at", ascending: false }, limit: 200 })
}

// Reminders -------------------------------------------------------------------------------------

/** Emails everyone with a job tomorrow (Lagos time). Safe to run more than once a day. */
export async function sendDayBeforeReminders() {
  const tomorrow = lagosDate(1)
  const bookings = (await listBookings()).filter((b) => b.event_date === tomorrow && b.status !== "cancelled")
  if (!bookings.length) return { sent: 0 }
  const byId = new Map(bookings.map((b) => [b.id, b]))
  const jobs = await list<Assignment>(PT.assignments, {
    in: { booking_id: bookings.map((b) => b.id), status: ["assigned", "accepted"] },
  })
  const names = await droneNames()
  let sent = 0
  // Editors work after the shoot, so they get no day before reminder
  for (const a of jobs.filter((j) => !j.reminder_sent_at && j.role !== "editor")) {
    const p = await get<Partner>(PT.partners, { id: a.partner_id })
    const b = byId.get(a.booking_id)
    if (!p || !b || p.status !== "approved") continue
    const pd = a.partner_drone_id ? await get<PartnerDrone>(PT.partnerDrones, { id: a.partner_drone_id }) : null
    const ok = await sendMail(
      p.email,
      `Reminder: your shoot is tomorrow (${b.reference})`,
      JobReminderEmail({ name: p.full_name, role: a.role, job: jobInfo(b), droneLabel: pd ? droneLabel(pd, names) : null, siteUrl: site.url }),
      "job-reminder",
    )
    if (ok) {
      await update(PT.assignments, { id: a.id }, { reminder_sent_at: now() })
      sent++
    }
  }
  return { sent }
}

// Partner dashboard ----------------------------------------------------------------------------

function forPartner(p: Partner) {
  const rest: Partial<Partner> = { ...p }
  delete rest.account_number
  delete rest.admin_note
  return { ...(rest as Omit<Partner, "account_number" | "admin_note">), account_masked: maskAccount(p.account_number) }
}
export type PartnerView = ReturnType<typeof forPartner>

export async function partnerDashboard(s: PartnerSession) {
  const ids = s.partners.map((p) => p.id)
  const [drones, assignments, payouts, bankRequests, names] = await Promise.all([
    list<PartnerDrone>(PT.partnerDrones, { in: { partner_id: ids }, order: { column: "created_at" } }),
    list<Assignment>(PT.assignments, { in: { partner_id: ids }, order: { column: "created_at", ascending: false } }),
    list<Payout>(PT.payouts, { in: { partner_id: ids }, order: { column: "paid_on", ascending: false } }),
    list<BankRequest>(PT.bankRequests, { in: { partner_id: ids }, order: { column: "created_at", ascending: false } }),
    droneNames(),
  ])
  const pdById = new Map(drones.map((d) => [d.id, d]))
  const jobs: PartnerJob[] = []
  for (const a of assignments.filter((x) => x.status !== "cancelled")) {
    const b = await getBookingById(a.booking_id)
    if (!b) continue
    const pd = a.partner_drone_id ? pdById.get(a.partner_drone_id) : null
    jobs.push({
      assignment: a,
      booking: {
        reference: b.reference,
        event_type: b.event_type,
        event_date: b.event_date,
        start_time: b.start_time,
        duration: b.duration,
        venue_name: b.venue_name,
        address: b.address,
        city: b.city,
        state: b.state,
        setting: b.setting,
        drone_name: b.drone_name,
        customer_first_name: b.full_name.split(" ")[0],
        // The customer's number is shared once the job is accepted
        customer_phone: a.status === "accepted" ? b.phone : null,
        needs_editor: b.needs_editor,
        editor_name: b.editor_name,
        // Footage links only for people actually on the job
        raw_video_url: ["accepted", "completed"].includes(a.status) ? b.raw_video_url : null,
        edited_video_url: ["accepted", "completed"].includes(a.status) ? b.edited_video_url : null,
      },
      drone_label: pd ? droneLabel(pd, names) : null,
    })
  }
  const files = await signedViewUrls([
    ...drones.flatMap((d) => d.photos),
    ...(s.partners.map((p) => p.passport_path).filter(Boolean) as string[]),
  ])
  return {
    email: s.email,
    partners: s.partners.map(forPartner),
    drones: drones.map((d) => ({ ...d, label: droneLabel(d, names), photo_urls: d.photos.map((p) => files[p]).filter(Boolean) })),
    jobs,
    payouts: payouts.map((x) => ({
      ...x,
      booking_reference: (() => {
        const a = assignments.find((y) => y.id === x.assignment_id)
        return a ? jobs.find((j) => j.assignment.id === a.id)?.booking.reference ?? "" : ""
      })(),
    })),
    bankRequests: bankRequests.map((r) => ({ ...r, account_number: maskAccount(r.account_number) })),
    passport: Object.fromEntries(s.partners.map((p) => [p.id, p.passport_path ? files[p.passport_path] ?? null : null])),
    ratings: await (async () => {
      const all = await partnerRatings()
      return Object.fromEntries(s.partners.map((p) => [p.id, all.get(p.id) ?? null]))
    })(),
  }
}

function activePartner(s: PartnerSession, partnerId: string, kind?: PartnerKind) {
  const p = ownsPartner(s, partnerId)
  if (!p) throw new UserError("Not your account")
  if (p.status !== "approved") throw new UserError("Your account is on hold. Contact us to make changes.")
  if (kind && p.kind !== kind) throw new UserError(`Only ${kind === "owner" ? "drone owners" : kind === "flyer" ? "Flyers" : "editors"} can do this`)
  return p
}

export async function updateMyProfile(s: PartnerSession, partnerId: string, patch: z.output<typeof profileEditSchema>) {
  const p = activePartner(s, partnerId)
  const row: Partial<Partner> = {
    phone: patch.phone,
    whatsapp: patch.whatsapp,
    state: patch.state,
    city: patch.city,
    address: patch.address,
    note: patch.note || null,
  }
  if (p.kind === "flyer") {
    if (patch.years_experience !== undefined) row.years_experience = patch.years_experience
    if (patch.drones_can_fly) row.drones_can_fly = patch.drones_can_fly
    row.other_drones = patch.drones_can_fly?.includes(OTHER) ? patch.other_drones || null : null
    row.portfolio_url = patch.portfolio_url || null
  }
  if (p.kind === "editor") {
    if (patch.years_experience !== undefined) row.years_experience = patch.years_experience
    if (patch.editing_tools?.length) row.editing_tools = patch.editing_tools
    if (patch.portfolio_url) row.portfolio_url = patch.portfolio_url
  }
  await update(PT.partners, { id: p.id }, row)
}

export async function requestBankChange(
  s: PartnerSession,
  partnerId: string,
  bank: { bank_name: string; account_number: string; account_name: string },
) {
  const p = activePartner(s, partnerId)
  // A newer request replaces one still waiting
  await update(PT.bankRequests, { partner_id: p.id, status: "pending" }, { status: "rejected", decided_by: "replaced", decided_at: now() })
  await insert(PT.bankRequests, { partner_id: p.id, ...bank, status: "pending", decided_by: null, decided_at: null })
  await alertTeam(
    `Bank details change request: ${p.full_name}`,
    "Bank details change request",
    [`${p.full_name} (${KIND_LABEL[p.kind]}) asked to change where we pay them. Approve or reject it in Pending Approvals.`],
    [
      ["New bank", bank.bank_name],
      ["New account", maskAccount(bank.account_number)],
      ["Account name", bank.account_name],
    ],
  )
}

export async function setUnavailableDates(s: PartnerSession, partnerId: string, dates: string[]) {
  const p = activePartner(s, partnerId)
  const today = lagosDate(0)
  const clean = [...new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today))].sort().slice(0, 366)
  await update(PT.partners, { id: p.id }, { unavailable_dates: clean })
  refreshCatalogue()
  return clean
}

export async function addMyDrone(s: PartnerSession, partnerId: string, entry: z.output<typeof droneEntrySchema>) {
  const p = activePartner(s, partnerId, "owner")
  await assertCatalogueSlug(entry.drone_slug)
  await assertUploaded(p.id, entry.photos)
  const d = await insert<PartnerDrone>(PT.partnerDrones, droneRow(p.id, entry, "pending"))
  const label = entry.drone_slug === OTHER ? `${entry.other_model} (Others)` : (await droneNames()).get(entry.drone_slug)!
  await alertTeam(
    `New drone to review: ${label} from ${p.full_name}`,
    "New drone to review",
    [`${p.full_name} added a drone. Check the photos and approve it in Pending Approvals.`],
    [
      ["Drone", label],
      ["Condition", entry.condition],
      ["Batteries", String(entry.batteries)],
    ],
  )
  return d
}

export async function setMyDroneAvailable(s: PartnerSession, droneId: string, available: boolean) {
  const d = await get<PartnerDrone>(PT.partnerDrones, { id: droneId })
  if (!d) throw new UserError("Drone not found")
  activePartner(s, d.partner_id, "owner")
  await update(PT.partnerDrones, { id: droneId }, { available })
  refreshCatalogue()
}

export async function respondToJob(s: PartnerSession, assignmentId: string, accept: boolean, reason?: string) {
  const a = await get<Assignment>(PT.assignments, { id: assignmentId })
  if (!a) throw new UserError("Job not found")
  const p = activePartner(s, a.partner_id)
  if (a.status === "cancelled" && a.role === "editor") throw new UserError("Another editor took this job first. We will send you the next one.")
  if (a.status !== "assigned") throw new UserError("You already answered this job")
  if (accept && a.role === "editor") {
    const taken = await list<Assignment>(PT.assignments, { eq: { booking_id: a.booking_id, role: "editor" }, in: { status: ["accepted", "completed"] } })
    if (taken.length) {
      await update(PT.assignments, { id: a.id }, { status: "cancelled" })
      throw new UserError("Another editor took this job first. We will send you the next one.")
    }
  }
  await update(PT.assignments, { id: a.id }, {
    status: accept ? "accepted" : "declined",
    decline_reason: accept ? null : reason || null,
    responded_at: now(),
  })
  const b = await getBookingById(a.booking_id)
  if (!b) return
  await addNote(b.id, b.status, `${KIND_LABEL[a.role]} ${p.full_name} ${accept ? "accepted" : "declined"} the job${!accept && reason ? `: ${reason}` : ""}`)
  if (accept && a.role === "editor") {
    // First to accept wins: close the other offers quietly
    const others = await list<Assignment>(PT.assignments, { eq: { booking_id: b.id, role: "editor", status: "assigned" } })
    for (const o of others) await update(PT.assignments, { id: o.id }, { status: "cancelled" })
    const res = await updateBooking(b.id, { editor_name: p.full_name })
    if (res?.booking.raw_video_url) {
      await sendMail(p.email, `Raw footage ready to edit (${b.reference})`, RawFootageEditorEmail({ name: p.full_name, booking: res.booking, siteUrl: site.url }), "video-editor")
    }
  }
  // A Flyer who accepts becomes the customer's pilot when we are providing one
  if (accept && a.role === "flyer" && b.needs_pilot) {
    const before = { name: b.pilot_name, phone: b.pilot_phone }
    const phone = displayPhone(p.phone)
    if (before.name !== p.full_name || before.phone !== phone) {
      const res = await updateBooking(b.id, { pilot_name: p.full_name, pilot_phone: phone })
      if (res) await sendPilotEmail(res.booking)
    }
  }
  await alertTeam(
    `${p.full_name} ${accept ? "accepted" : "declined"} ${b.reference}`,
    accept ? "Job accepted" : "Job declined, please reassign",
    [
      `${p.full_name} (${KIND_LABEL[a.role]}) ${accept ? "accepted" : "declined"} the job for ${b.reference}, ${b.event_type} on ${b.event_date}.`,
      ...(!accept ? [reason ? `Reason: ${reason}` : "No reason given.", "Open the booking to assign someone else."] : []),
    ],
    undefined,
    "bookings",
  )
}
