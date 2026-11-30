import { z } from "zod"
import { requirePartner } from "@/lib/server/partner-auth"
import { respondToJob } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = z.object({ accept: z.boolean(), reason: z.string().trim().max(500).optional() })

export async function POST(req: Request, ctx: RouteContext<"/api/partner/jobs/[id]">) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { id } = await ctx.params
  return handle(() => respondToJob(s, id, data.accept, data.reason))
}
