import { z } from "zod"
import { requireAdmin } from "@/lib/server/admin-auth"
import { deleteReview, listReviews, setReviewStatus } from "@/lib/server/reviews"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  return handle(async () => ({ reviews: await listReviews() }))
}

const schema = z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]) })

export async function PATCH(req: Request) {
  const me = await requireAdmin(req)
  if (!me) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  return handle(async () => {
    await setReviewStatus(data.id, data.status, me.email)
    return { reviews: await listReviews() }
  })
}

export async function DELETE(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  const id = new URL(req.url).searchParams.get("id") || ""
  if (!z.string().uuid().safeParse(id).success) return Response.json({ error: "Unknown review" }, { status: 400 })
  return handle(async () => {
    await deleteReview(id)
    return { reviews: await listReviews() }
  })
}
