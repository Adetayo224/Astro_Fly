import { randomUUID } from "node:crypto"
import { NextResponse } from "next/server"
import { z } from "zod"
import { checkFile, UPLOAD_SLOTS, type UploadSlot } from "@/lib/partners"
import { createUpload, newFileName, PRIVATE_BUCKET } from "@/lib/server/files"
import { handle, parseBody } from "@/lib/server/route"
import { get, PT } from "@/lib/server/store"

const schema = z.object({
  slot: z.enum(Object.keys(UPLOAD_SLOTS) as [UploadSlot, ...UploadSlot[]]),
  contentType: z.string().max(100),
  size: z.number().int(),
  enrollment_id: z.string().uuid().optional(),
})

/**
 * Enrollment uploads (no login). Returns a one time link the browser PUTs the file to.
 * Files go into a folder named after the enrollment id, which becomes the partner id on submit.
 */
export async function POST(req: Request) {
  const { data, error } = await parseBody(req, schema)
  if (error) return error
  return handle(async () => {
    const problem = checkFile(data.slot, data.contentType, data.size)
    if (problem) return NextResponse.json({ error: problem }, { status: 422 })
    const folder = data.enrollment_id ?? randomUUID()
    // Folders of submitted applications are closed to anonymous uploads
    if (data.enrollment_id && (await get(PT.partners, { id: folder }))) {
      return NextResponse.json({ error: "This form was already sent. Refresh the page to start again." }, { status: 409 })
    }
    const target = await createUpload(PRIVATE_BUCKET, `${folder}/${newFileName(data.slot, data.contentType)}`, data.contentType)
    return { enrollment_id: folder, ...target }
  })
}
