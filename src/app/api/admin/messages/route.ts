import { z } from "zod"
import { NIGERIAN_STATES } from "@/lib/booking-schema"
import { requireAdmin } from "@/lib/server/admin-auth"
import { listMessages, sendPartnerMessage } from "@/lib/server/partners"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

export const maxDuration = 300

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  return handle(async () => ({ messages: await listMessages() }))
}

const schema = z
  .object({
    audience: z.enum(["one", "owners", "flyers", "editors", "state", "everyone"]),
    target: z.string().max(80).nullable().optional(),
    subject: z.string().trim().min(3, "Add a subject").max(150),
    body: z.string().trim().min(5, "Write your message").max(5000),
  })
  .superRefine((v, ctx) => {
    if (v.audience === "state" && !(NIGERIAN_STATES as readonly string[]).includes(v.target ?? "")) {
      ctx.addIssue({ code: "custom", path: ["target"], message: "Choose a state" })
    }
    if (v.audience === "one" && !v.target) ctx.addIssue({ code: "custom", path: ["target"], message: "Choose who to write to" })
  })

export async function POST(req: Request) {
  const me = await requireAdmin(req)
  if (!me) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  return handle(async () => ({ log: await sendPartnerMessage(data, me.email), messages: await listMessages() }))
}
