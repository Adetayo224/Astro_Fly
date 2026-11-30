import "server-only"
import { cacheLife, cacheTag, revalidateTag } from "next/cache"
import { DRONES } from "@/lib/drones"
import type { Partner, PartnerDrone } from "@/lib/partners"
import type { Drone } from "@/lib/types"
import { list, PT } from "./store"
import { supabaseAdmin, T } from "./supabase"

/** Local demo catalogue (no Supabase keys). The team can add drones to it from the dashboard. */
const g = globalThis as unknown as { __astroMockCatalogue?: Drone[] }
function mockCatalogue(): Drone[] {
  g.__astroMockCatalogue ??= DRONES.map((d) => ({ ...d, fleet_count: d.status === "available" ? 1 : 0 }))
  return g.__astroMockCatalogue
}

const lagosToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" })

/** How many approved owner drones of each model are marked available today. */
async function ownerAvailability(): Promise<Map<string, number> | null> {
  try {
    const owners = await list<Partner>(PT.partners, { eq: { kind: "owner", status: "approved" } })
    if (!owners.length) return new Map()
    const today = lagosToday()
    const free = new Set(owners.filter((o) => !(o.unavailable_dates ?? []).includes(today)).map((o) => o.id))
    const drones = await list<PartnerDrone>(PT.partnerDrones, { eq: { review_status: "approved", available: true } })
    const counts = new Map<string, number>()
    for (const d of drones) {
      if (d.drone_slug && free.has(d.partner_id)) counts.set(d.drone_slug, (counts.get(d.drone_slug) ?? 0) + 1)
    }
    return counts
  } catch (e) {
    // Partner tables not set up yet: keep the catalogue as it is
    console.warn("[drones] partner availability skipped:", e instanceof Error ? e.message : e)
    return null
  }
}

/** Each model is available when the fleet or an approved owner has one free; otherwise it shows Coming soon. */
function withAvailability(drones: Drone[], owners: Map<string, number> | null): Drone[] {
  return drones.map((d) => {
    if (owners === null || typeof d.fleet_count !== "number") return d
    const available_count = d.fleet_count + (owners.get(d.slug) ?? 0)
    return { ...d, available_count, status: available_count > 0 ? "available" : "coming_soon" }
  })
}

/** Drone catalogue from Supabase, falling back to the local seed when keys are missing. */
export async function getDrones(): Promise<Drone[]> {
  "use cache"
  cacheLife("minutes")
  cacheTag("drones")
  const sb = supabaseAdmin()
  if (!sb) return withAvailability(mockCatalogue(), await ownerAvailability())
  const { data, error } = await sb.from(T.drones).select("*").order("sort_order", { ascending: true })
  if (error || !data?.length) return DRONES
  return withAvailability(data as Drone[], await ownerAvailability())
}

export async function getDrone(slug: string): Promise<Drone | null> {
  const all = await getDrones()
  return all.find((d) => d.slug === slug) ?? null
}

/** Call after anything that changes what the public catalogue shows. */
export function refreshCatalogue() {
  revalidateTag("drones", { expire: 0 })
}

/** Uncached catalogue for the dashboard. */
export async function getCatalogueFresh(): Promise<Drone[]> {
  const sb = supabaseAdmin()
  const owners = await ownerAvailability()
  if (!sb) return withAvailability(mockCatalogue(), owners)
  const { data, error } = await sb.from(T.drones).select("*").order("sort_order", { ascending: true })
  if (error) throw new Error(error.message)
  return withAvailability((data ?? []) as Drone[], owners)
}

export async function addCatalogueDrone(d: Omit<Drone, "id" | "available_count">): Promise<Drone> {
  const sb = supabaseAdmin()
  const row = { ...d, id: d.slug }
  if (!sb) {
    if (mockCatalogue().some((x) => x.slug === d.slug)) throw new Error("A drone with that name is already in the catalogue")
    mockCatalogue().push(row)
  } else {
    const { error } = await sb.from(T.drones).insert(row)
    if (error) throw new Error(error.code === "23505" ? "A drone with that name is already in the catalogue" : error.message)
  }
  refreshCatalogue()
  return row
}

export async function setFleetCount(slug: string, fleet_count: number) {
  const sb = supabaseAdmin()
  if (!sb) {
    const d = mockCatalogue().find((x) => x.slug === slug)
    if (!d) throw new Error("Drone not found")
    d.fleet_count = fleet_count
  } else {
    const { error } = await sb.from(T.drones).update({ fleet_count }).eq("slug", slug)
    if (error) throw new Error(error.message)
  }
  refreshCatalogue()
}
