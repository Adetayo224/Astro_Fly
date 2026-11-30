import { z } from "zod"
import { requireAdmin } from "@/lib/server/admin-auth"
import { cancelAssignment, completeAssignment } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const payoutSchema = z.object({
  amount: z.number().int().min(1, "Enter the amount paid").max(100_000_000),
  paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the date paid"),
  reference: z.string().trim().min(3, "Enter the transfer reference").max(120),
  note: z.string().trim().max(500).nullable().optional(),
})

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("complete"), payout: payoutSchema.nullable() }),
])

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/jobs/[id]">) {
  const me = await requireAdmin(req)
  if (!me) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { id } = await ctx.params
  return handle(() => (data.action === "cancel" ? cancelAssignment(id) : completeAssignment(id, data.payout, me.email)))
}
