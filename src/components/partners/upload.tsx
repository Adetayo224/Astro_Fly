"use client"
import { AnimatePresence, motion } from "framer-motion"
import { Camera, FileText, Loader2, Plus, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { checkFile, UPLOAD_SLOTS, type UploadSlot } from "@/lib/partners"
import { cn } from "@/lib/utils"

export interface Uploaded {
  path: string
  name: string
  preview: string | null
  pdf: boolean
}
export interface UploadTarget {
  url: string
  path: string
}

/** Random id that also works on plain http (phones on the same Wi Fi), where crypto.randomUUID is missing. */
export function uuid() {
  if (typeof crypto.randomUUID === "function" && window.isSecureContext) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Some phones leave the type empty for HEIC photos. */
export function fileType(f: File) {
  if (f.type) return f.type
  if (/\.hei[cf]$/i.test(f.name)) return "image/heic"
  if (/\.pdf$/i.test(f.name)) return "application/pdf"
  return ""
}

/** PUTs the file straight to storage using the one time link, reporting progress. */
export function putFile(file: File, target: UploadTarget, onProgress: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", target.url)
    xhr.setRequestHeader("Content-Type", fileType(file))
    xhr.setRequestHeader("x-upsert", "false")
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed. Please try again.")))
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."))
    xhr.send(file)
  })
}

/** Asks one of our API routes for an upload link. Throws the route's own message on failure. */
export async function requestTarget(url: string, body: object, token?: string): Promise<UploadTarget & Record<string, unknown>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || "Could not start the upload")
  return json
}

export function FileDrop({
  slot,
  value,
  onChange,
  getTarget,
  max = 1,
  invalid,
  label,
}: {
  slot: UploadSlot
  value: Uploaded[]
  onChange: (v: Uploaded[]) => void
  getTarget: (file: File) => Promise<UploadTarget>
  max?: number
  invalid?: boolean
  label: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<{ name: string; pct: number }[]>([])
  const [error, setError] = useState<string>()
  // Several files can finish one after another; build on the newest list, not the one from the last render
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])
  const images = slot === "drone" || slot === "passport"
  const accept = UPLOAD_SLOTS[slot].types.join(",") + (images ? ",.heic,.heif" : ",.heic,.heif,.pdf")

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setError(undefined)
    const room = max - latest.current.length
    const chosen = [...files].slice(0, room)
    if (files.length > room) setError(`You can add up to ${max} files here`)
    for (const file of chosen) {
      const type = fileType(file)
      const problem = checkFile(slot, type, file.size)
      if (problem) {
        setError(`${file.name}: ${problem}`)
        continue
      }
      setBusy((b) => [...b, { name: file.name, pct: 0 }])
      try {
        const target = await getTarget(file)
        await putFile(file, target, (pct) => setBusy((b) => b.map((x) => (x.name === file.name ? { ...x, pct } : x))))
        const pdf = type === "application/pdf"
        const item: Uploaded = {
          path: target.path,
          name: file.name,
          pdf,
          preview: pdf || type.includes("hei") ? null : URL.createObjectURL(file),
        }
        latest.current = [...latest.current, item]
        onChange(latest.current)
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed")
      } finally {
        setBusy((b) => b.filter((x) => x.name !== file.name))
      }
    }
    if (input.current) input.current.value = ""
  }

  const canAdd = value.length + busy.length < max

  return (
    <div className="flex flex-col gap-2">
      <div className={cn("grid gap-2.5", max > 1 ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3")}>
        <AnimatePresence initial={false}>
          {value.map((f) => (
            <motion.div
              key={f.path}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative aspect-square overflow-hidden rounded-2xl border border-signal/40 bg-surface"
            >
              {f.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.preview} alt={f.name} className="size-full object-cover" />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-1.5 p-2 text-center">
                  <FileText className="size-6 text-signal-ink" />
                  <span className="line-clamp-2 text-[11px] break-all text-subtle">{f.name}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.path !== f.path))}
                aria-label={`Remove ${f.name}`}
                className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-bg/80 text-fg backdrop-blur transition active:scale-90"
              >
                <X className="size-3.5" />
              </button>
            </motion.div>
          ))}
          {busy.map((b) => (
            <motion.div
              key={`busy-${b.name}`}
              layout
              className="relative grid aspect-square place-items-center rounded-2xl border border-line bg-surface"
            >
              <div className="flex flex-col items-center gap-1.5">
                <Loader2 className="size-5 animate-spin text-signal-ink" />
                <span className="font-mono text-[11px] text-subtle">{b.pct}%</span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {canAdd && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            data-invalid={invalid || undefined}
            className={cn(
              "flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed p-2 text-center transition active:scale-[0.97]",
              invalid ? "border-destructive/70" : "border-fg/20 hover:border-signal/60",
            )}
          >
            <span className="grid size-9 place-items-center rounded-full bg-signal/12 text-signal-ink">
              {value.length ? <Plus className="size-4" /> : <Camera className="size-4" />}
            </span>
            <span className="text-[11.5px] leading-tight font-medium text-fg/80">{value.length ? "Add another" : label}</span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={max > 1}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => pick(e.target.files)}
      />
      {error && <p className="text-[12.5px] text-destructive">{error}</p>}
    </div>
  )
}
