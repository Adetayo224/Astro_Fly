import { NextResponse } from "next/server"
import { sendDayBeforeReminders } from "@/lib/server/partners"
import { handle } from "@/lib/server/route"

/**
 * Daily job reminders for owners and Flyers (the day before the shoot).
 * Vercel Cron calls this with "Authorization: Bearer CRON_SECRET" (see vercel.json).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  const auth = req.headers.get("authorization")
  const local = process.env.NODE_ENV !== "production" && !secret
  if (!local && (!secret || auth !== `Bearer ${secret}`)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
  return handle(sendDayBeforeReminders)
}
