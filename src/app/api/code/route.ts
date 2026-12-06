import { getDoc } from "@/lib/store";
import { ensureGuest, setGuest } from "@/lib/session";
import { normCode, rateLimit, safeEqual, sameOrigin } from "@/lib/security";

/** Comprueba un código de invitación y lo asocia a la cookie del invitado. */
export async function POST(req: Request) {
  if (!(await sameOrigin())) return Response.json({ error: "origin" }, { status: 403 });
  if (!(await rateLimit("code", 20, 10 * 60_000))) return Response.json({ error: "rate" }, { status: 429 });
  const { code: raw } = await req.json().catch(() => ({}));
  const code = normCode(raw);
  const shared = normCode(process.env.RSVP_SHARED_CODE ?? "RIR2027");
  const g = await ensureGuest();
  if (shared && code.length === shared.length && safeEqual(code, shared)) {
    await setGuest({ gid: g.gid, code });
    return Response.json({ exists: true, data: { household: code, max: Math.min(12, Math.max(1, Number(process.env.RSVP_SHARED_MAX) || 6)), shared: true } });
  }
  if (code.length !== 8) return Response.json({ exists: false });
  const inv = await getDoc("invites/" + code);
  if (!inv) return Response.json({ exists: false });
  await setGuest({ gid: g.gid, code });
  const d = inv.data as { household?: string; max?: number };
  return Response.json({ exists: true, data: { household: d.household ?? "", max: d.max ?? 1 } });
}
