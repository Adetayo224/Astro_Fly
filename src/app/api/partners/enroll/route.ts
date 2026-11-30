import { NextResponse } from "next/server"
import { flyerEnrollSchema, issuesToErrors, ownerEnrollSchema } from "@/lib/partners"
import { enrollFlyer, enrollOwner } from "@/lib/server/partners"
import { handle } from "@/lib/server/route"

/** Public enrollment for drone owners and Flyers. Everyone starts as Pending. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { kind?: string } | null
  const schema = body?.kind === "owner" ? ownerEnrollSchema : body?.kind === "flyer" ? flyerEnrollSchema : null
  if (!schema) return NextResponse.json({ error: "Unknown form" }, { status: 400 })
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const errors = issuesToErrors(parsed.error.issues)
    return NextResponse.json({ error: Object.values(errors)[0], errors }, { status: 422 })
  }
  return handle(async () => {
    const p =
      body!.kind === "owner"
        ? await enrollOwner(parsed.data as Parameters<typeof enrollOwner>[0])
        : await enrollFlyer(parsed.data as Parameters<typeof enrollFlyer>[0])
    return { ok: true, id: p.id }
  })
}
