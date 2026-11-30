import { z } from "zod"
import { requireAdmin } from "@/lib/server/admin-auth"
import { listAllPayouts, recordPayout } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  return handle(listAllPayouts)
}

const schema = z.object({
  partner_id: z.string().uuid("Choose who you paid"),
  assignment_id: z.string().uuid().nullable().optional(),
  amount: z.number().int().min(1, "Enter the amount paid").max(100_000_000),
  paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the date paid"),
  reference: z.string().trim().min(3, "Enter the transfer reference").max(120),
  note: z.string().trim().max(500).nullable().optional(),
})

export async function POST(req: Request) {
  const me = await requireAdmin(req)
  if (!me) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const { partner_id, assignment_id, ...pay } = data
  return handle(() => recordPayout(partner_id, assignment_id ?? null, pay, me.email))
}
