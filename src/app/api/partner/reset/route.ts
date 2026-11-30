import { NextResponse } from "next/server"
import { z } from "zod"
import { PartnerMessageEmail } from "@/emails/partner-emails"
import { site } from "@/lib/site"
import type { Partner } from "@/lib/partners"
import { sendMail } from "@/lib/server/email"
import { createPasswordLink } from "@/lib/server/partner-auth"
import { list, PT } from "@/lib/server/store"

const schema = z.object({ email: z.string().trim().toLowerCase().email() })

/**
 * Forgot password for owners and Flyers. Sends a branded email with a one time link.
 * The answer is the same whether or not the email is known, so the form never reveals who is enrolled.
 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email" }, { status: 422 })
  const email = parsed.data.email
  try {
    const rows = await list<Partner>(PT.partners, { eq: { email, status: "approved" } })
    if (rows.length) {
      const { link } = await createPasswordLink(email, new URL(req.url).origin)
      await sendMail(
        email,
        "Set your Astro_Fly password",
        PartnerMessageEmail({
          name: rows[0].full_name,
          subject: "Set your password",
          message:
            "Tap the button below to set a new password for your Astro_Fly dashboard. It works once and expires soon. If you did not ask for this, you can ignore this email.",
          siteUrl: site.url,
          cta: { href: link, label: "Set your password" },
        }),
        "partner-reset",
      )
    }
  } catch (e) {
    console.error("[partner reset]", e)
    const busy = e instanceof Error && /rate|too many|seconds/i.test(e.message)
    if (busy) return NextResponse.json({ error: "Too many requests. Wait a few minutes and try again." }, { status: 429 })
  }
  return NextResponse.json({ ok: true })
}
