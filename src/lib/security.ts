import "server-only";
import { timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";

export const normCode = (raw: unknown) => String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Limitador de intentos en memoria, por IP. Frena la fuerza bruta casual. */
const buckets = new Map<string, { n: number; reset: number }>();
export async function rateLimit(scope: string, limit: number, windowMs: number) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const k = `${scope}:${ip}`, now = Date.now(), b = buckets.get(k);
  if (!b || b.reset < now) { buckets.set(k, { n: 1, reset: now + windowMs }); return true; }
  return ++b.n <= limit;
}

/** Mismo origen: bloquea escrituras lanzadas desde otras webs (CSRF). */
export async function sameOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === h.get("host"); } catch { return false; }
}
