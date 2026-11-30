import { z } from "zod"
import { droneEntrySchema } from "@/lib/partners"
import { requirePartner } from "@/lib/server/partner-auth"
import { addMyDrone } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = z.object({ partner_id: z.string().uuid(), drone: droneEntrySchema })

export async function POST(req: Request) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  return handle(async () => ({ drone: await addMyDrone(s, data.partner_id, data.drone) }))
}
