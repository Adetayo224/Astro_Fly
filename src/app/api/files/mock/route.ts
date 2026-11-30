import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"
import { DOC_TYPES, MAX_UPLOAD_BYTES } from "@/lib/partners"
import { hasSupabase } from "@/lib/server/env"
import { mockFilePath, mockSign, PRIVATE_BUCKET, PUBLIC_BUCKET } from "@/lib/server/files"

/** Local demo storage, used only when Supabase keys are missing and never in production. */
const enabled = () => !hasSupabase && process.env.NODE_ENV !== "production"

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
}

function verify(url: URL, action: "get" | "put") {
  const bucket = url.searchParams.get("bucket") || ""
  const p = url.searchParams.get("path") || ""
  if (![PRIVATE_BUCKET, PUBLIC_BUCKET].includes(bucket) || !p || p.includes("..")) return null
  if (action === "get" && bucket === PUBLIC_BUCKET) return { bucket, p }
  const exp = Number(url.searchParams.get("exp"))
  if (!exp || exp < Date.now() / 1000) return null
  if (url.searchParams.get("sig") !== mockSign(bucket, p, exp, action)) return null
  return { bucket, p }
}

export async function GET(req: Request) {
  if (!enabled()) return new NextResponse(null, { status: 404 })
  const v = verify(new URL(req.url), "get")
  if (!v) return new NextResponse("Link expired", { status: 403 })
  const bytes = await readFile(mockFilePath(v.bucket, v.p)).catch(() => null)
  if (!bytes) return new NextResponse("Not found", { status: 404 })
  const type = TYPES[path.extname(v.p).slice(1)] ?? "application/octet-stream"
  return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": type, "Cache-Control": "private, max-age=300" } })
}

export async function PUT(req: Request) {
  if (!enabled()) return new NextResponse(null, { status: 404 })
  const v = verify(new URL(req.url), "put")
  if (!v) return NextResponse.json({ error: "Upload link expired" }, { status: 403 })
  const type = req.headers.get("content-type") || ""
  if (!(DOC_TYPES as readonly string[]).includes(type)) return NextResponse.json({ error: "File type not allowed" }, { status: 415 })
  const buf = Buffer.from(await req.arrayBuffer())
  if (buf.length > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "File too large" }, { status: 413 })
  const out = mockFilePath(v.bucket, v.p)
  await mkdir(path.dirname(out), { recursive: true })
  await writeFile(out, buf)
  return NextResponse.json({ ok: true })
}
