import { z } from "zod"
import { profileEditSchema } from "@/lib/partners"
import { requirePartner } from "@/lib/server/partner-auth"
import { updateMyProfile } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = profileEditSchema.extend({ partner_id: z.string().uuid() })

export async function PATCH(req: Request) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { partner_id, ...patch } = data
  return handle(() => updateMyProfile(s, partner_id, patch))
}
