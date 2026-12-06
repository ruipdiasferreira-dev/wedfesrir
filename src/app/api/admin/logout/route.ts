import { clearAdmin } from "@/lib/session";

export async function GET(req: Request) {
  await clearAdmin();
  return Response.redirect(new URL("/", req.url), 303);
}
