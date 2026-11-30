"use client"
import { useCallback } from "react"

export type AdminApi = <T = Record<string, unknown>>(url: string, method?: string, body?: unknown) => Promise<T>

/** Fetch helper for the dashboard: sends the session token and turns error responses into thrown messages. */
export function useAdminApi(token: string): AdminApi {
  return useCallback(
    async <T,>(url: string, method = "GET", body?: unknown): Promise<T> => {
      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || "Something went wrong")
      return json as T
    },
    [token],
  ) as AdminApi
}
