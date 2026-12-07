import { requireAdmin } from "@/lib/server/admin-auth"
import { bookingJobs, offerEditingJob } from "@/lib/server/partners"
import { handle, unauthorised } from "@/lib/server/route"

export const maxDuration = 120

/** Emails the editing job to every approved editor near the booking. The first to accept gets it. */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/bookings/[id]/editors">) {
  const me = await requireAdmin(req)
  if (!me) return unauthorised()
  const { id } = await ctx.params
  return handle(async () => {
    const res = await offerEditingJob(id, me.email)
    return { ...res, ...(await bookingJobs(id)) }
  })
}
