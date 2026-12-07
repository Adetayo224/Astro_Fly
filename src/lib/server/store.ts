import "server-only"
import { randomUUID } from "node:crypto"
import { supabaseAdmin } from "./supabase"

/**
 * Tiny table helper for the partner network. With Supabase keys it runs real queries (service role,
 * so callers check access first). Without keys it keeps rows in memory, so the whole flow can be
 * tried locally. Only the filters the app needs are supported: equality and "in".
 */

export const PT = {
  partners: "astrofly_partners",
  partnerDrones: "astrofly_partner_drones",
  bankRequests: "astrofly_bank_requests",
  assignments: "astrofly_assignments",
  payouts: "astrofly_payouts",
  messages: "astrofly_messages",
  reviews: "astrofly_reviews",
  ratings: "astrofly_booking_ratings",
} as const
type Table = (typeof PT)[keyof typeof PT]

type Row = Record<string, unknown>
export interface Query {
  eq?: Record<string, unknown>
  in?: Record<string, readonly unknown[]>
  order?: { column: string; ascending?: boolean }
  limit?: number
}

const g = globalThis as unknown as { __astroPartnerMock?: Record<string, Row[]> }
function mem(table: Table): Row[] {
  g.__astroPartnerMock ??= {}
  g.__astroPartnerMock[table] ??= []
  return g.__astroPartnerMock[table]
}

function matches(row: Row, q: Query) {
  for (const [k, v] of Object.entries(q.eq ?? {})) if (row[k] !== v) return false
  for (const [k, vs] of Object.entries(q.in ?? {})) if (!vs.includes(row[k])) return false
  return true
}

export async function list<T>(table: Table, q: Query = {}): Promise<T[]> {
  const sb = supabaseAdmin()
  if (!sb) {
    let rows = mem(table).filter((r) => matches(r, q))
    if (q.order) {
      const { column, ascending = true } = q.order
      rows = [...rows].sort((a, b) => String(a[column] ?? "").localeCompare(String(b[column] ?? "")) * (ascending ? 1 : -1))
    }
    if (q.limit) rows = rows.slice(0, q.limit)
    return structuredClone(rows) as T[]
  }
  let query = sb.from(table).select("*")
  for (const [k, v] of Object.entries(q.eq ?? {})) query = query.eq(k, v as never)
  for (const [k, vs] of Object.entries(q.in ?? {})) {
    if (!vs.length) return []
    query = query.in(k, vs as never[])
  }
  if (q.order) query = query.order(q.order.column, { ascending: q.order.ascending ?? true })
  query = query.limit(q.limit ?? 2000)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as T[]
}

export async function get<T>(table: Table, eq: Record<string, unknown>): Promise<T | null> {
  const rows = await list<T>(table, { eq, limit: 1 })
  return rows[0] ?? null
}

export async function insert<T>(table: Table, row: Row): Promise<T> {
  const sb = supabaseAdmin()
  if (!sb) {
    const now = new Date().toISOString()
    const full = { id: randomUUID(), created_at: now, updated_at: now, ...row }
    mem(table).unshift(full)
    return structuredClone(full) as T
  }
  const { data, error } = await sb.from(table).insert(row).select().single()
  if (error) throw new Error(error.code === "23505" ? "duplicate" : error.message)
  return data as T
}

export async function update<T>(table: Table, eq: Record<string, unknown>, patch: Row): Promise<T[]> {
  const sb = supabaseAdmin()
  if (!sb) {
    const now = new Date().toISOString()
    const rows = mem(table).filter((r) => matches(r, { eq }))
    rows.forEach((r) => Object.assign(r, patch, "updated_at" in r ? { updated_at: now } : {}))
    return structuredClone(rows) as T[]
  }
  let query = sb.from(table).update(patch)
  for (const [k, v] of Object.entries(eq)) query = query.eq(k, v as never)
  const { data, error } = await query.select()
  if (error) throw new Error(error.message)
  return (data ?? []) as T[]
}

export async function remove(table: Table, eq: Record<string, unknown>) {
  const sb = supabaseAdmin()
  if (!sb) {
    const rows = mem(table)
    for (let i = rows.length - 1; i >= 0; i--) if (matches(rows[i], { eq })) rows.splice(i, 1)
    return
  }
  let query = sb.from(table).delete()
  for (const [k, v] of Object.entries(eq)) query = query.eq(k, v as never)
  const { error } = await query
  if (error) throw new Error(error.message)
}
