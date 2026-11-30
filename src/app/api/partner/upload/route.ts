import { NextResponse } from "next/server"
import { z } from "zod"
import { checkFile } from "@/lib/partners"
import { createUpload, newFileName, PRIVATE_BUCKET } from "@/lib/server/files"
import { ownsPartner, requirePartner } from "@/lib/server/partner-auth"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = z.object({ partner_id: z.string().uuid(), contentType: z.string().max(100), size: z.number().int() })

/** Drone photos added from the owner dashboard. */
export async function POST(req: Request) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  const p = ownsPartner(s, data.partner_id)
  if (!p || p.status !== "approved" || p.kind !== "owner") return NextResponse.json({ error: "Not allowed" }, { status: 403 })
  const problem = checkFile("drone", data.contentType, data.size)
  if (problem) return NextResponse.json({ error: problem }, { status: 422 })
  return handle(() => createUpload(PRIVATE_BUCKET, `${p.id}/${newFileName("drone", data.contentType)}`, data.contentType))
}
