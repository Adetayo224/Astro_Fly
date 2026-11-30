import "server-only"
import { NextResponse } from "next/server"
import type { z } from "zod"
import { issuesToErrors } from "@/lib/partners"
import { UserError } from "./partners"

/** Runs a route body; problems the person can fix come back as 400 with a readable message. */
export async function handle(fn: () => Promise<unknown>) {
  try {
    const out = await fn()
    return out instanceof Response ? out : NextResponse.json(out ?? { ok: true })
  } catch (e) {
    if (e instanceof UserError) return NextResponse.json({ error: e.message }, { status: 400 })
    console.error("[api]", e)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
}

export async function parseBody<S extends z.ZodType>(req: Request, schema: S) {
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (parsed.success) return { data: parsed.data as z.output<S>, error: null }
  const errors = issuesToErrors(parsed.error.issues)
  return {
    data: null,
    error: NextResponse.json({ error: Object.values(errors)[0] ?? "Check the form", errors }, { status: 422 }),
  }
}

export const unauthorised = () => NextResponse.json({ error: "Please sign in again" }, { status: 401 })
