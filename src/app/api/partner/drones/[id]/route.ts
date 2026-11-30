import { z } from "zod"
import { requirePartner } from "@/lib/server/partner-auth"
import { setMyDroneAvailable } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = z.object({ available: z.boolean() })

export async function PATCH(req: Request, ctx: RouteContext<"/api/partner/drones/[id]">) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { id } = await ctx.params
  return handle(() => setMyDroneAvailable(s, id, data.available))
}
