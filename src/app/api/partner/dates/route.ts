import { z } from "zod"
import { requirePartner } from "@/lib/server/partner-auth"
import { setUnavailableDates } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = z.object({ partner_id: z.string().uuid(), dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(400) })

export async function PUT(req: Request) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  return handle(async () => ({ dates: await setUnavailableDates(s, data.partner_id, data.dates) }))
}
