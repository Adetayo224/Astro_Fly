import { PARTNER_KINDS, type PartnerKind } from "@/lib/partners"
import { requireAdmin } from "@/lib/server/admin-auth"
import { listPartnersForAdmin } from "@/lib/server/partners"
import { handle, unauthorised } from "@/lib/server/route"

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  const kind = new URL(req.url).searchParams.get("kind") as PartnerKind | null
  return handle(async () => ({
    partners: await listPartnersForAdmin(kind && PARTNER_KINDS.includes(kind) ? kind : undefined),
  }))
}
