import "server-only"
import { createHmac, randomBytes, randomUUID } from "node:crypto"
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { supabaseAdmin } from "./supabase"

/**
 * Files for the partner network.
 * PRIVATE bucket "astrofly-partners": IDs, licences, passport photos, drone photos. Folder = partner id.
 * PUBLIC bucket "astrofly-catalogue": photos of drones the team adds to the catalogue.
 * The browser uploads straight to storage with a one time signed link, so big files never pass through
 * our server. Viewing private files needs a short lived signed link that only the server hands out.
 * Without Supabase keys (local demo) files are kept in .mock_uploads.
 */
export const PRIVATE_BUCKET = "astrofly-partners"
export const PUBLIC_BUCKET = "astrofly-catalogue"
type Bucket = typeof PRIVATE_BUCKET | typeof PUBLIC_BUCKET

const MOCK_DIR = path.join(process.cwd(), ".mock_uploads")
const g = globalThis as unknown as { __astroFileKey?: Buffer }
const key = () => (g.__astroFileKey ??= randomBytes(32))

export function mockSign(bucket: string, p: string, exp: number, action: "get" | "put") {
  return createHmac("sha256", key()).update(`${action}:${bucket}:${p}:${exp}`).digest("hex").slice(0, 40)
}
export function mockFilePath(bucket: string, p: string) {
  const full = path.join(MOCK_DIR, bucket, p)
  if (!full.startsWith(path.join(MOCK_DIR, bucket) + path.sep)) throw new Error("Bad path")
  return full
}
function mockUrl(bucket: Bucket, p: string, action: "get" | "put", seconds = 600) {
  const exp = Math.floor(Date.now() / 1000) + seconds
  const q = new URLSearchParams({ bucket, path: p, exp: String(exp), sig: mockSign(bucket, p, exp, action) })
  return `/api/files/mock?${q}`
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
}

export function newFileName(slot: string, contentType: string) {
  return `${slot}-${randomUUID().slice(0, 8)}.${EXT[contentType] ?? "bin"}`
}

/** A one time link the browser can PUT the file to. */
export async function createUpload(bucket: Bucket, filePath: string, contentType: string) {
  const sb = supabaseAdmin()
  if (!sb) return { url: mockUrl(bucket, filePath, "put"), path: filePath, contentType }
  const { data, error } = await sb.storage.from(bucket).createSignedUploadUrl(filePath)
  if (error || !data) throw new Error(error?.message || "Could not prepare the upload")
  return { url: data.signedUrl, path: filePath, contentType }
}

/** Short lived links to view private files. Returns { path: url }. */
export async function signedViewUrls(paths: string[], seconds = 600): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))]
  if (!unique.length) return {}
  const sb = supabaseAdmin()
  if (!sb) return Object.fromEntries(unique.map((p) => [p, mockUrl(PRIVATE_BUCKET, p, "get", seconds)]))
  const { data, error } = await sb.storage.from(PRIVATE_BUCKET).createSignedUrls(unique, seconds)
  if (error) throw new Error(error.message)
  const out: Record<string, string> = {}
  data?.forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl
  })
  return out
}

/** Names of the files already uploaded to a folder of the private bucket. */
export async function listFolder(folder: string): Promise<string[]> {
  const sb = supabaseAdmin()
  if (!sb) {
    const names = await readdir(mockFilePath(PRIVATE_BUCKET, folder)).catch(() => [] as string[])
    return names.map((n) => `${folder}/${n}`)
  }
  const { data, error } = await sb.storage.from(PRIVATE_BUCKET).list(folder, { limit: 200 })
  if (error) throw new Error(error.message)
  return (data ?? []).map((f) => `${folder}/${f.name}`)
}

export async function removeFolder(folder: string) {
  const sb = supabaseAdmin()
  if (!sb) {
    await rm(mockFilePath(PRIVATE_BUCKET, folder), { recursive: true, force: true })
    return
  }
  const files = await listFolder(folder)
  if (files.length) await sb.storage.from(PRIVATE_BUCKET).remove(files)
}

export async function removeFiles(paths: string[]) {
  if (!paths.length) return
  const sb = supabaseAdmin()
  if (!sb) {
    await Promise.all(paths.map((p) => rm(mockFilePath(PRIVATE_BUCKET, p), { force: true })))
    return
  }
  await sb.storage.from(PRIVATE_BUCKET).remove(paths)
}

/** Copies a private drone photo into the public catalogue bucket and returns its public URL. */
export async function publishToCatalogue(privatePath: string, slug: string): Promise<string> {
  const ext = privatePath.split(".").pop() || "jpg"
  const dest = `${slug}-${randomUUID().slice(0, 6)}.${ext}`
  const sb = supabaseAdmin()
  if (!sb) {
    const bytes = await readFile(mockFilePath(PRIVATE_BUCKET, privatePath))
    const out = mockFilePath(PUBLIC_BUCKET, dest)
    await mkdir(path.dirname(out), { recursive: true })
    await writeFile(out, bytes)
    return publicUrl(dest)
  }
  const { data: blob, error } = await sb.storage.from(PRIVATE_BUCKET).download(privatePath)
  if (error || !blob) throw new Error(error?.message || "Could not read the photo")
  const type = blob.type || (ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg")
  const up = await sb.storage.from(PUBLIC_BUCKET).upload(dest, blob, { contentType: type, upsert: false })
  if (up.error) throw new Error(up.error.message)
  return publicUrl(dest)
}

export function publicUrl(p: string) {
  const sb = supabaseAdmin()
  if (!sb) {
    const q = new URLSearchParams({ bucket: PUBLIC_BUCKET, path: p })
    return `/api/files/mock?${q}`
  }
  return sb.storage.from(PUBLIC_BUCKET).getPublicUrl(p).data.publicUrl
}
