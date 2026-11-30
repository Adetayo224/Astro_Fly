import { z } from "zod"
import { NIGERIAN_STATES } from "@/lib/booking-schema"
import { accountNumber, NIGERIAN_BANKS, normalizeNigerianPhone } from "@/lib/partners"
import { requireAdmin } from "@/lib/server/admin-auth"
import {
  adminEditPartner,
  approvePartner,
  deletePartner,
  partnerDetail,
  rejectPartner,
  resendLoginLink,
  setPartnerStatus,
} from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

export async function GET(req: Request, ctx: RouteContext<"/api/admin/partners/[id]">) {
  if (!(await requireAdmin(req))) return unauthorised()
  const { id } = await ctx.params
  return handle(async () => (await partnerDetail(id)) ?? Response.json({ error: "Not found" }, { status: 404 }))
}

const phone = z
  .string()
  .trim()
  .refine((v) => normalizeNigerianPhone(v) !== null, "Enter a Nigerian phone number")
  .transform((v) => normalizeNigerianPhone(v)!)

const editSchema = z.object({
  full_name: z.string().trim().min(3).max(120),
  phone,
  whatsapp: phone,
  state: z.enum(NIGERIAN_STATES),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(6).max(300),
  bank_name: z.enum(NIGERIAN_BANKS),
  account_number: accountNumber,
  account_name: z.string().trim().min(3).max(120),
  years_experience: z.number().int().min(0).max(60).nullable().optional(),
  admin_note: z.string().trim().max(2000).nullable().optional(),
})

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("reject"), reason: z.string().trim().min(5, "Tell them why, in a sentence or two").max(1500) }),
  z.object({ action: z.enum(["suspend", "reactivate", "remove", "resend"]) }),
  z.object({ action: z.literal("edit"), patch: editSchema }),
])

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/partners/[id]">) {
  if (!(await requireAdmin(req))) return unauthorised()
  const { id } = await ctx.params
  const { data, error } = await parseBody(req, actionSchema)
  if (error) return error
  const origin = req.headers.get("origin") || undefined
  return handle(async () => {
    switch (data.action) {
      case "approve":
        return approvePartner(id, origin)
      case "reject":
        return rejectPartner(id, data.reason)
      case "resend":
        return resendLoginLink(id, origin)
      case "suspend":
        return setPartnerStatus(id, "suspended")
      case "reactivate":
        return setPartnerStatus(id, "approved")
      case "remove":
        return setPartnerStatus(id, "removed")
      case "edit":
        return { partner: await adminEditPartner(id, data.patch) }
    }
  })
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/admin/partners/[id]">) {
  if (!(await requireAdmin(req))) return unauthorised()
  const { id } = await ctx.params
  return handle(() => deletePartner(id))
}
