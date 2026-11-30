import "server-only"
import type { Partner } from "@/lib/partners"
import { site } from "@/lib/site"
import { hasSupabase } from "./env"
import { list, PT, update } from "./store"
import { supabaseAdmin } from "./supabase"

export const MOCK_PARTNER_PREFIX = "mock-partner:"
const demoAllowed = () => process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_ADMIN === "true"

export interface PartnerSession {
  email: string
  userId: string | null
  /** Approved or suspended owner and Flyer records for this login (one person can be both) */
  partners: Partner[]
}

/**
 * Checks the bearer token on partner API calls. The login must belong to an approved (or suspended)
 * owner or Flyer. Records are matched by the linked user id, or by email the first time.
 */
export async function requirePartner(req: Request): Promise<PartnerSession | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return null
  if (!hasSupabase) {
    if (!demoAllowed() || !token.startsWith(MOCK_PARTNER_PREFIX)) return null
    const email = token.slice(MOCK_PARTNER_PREFIX.length).toLowerCase()
    const partners = await list<Partner>(PT.partners, { eq: { email }, in: { status: ["approved", "suspended"] } })
    return partners.length ? { email, userId: null, partners } : null
  }
  const sb = supabaseAdmin()!
  const { data, error } = await sb.auth.getUser(token)
  if (error || !data.user?.email) return null
  const email = data.user.email.toLowerCase()
  const userId = data.user.id
  const rows = await list<Partner>(PT.partners, { eq: { email }, in: { status: ["approved", "suspended"] } })
  const partners = rows.filter((p) => !p.user_id || p.user_id === userId)
  // Link the login to the record the first time they sign in
  for (const p of partners.filter((p) => !p.user_id)) {
    await update(PT.partners, { id: p.id }, { user_id: userId })
    p.user_id = userId
  }
  return partners.length ? { email, userId, partners } : null
}

export function ownsPartner(s: PartnerSession, partnerId: string) {
  return s.partners.find((p) => p.id === partnerId) ?? null
}

/**
 * A one time link that lets the person set their password, sent in our own branded email.
 * New people get an invite link; people who already have a Samfred login get a reset link.
 */
export async function createPasswordLink(email: string, origin = site.url) {
  const redirectTo = `${origin}/partner/accept`
  const sb = supabaseAdmin()
  if (!sb) return { link: `${origin}/partner?demo=${encodeURIComponent(email)}`, userId: null, existingAccount: false }
  const invite = await sb.auth.admin.generateLink({
    type: "invite",
    email,
    options: { redirectTo, data: { astrofly_partner: true } },
  })
  if (!invite.error && invite.data.properties?.action_link) {
    return { link: invite.data.properties.action_link, userId: invite.data.user?.id ?? null, existingAccount: false }
  }
  const reset = await sb.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo } })
  if (reset.error || !reset.data.properties?.action_link) {
    throw new Error(reset.error?.message || invite.error?.message || "Could not create the sign in link")
  }
  return { link: reset.data.properties.action_link, userId: reset.data.user?.id ?? null, existingAccount: true }
}
