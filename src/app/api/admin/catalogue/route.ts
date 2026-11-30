import { z } from "zod"
import { requireAdmin } from "@/lib/server/admin-auth"
import { setFleetCount } from "@/lib/server/drones"
import { addOtherToCatalogue, catalogueOverview, linkDroneToModel } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  return handle(catalogueOverview)
}

const text = (min = 1) => z.string().trim().min(min).max(120)
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_other"),
    drone_id: z.string().uuid(),
    name: text(3),
    tagline: z.string().trim().min(3).max(160),
    category: z.enum(["compact", "pro", "cinema", "fpv", "selfie"]),
    camera: text(),
    video: text(),
    flight_time: text(),
    weight: text(),
    range: text(),
    photo_path: z.string().max(200).optional(),
    image_url: z.string().url().max(500).optional(),
  }),
  z.object({ action: z.literal("link"), drone_id: z.string().uuid(), slug: z.string().min(1).max(80) }),
  z.object({ action: z.literal("fleet"), slug: z.string().min(1).max(80), count: z.number().int().min(0).max(1000) }),
])

export async function POST(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  return handle(async () => {
    if (data.action === "add_other") {
      const { drone_id, ...input } = data
      return { slug: await addOtherToCatalogue(drone_id, input) }
    }
    if (data.action === "link") return linkDroneToModel(data.drone_id, data.slug)
    return setFleetCount(data.slug, data.count)
  })
}
