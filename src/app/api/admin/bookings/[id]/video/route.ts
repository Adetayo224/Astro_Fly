import { z } from "zod"
import { videoLinkSchema } from "@/lib/booking-schema"
import { requireAdmin } from "@/lib/server/admin-auth"
import { listEvents } from "@/lib/server/bookings"
import { saveVideoLink } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = z.object({ kind: z.enum(["raw", "edited"]), url: videoLinkSchema })

/** The team pastes the raw footage or edited video link. Everyone involved is emailed. */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/bookings/[id]/video">) {
  const me = await requireAdmin(req)
  if (!me) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { id } = await ctx.params
  return handle(async () => {
    const booking = await saveVideoLink(id, data.kind, data.url, "Astro_Fly team")
    return { booking, events: await listEvents(id) }
  })
}
