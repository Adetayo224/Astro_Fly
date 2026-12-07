import { z } from "zod"
import { videoLinkSchema } from "@/lib/booking-schema"
import { requirePartner } from "@/lib/server/partner-auth"
import { partnerVideoLink } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = z.object({ kind: z.enum(["raw", "edited"]), url: videoLinkSchema })

/** The Flyer or owner shares the raw footage link; the editor shares the finished video link. */
export async function POST(req: Request, ctx: RouteContext<"/api/partner/jobs/[id]/video">) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { id } = await ctx.params
  return handle(async () => {
    await partnerVideoLink(s, id, data.kind, data.url)
    return { ok: true }
  })
}
