import { createClient } from "@supabase/supabase-js";
import { adminAllowlist, setAdmin } from "@/lib/session";
import { isSupabase } from "@/lib/store";
import { rateLimit, safeEqual, sameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  if (!(await sameOrigin())) return Response.json({ error: "origin" }, { status: 403 });
  if (!(await rateLimit("admin-login", 8, 15 * 60_000))) return Response.json({ error: "rate" }, { status: 429 });
  const { email: e, password } = await req.json().catch(() => ({}));
  const email = String(e ?? "").trim().toLowerCase(), pw = String(password ?? "");
  let ok = false;
  if (adminAllowlist().includes(email) && pw) {
    if (isSupabase()) {
      const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await sb.auth.signInWithPassword({ email, password: pw });
      ok = !error && data.user?.email?.toLowerCase() === email;
      if (ok) await sb.auth.signOut();
    } else if (process.env.ADMIN_PASSWORD && !process.env.VERCEL) {
      ok = safeEqual(pw, process.env.ADMIN_PASSWORD);
    }
  }
  if (!ok) return Response.json({ error: "invalid" }, { status: 401 });
  await setAdmin(email);
  return Response.json({ ok: true });
}
