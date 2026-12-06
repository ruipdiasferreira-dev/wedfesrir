import { ensureGuest, getAdmin } from "@/lib/session";

export async function GET() {
  const g = await ensureGuest();
  return Response.json({ id: g.gid, admin: !!(await getAdmin()) });
}
