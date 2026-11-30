import { requireAdmin } from "@/lib/server/admin-auth"
import { listPartnersForAdmin } from "@/lib/server/partners"
import { handle, unauthorised } from "@/lib/server/route"

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return unauthorised()
  const kind = new URL(req.url).searchParams.get("kind")
  return handle(async () => ({
    partners: await listPartnersForAdmin(kind === "owner" || kind === "flyer" ? kind : undefined),
  }))
}
