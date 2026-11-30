import { z } from "zod"
import { requireAdmin } from "@/lib/server/admin-auth"
import { decideBankRequest, pendingApprovals, reviewPartnerDrone } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  return handle(pendingApprovals)
}

const schema = z.object({ type: z.enum(["drone", "bank"]), id: z.string().uuid(), approve: z.boolean() })

export async function POST(req: Request) {
  const me = await requireAdmin(req)
  if (!me) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  return handle(() => (data.type === "drone" ? reviewPartnerDrone(data.id, data.approve) : decideBankRequest(data.id, data.approve, me.email)))
}
