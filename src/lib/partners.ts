import { z } from "zod"
import { NIGERIAN_STATES } from "./booking-schema"

/** Drone owners, Flyers (people who fly drones) and video editors who work with Astro_Fly. Shared by forms and server. */

export const PARTNER_KINDS = ["owner", "flyer", "editor"] as const
export type PartnerKind = (typeof PARTNER_KINDS)[number]
export const PARTNER_STATUSES = ["pending", "approved", "rejected", "suspended", "removed"] as const
export type PartnerStatus = (typeof PARTNER_STATUSES)[number]

export const KIND_LABEL: Record<PartnerKind, string> = { owner: "Drone owner", flyer: "Flyer", editor: "Editor" }
/** "a drone owner", "a Flyer", "an editor" in running text */
export const KIND_PHRASE: Record<PartnerKind, string> = { owner: "a drone owner", flyer: "a Flyer", editor: "an editor" }
export const KIND_PLURAL: Record<PartnerKind, string> = { owner: "Drone owners", flyer: "Flyers", editor: "Editors" }

/** Software editors can pick from when they enrol */
export const EDITING_TOOLS = [
  "Adobe Premiere Pro",
  "Final Cut Pro",
  "DaVinci Resolve",
  "Adobe After Effects",
  "CapCut",
  "VN Editor",
] as const
export const PARTNER_STATUS_LABEL: Record<PartnerStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
  removed: "Removed",
}

export const NIGERIAN_BANKS = [
  "Access Bank",
  "Citibank Nigeria",
  "Ecobank Nigeria",
  "Fidelity Bank",
  "First Bank of Nigeria",
  "First City Monument Bank (FCMB)",
  "Globus Bank",
  "Guaranty Trust Bank (GTBank)",
  "Jaiz Bank",
  "Keystone Bank",
  "Kuda Microfinance Bank",
  "Lotus Bank",
  "Moniepoint Microfinance Bank",
  "Opay",
  "Optimus Bank",
  "PalmPay",
  "Parallex Bank",
  "Polaris Bank",
  "Premium Trust Bank",
  "Providus Bank",
  "Signature Bank",
  "Stanbic IBTC Bank",
  "Standard Chartered Bank",
  "Sterling Bank",
  "SunTrust Bank",
  "TAJBank",
  "Titan Trust Bank",
  "Union Bank of Nigeria",
  "United Bank for Africa (UBA)",
  "Unity Bank",
  "VFD Microfinance Bank",
  "Wema Bank",
  "Zenith Bank",
  "Other bank",
] as const

export const DRONE_CONDITIONS = ["New", "Like new", "Good", "Fair"] as const

/** Value used in drone pickers for a model that is not in our catalogue yet */
export const OTHER = "other"

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const
export const DOC_TYPES = [...IMAGE_TYPES, "application/pdf"] as const

/** What each upload slot accepts */
export const UPLOAD_SLOTS = {
  drone: { types: IMAGE_TYPES, label: "Drone photo" },
  id_front: { types: DOC_TYPES, label: "ID front" },
  id_back: { types: DOC_TYPES, label: "ID back" },
  licence: { types: DOC_TYPES, label: "Licence" },
  passport: { types: IMAGE_TYPES, label: "Passport photo" },
} as const
export type UploadSlot = keyof typeof UPLOAD_SLOTS

export function checkFile(slot: UploadSlot, type: string, size: number): string | null {
  if (!(UPLOAD_SLOTS[slot].types as readonly string[]).includes(type)) {
    return slot === "drone" || slot === "passport" ? "Use a photo (JPG, PNG, WEBP or HEIC)" : "Use a photo or a PDF"
  }
  if (size > MAX_UPLOAD_BYTES) return "Each file must be 5 MB or smaller"
  if (size <= 0) return "That file is empty"
  return null
}

/** Nigerian mobile numbers: 0803 123 4567, 803 123 4567, +234 803 123 4567. Stored as +2348031234567. */
export function normalizeNigerianPhone(v: string): string | null {
  const s = v.replace(/[\s().-]/g, "")
  const m = /^(?:\+?234|0)?([789][01]\d{8})$/.exec(s)
  return m ? `+234${m[1]}` : null
}

const ngPhone = (msg: string) =>
  z
    .string()
    .trim()
    .refine((v) => normalizeNigerianPhone(v) !== null, msg)
    .transform((v) => normalizeNigerianPhone(v)!)

export const accountNumber = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s/g, ""))
  .refine((v) => /^\d{10}$/.test(v), "Account numbers have 10 digits")

const bankName = z.string().refine((v) => (NIGERIAN_BANKS as readonly string[]).includes(v), "Choose your bank")

export const bankSchema = z.object({
  bank_name: bankName,
  account_number: accountNumber,
  account_name: z.string().trim().min(3, "Enter the name on the account").max(120),
})

/** Storage paths are always "<partner id>/<file name>" */
const filePath = z.string().regex(/^[0-9a-f-]{36}\/[\w.-]{1,120}$/, "Upload the file again")

const contactSchema = z.object({
  enrollment_id: z.string().uuid(),
  full_name: z.string().trim().min(3, "Enter your full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: ngPhone("Enter a Nigerian phone number, like 0803 123 4567"),
  whatsapp: ngPhone("Enter a Nigerian WhatsApp number, like 0803 123 4567"),
  state: z.string().refine((v) => (NIGERIAN_STATES as readonly string[]).includes(v), "Choose your state"),
  city: z.string().trim().min(2, "Enter your city or area").max(80),
  address: z.string().trim().min(6, "Enter your full address").max(300),
  terms: z.literal(true, { message: "Please accept the terms to continue" }),
})

export const droneEntrySchema = z
  .object({
    drone_slug: z.string().min(1, "Choose your drone model"),
    other_model: z.string().trim().max(120).optional(),
    photos: z.array(filePath).min(2, "Add at least 2 photos of the drone").max(8, "Add up to 8 photos"),
    serial_number: z.string().trim().min(4, "Enter the serial number").max(60),
    batteries: z.coerce.number().int("Whole number").min(1, "At least 1 battery").max(50, "That is a lot of batteries"),
    condition: z.enum(DRONE_CONDITIONS, { message: "Choose the condition" }),
    ncaa_number: z.string().trim().max(60).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.drone_slug === OTHER && (v.other_model ?? "").length < 3) {
      ctx.addIssue({ code: "custom", path: ["other_model"], message: "Enter the drone brand and model" })
    }
  })

export const ownerEnrollSchema = contactSchema.extend(bankSchema.shape).extend({
  drone: droneEntrySchema,
  note: z.string().trim().max(1000).optional(),
})

export const flyerEnrollSchema = contactSchema
  .extend(bankSchema.shape)
  .extend({
    years_experience: z.coerce.number().int("Whole years").min(0, "Cannot be below zero").max(60, "Check the number of years"),
    drones_can_fly: z.array(z.string()).min(1, "Pick at least one drone you can fly"),
    other_drones: z.string().trim().max(200).optional(),
    id_front_path: filePath,
    id_back_path: filePath,
    licence_path: filePath.optional(),
    passport_path: filePath,
    portfolio_url: z
      .string()
      .trim()
      .max(300)
      .optional()
      .refine((v) => !v || /^https?:\/\/\S+\.\S+/.test(v), "Paste a full link that starts with https://"),
  })
  .superRefine((v, ctx) => {
    if (v.drones_can_fly.includes(OTHER) && (v.other_drones ?? "").length < 3) {
      ctx.addIssue({ code: "custom", path: ["other_drones"], message: "Tell us which other drones you can fly" })
    }
  })

export const editorEnrollSchema = contactSchema
  .extend(bankSchema.shape)
  .extend({
    years_experience: z.coerce.number().int("Whole years").min(0, "Cannot be below zero").max(60, "Check the number of years"),
    editing_tools: z.array(z.string().max(60)).min(1, "Pick the software you edit with").max(12),
    other_tools: z.string().trim().max(200).optional(),
    id_front_path: filePath,
    id_back_path: filePath,
    passport_path: filePath,
    portfolio_url: z
      .string()
      .trim()
      .max(300)
      .refine((v) => /^https?:\/\/\S+\.\S+/.test(v), "Paste a link to videos you have edited, starting with https://"),
  })
  .superRefine((v, ctx) => {
    if (v.editing_tools.includes(OTHER) && (v.other_tools ?? "").length < 2) {
      ctx.addIssue({ code: "custom", path: ["other_tools"], message: "Tell us which other software you use" })
    }
  })

export type OwnerEnrollInput = z.input<typeof ownerEnrollSchema>
export type FlyerEnrollInput = z.input<typeof flyerEnrollSchema>

/** Fields a partner can change themselves. Bank details go through bankSchema and admin approval. */
export const profileEditSchema = z.object({
  phone: ngPhone("Enter a Nigerian phone number"),
  whatsapp: ngPhone("Enter a Nigerian WhatsApp number"),
  state: z.string().refine((v) => (NIGERIAN_STATES as readonly string[]).includes(v), "Choose your state"),
  city: z.string().trim().min(2, "Enter your city or area").max(80),
  address: z.string().trim().min(6, "Enter your full address").max(300),
  years_experience: z.coerce.number().int().min(0).max(60).optional(),
  drones_can_fly: z.array(z.string()).optional(),
  other_drones: z.string().trim().max(200).optional(),
  editing_tools: z.array(z.string().max(60)).max(12).optional(),
  portfolio_url: z
    .string()
    .trim()
    .max(300)
    .optional()
    .refine((v) => !v || /^https?:\/\/\S+\.\S+/.test(v), "Paste a full link that starts with https://"),
  note: z.string().trim().max(1000).optional(),
})

/** Turns zod issues into { field: message }, keeping the first message per field. Nested paths join with dots. */
export function issuesToErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {}
  for (const i of issues) {
    const k = i.path.map(String).join(".")
    if (!out[k]) out[k] = i.message
  }
  return out
}

/** "0123456789" to "•••• 6789" */
export function maskAccount(n: string) {
  return `•••• ${n.slice(-4)}`
}

/** "+2348031234567" to "0803 123 4567" */
export function displayPhone(p: string) {
  const m = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(p)
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : p
}

export interface Partner {
  id: string
  kind: PartnerKind
  status: PartnerStatus
  user_id: string | null
  full_name: string
  email: string
  phone: string
  whatsapp: string
  state: string
  city: string
  address: string
  bank_name: string
  account_number: string
  account_name: string
  years_experience: number | null
  drones_can_fly: string[]
  other_drones: string | null
  /** Editors: software they edit with */
  editing_tools: string[]
  id_front_path: string | null
  id_back_path: string | null
  licence_path: string | null
  passport_path: string | null
  portfolio_url: string | null
  note: string | null
  unavailable_dates: string[]
  rejection_reason: string | null
  admin_note: string | null
  terms_accepted_at: string
  approved_at: string | null
  created_at: string
  updated_at: string
}

export type ReviewStatus = "pending" | "approved" | "rejected"

export interface PartnerDrone {
  id: string
  partner_id: string
  drone_slug: string | null
  other_model: string | null
  photos: string[]
  serial_number: string
  batteries: number
  condition: string
  ncaa_number: string | null
  review_status: ReviewStatus
  available: boolean
  created_at: string
  updated_at: string
}

export interface BankRequest {
  id: string
  partner_id: string
  bank_name: string
  account_number: string
  account_name: string
  status: ReviewStatus
  decided_by: string | null
  decided_at: string | null
  created_at: string
}

export const ASSIGNMENT_STATUSES = ["assigned", "accepted", "declined", "completed", "cancelled"] as const
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number]
export const ASSIGNMENT_LABEL: Record<AssignmentStatus, string> = {
  assigned: "Waiting for reply",
  accepted: "Accepted",
  declined: "Declined",
  completed: "Completed",
  cancelled: "Cancelled",
}

export interface Assignment {
  id: string
  booking_id: string
  partner_id: string
  role: PartnerKind
  partner_drone_id: string | null
  status: AssignmentStatus
  fee: number | null
  decline_reason: string | null
  assigned_by: string | null
  responded_at: string | null
  completed_at: string | null
  reminder_sent_at: string | null
  created_at: string
  updated_at: string
}

export interface Payout {
  id: string
  partner_id: string
  assignment_id: string | null
  amount: number
  paid_on: string
  reference: string
  note: string | null
  created_by: string | null
  created_at: string
}

export type MessageAudience = "one" | "owners" | "flyers" | "editors" | "state" | "everyone"
export interface MessageLog {
  id: string
  audience: MessageAudience
  target: string | null
  subject: string
  body: string
  recipients: number
  failed: number
  sent_by: string | null
  created_at: string
}

/** A job as a partner sees it: only what they need for the shoot, no customer payment details. */
export interface PartnerJob {
  assignment: Assignment
  booking: {
    reference: string
    event_type: string
    event_date: string
    start_time: string
    duration: string
    venue_name: string
    address: string
    city: string
    state: string
    setting: string
    drone_name: string
    customer_first_name: string
    customer_phone: string | null
    needs_editor: boolean
    editor_name: string | null
    /** Shown to the shoot crew, and to the editor once they accept */
    raw_video_url: string | null
    edited_video_url: string | null
  }
  drone_label: string | null
}

/** Partner as sent to the browser in admin lists: bank account masked */
export type PartnerListItem = Omit<Partner, "account_number"> & {
  account_masked: string
  drones_count: number
  jobs_count: number
  /** Average customer stars for Flyers and editors */
  rating_avg?: number
  rating_count?: number
}
