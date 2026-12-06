import { deleteDoc, getDoc, listDocs, setDoc } from "@/lib/store";
import { getAdmin, getGuest } from "@/lib/session";
import { normCode, sameOrigin } from "@/lib/security";
import { syncSheet } from "@/lib/sheets";

/**
 * API de documentos que usa la página (public/shim.js).
 * Reglas:
 *  - site/*        lectura pública · escritura admin
 *  - invites/*     sólo admin (los invitados validan su código en /api/code)
 *  - rsvps/{yo}    el invitado lee/escribe SÓLO su respuesta, tras validar un código
 *  - rsvps (lista) sólo admin
 */
const PATH = /^(site|invites|rsvps)\/[A-Za-z0-9_-]{1,64}$/;
const COLS = new Set(["site", "invites", "rsvps"]);
const bad = (status = 400, error = "bad_request") => Response.json({ error }, { status });

export async function GET(req: Request) {
  const u = new URL(req.url);
  const col = u.searchParams.get("col"), p = u.searchParams.get("path");
  const admin = await getAdmin();
  if (col) {
    if (!COLS.has(col)) return bad();
    if (!admin && col !== "site") return bad(403, "forbidden");
    return Response.json({ docs: (await listDocs(col)).map(d => ({ id: d.path.split("/")[1], data: d.data })) });
  }
  if (!p || !PATH.test(p)) return bad();
  const [c, id] = p.split("/");
  if (!admin) {
    if (c === "invites") return bad(403, "forbidden");
    if (c === "rsvps" && (await getGuest())?.gid !== id) return bad(403, "forbidden");
  }
  const d = await getDoc(p);
  return Response.json(d ? { exists: true, data: d.data } : { exists: false });
}

const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const DIETS = new Set(["omnivore", "vegetarian", "vegan", "pescatarian", "other"]);

async function guestRsvp(id: string, body: Record<string, unknown>) {
  const g = await getGuest();
  if (!g || g.gid !== id || !g.code) return bad(403, "forbidden");
  const code = normCode(body.code);
  if (code !== g.code) return bad(403, "forbidden");
  const shared = normCode(process.env.RSVP_SHARED_CODE ?? "RIR2027");
  let max = 1, household = "";
  if (code === shared) { max = Math.min(12, Math.max(1, Number(process.env.RSVP_SHARED_MAX) || 6)); household = str(body.contact, 120); }
  else {
    const inv = await getDoc("invites/" + code);
    if (!inv) return bad(403, "forbidden");
    const d = inv.data as { household?: string; max?: number };
    max = d.max ?? 1; household = d.household ?? "";
  }
  const attending = !!body.attending;
  const list = Array.isArray(body.attendees) ? body.attendees.slice(0, max) : [];
  const attendees = attending ? list.map((a: Record<string, unknown>, i: number) => ({
    name: str(a?.name, 120), primary: i === 0, diet: DIETS.has(String(a?.diet)) ? String(a?.diet) : "omnivore",
    dietOther: str(a?.dietOther, 300), allergies: str(a?.allergies, 300), intolerances: str(a?.intolerances, 300),
  })).filter(a => a.name) : [];
  if (attending && !attendees.length) return bad();
  const now = new Date().toISOString();
  const data = {
    code, household, lang: ["es", "en", "pt"].includes(String(body.lang)) ? String(body.lang) : "es", attending,
    contact: str(body.contact, 120), busOut: attending && !!body.busOut, busRet: attending && !!body.busRet,
    comments: str(body.comments, 1000), attendees, consentAt: str(body.consentAt, 40) || now, updatedAt: now,
  };
  await setDoc("rsvps/" + id, data);
  await syncSheet();
  return Response.json({ ok: true });
}

async function write(req: Request, mode: "set" | "update") {
  if (!(await sameOrigin())) return bad(403, "origin");
  const raw = await req.text();
  if (raw.length > 300_000) return bad(413, "too_large");
  let body: { path?: string; data?: Record<string, unknown> };
  try { body = JSON.parse(raw); } catch { return bad(); }
  const p = String(body.path ?? ""), data = body.data;
  if (!PATH.test(p) || !data || typeof data !== "object" || Array.isArray(data)) return bad();
  const [c, id] = p.split("/");
  const admin = await getAdmin();
  if (!admin) {
    if (c === "rsvps" && mode === "set") return guestRsvp(id, data);
    return bad(403, "forbidden");
  }
  const next = mode === "update" ? { ...((await getDoc(p))?.data ?? {}), ...data } : data;
  await setDoc(p, next);
  if (c === "rsvps") await syncSheet();
  return Response.json({ ok: true });
}
export const PUT = (req: Request) => write(req, "set");
export const PATCH = (req: Request) => write(req, "update");

export async function DELETE(req: Request) {
  if (!(await sameOrigin())) return bad(403, "origin");
  const p = new URL(req.url).searchParams.get("path") ?? "";
  if (!PATH.test(p)) return bad();
  if (!(await getAdmin())) return bad(403, "forbidden");
  await deleteDoc(p);
  if (p.startsWith("rsvps/")) await syncSheet();
  return Response.json({ ok: true });
}
