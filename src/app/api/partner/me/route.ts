import { requirePartner } from "@/lib/server/partner-auth"
import { partnerDashboard } from "@/lib/server/partners"
import { handle, unauthorised } from "@/lib/server/route"

export async function GET(req: Request) {
  const s = await requirePartner(req)
  if (!s) return unauthorised()
  return handle(() => partnerDashboard(s))
}
