import { z } from "zod"
import { requireAdmin } from "@/lib/server/admin-auth"
import { assignPartner, bookingJobs } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

export async function GET(req: Request, ctx: RouteContext<"/api/admin/bookings/[id]/jobs">) {
  if (!(await requireAdmin(req))) return unauthorised()
  const { id } = await ctx.params
  return handle(() => bookingJobs(id))
}

const schema = z.object({
  partner_id: z.string().uuid(),
  role: z.enum(["owner", "flyer", "editor"]),
  partner_drone_id: z.string().uuid().nullable().optional(),
  fee: z.number().int().min(0).max(100_000_000).nullable().optional(),
})

export async function POST(req: Request, ctx: RouteContext<"/api/admin/bookings/[id]/jobs">) {
  const me = await requireAdmin(req)
  if (!me) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { id } = await ctx.params
  return handle(async () => {
    const res = await assignPartner({ booking_id: id, ...data }, me.email)
    return { emailed: res.emailed, ...(await bookingJobs(id)) }
  })
}
