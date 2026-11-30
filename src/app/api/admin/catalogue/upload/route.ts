import { NextResponse } from "next/server"
import { z } from "zod"
import { IMAGE_TYPES, MAX_UPLOAD_BYTES } from "@/lib/partners"
import { requireAdmin } from "@/lib/server/admin-auth"
import { createUpload, newFileName, PUBLIC_BUCKET, publicUrl } from "@/lib/server/files"
import { handle, parseBody, unauthorised } from "@/lib/server/route"

const schema = z.object({ contentType: z.string().max(100), size: z.number().int() })

/** A new photo for a catalogue drone, uploaded by the team to the public bucket. */
export async function POST(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  if (!["image/jpeg", "image/png", "image/webp"].includes(data.contentType) || !(IMAGE_TYPES as readonly string[]).includes(data.contentType)) {
    return NextResponse.json({ error: "Use a JPG, PNG or WEBP photo" }, { status: 422 })
  }
  if (data.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "Photos must be 5 MB or smaller" }, { status: 422 })
  return handle(async () => {
    const target = await createUpload(PUBLIC_BUCKET, newFileName("catalogue", data.contentType), data.contentType)
    return { ...target, publicUrl: publicUrl(target.path) }
  })
}
