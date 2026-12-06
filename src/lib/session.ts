import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

/** Sesiones firmadas (HS256) en cookies httpOnly. El secreto sólo vive en el servidor. */
const GUEST = "ir_guest";
const ADMIN = "ir_admin";

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET debe tener al menos 32 caracteres");
    return new TextEncoder().encode("dev-only-secret-change-me-dev-only-secret");
  }
  return new TextEncoder().encode(s);
}
const sign = (p: Record<string, string>, ttl: number) =>
  new SignJWT(p).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${ttl}s`).sign(secret());
async function verify<T>(t?: string): Promise<T | null> {
  if (!t) return null;
  try { return (await jwtVerify(t, secret(), { algorithms: ["HS256"] })).payload as T; } catch { return null; }
}
const base = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

// Invitado: id anónimo (no hace falta cuenta) + código validado
export type Guest = { gid: string; code?: string };
const GUEST_TTL = 60 * 60 * 24 * 365;
export async function getGuest(): Promise<Guest | null> {
  const p = await verify<Guest & { kind?: string }>((await cookies()).get(GUEST)?.value);
  return p?.kind === "guest" && p.gid ? { gid: p.gid, code: p.code } : null;
}
export async function setGuest(g: Guest) {
  const payload: Record<string, string> = { kind: "guest", gid: g.gid };
  if (g.code) payload.code = g.code;
  (await cookies()).set(GUEST, await sign(payload, GUEST_TTL), { ...base, maxAge: GUEST_TTL });
}
export async function ensureGuest(): Promise<Guest> {
  const g = await getGuest();
  if (g) return g;
  const n = { gid: crypto.randomUUID().replace(/-/g, "") };
  await setGuest(n);
  return n;
}

// Administración
const ADMIN_TTL = 60 * 60 * 12;
export const adminAllowlist = () => (process.env.ADMIN_EMAILS ?? "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
export async function setAdmin(email: string) {
  (await cookies()).set(ADMIN, await sign({ kind: "admin", sub: email }, ADMIN_TTL), { ...base, sameSite: "strict", maxAge: ADMIN_TTL });
}
export async function getAdmin(): Promise<string | null> {
  const p = await verify<{ kind?: string; sub?: string }>((await cookies()).get(ADMIN)?.value);
  return p?.kind === "admin" && p.sub && adminAllowlist().includes(p.sub) ? p.sub : null;
}
export async function clearAdmin() { (await cookies()).delete(ADMIN); }
