export type DroneStatus = "available" | "coming_soon"

export type DroneCategory = "compact" | "pro" | "cinema" | "fpv" | "selfie"

export interface Drone {
  id: string
  slug: string
  name: string
  tagline: string
  description: string
  status: DroneStatus
  category: DroneCategory
  image: string
  weight: string
  flight_time: string
  camera: string
  video: string
  range: string
  sensing: string
  best_for: string[]
  sort_order: number
  /** Drones Astro_Fly owns itself */
  fleet_count?: number
  /** Fleet plus approved owner drones marked available today. Undefined when the partner tables are not set up. */
  available_count?: number
}

export const BOOKING_STATUSES = ["pending", "confirmed", "paid", "completed", "cancelled"] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]

export interface Booking {
  id: string
  reference: string
  status: BookingStatus
  full_name: string
  email: string
  phone: string
  whatsapp: string
  event_type: string
  event_date: string // yyyy mm dd stored as ISO date
  start_time: string
  duration: string
  custom_duration: string | null
  venue_name: string
  address: string
  city: string
  state: string
  setting: "indoor" | "outdoor" | "both"
  guests: string // empty on new bookings
  /** Null on custom bookings agreed in person without a catalogue drone */
  drone_slug: string | null
  drone_name: string
  deliverables: string[]
  /** True when we match them with an Astro_Fly pilot */
  needs_pilot: boolean
  pilot_fee: number
  /** Filled in by the team once a pilot is matched */
  pilot_name: string | null
  pilot_phone: string | null
  /** True when they want an edited video or reel, so an editor is matched */
  needs_editor: boolean
  /** Filled in when an editor accepts the job */
  editor_name: string | null
  /** Google Drive (or similar) link to the raw footage, pasted by the Flyer, owner or team */
  raw_video_url: string | null
  raw_video_at: string | null
  raw_video_by: string | null
  /** Link to the finished video, pasted by the editor or team */
  edited_video_url: string | null
  edited_video_at: string | null
  edited_video_by: string | null
  /** Booked through the custom form after agreeing the job with us in person */
  is_custom: boolean
  /** What a custom customer says they were told to pay */
  custom_amount: number | null
  notes: string | null
  pay_option: "deposit" | "later"
  price: number | null
  amount_paid: number
  payment_reference: string | null
  admin_note: string | null
  created_at: string
  updated_at: string
}

export interface BookingEvent {
  id: string
  booking_id: string
  status: BookingStatus
  note: string | null
  created_at: string
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Pending review",
  confirmed: "Confirmed",
  paid: "Paid",
  completed: "Completed",
  cancelled: "Cancelled",
}
