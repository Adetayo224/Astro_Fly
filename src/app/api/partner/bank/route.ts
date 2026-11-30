import { z } from "zod"
import { bankSchema } from "@/lib/partners"
import { requirePartner } from "@/lib/server/partner-auth"
import { requestBankChange } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = bankSchema.extend({ partner_id: z.string().uuid() })

/** Bank details only change after the team approves the request. */
export async function POST(req: Request) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { partner_id, ...bank } = data
  return handle(() => requestBankChange(s, partner_id, bank))
}
