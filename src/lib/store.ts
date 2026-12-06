import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Almacén de documentos (ruta → JSON). En producción: tabla `docs` de Supabase,
 * con RLS activado y SIN políticas públicas, así que sólo este servidor (con la
 * service role key) puede leer o escribir. En local sin Supabase: .data/docs.json.
 */
export type Doc = { path: string; data: Record<string, unknown>; updated_at: string };

const useSupabase = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
let sb: SupabaseClient | null = null;
const client = () => (sb ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }));

// ── local ──
const FILE = path.join(process.cwd(), ".data", "docs.json");
async function readLocal(): Promise<Record<string, Doc>> {
  try { return JSON.parse(await fs.readFile(FILE, "utf8")); } catch {
    const seed = JSON.parse(await fs.readFile(path.join(process.cwd(), "supabase", "seed.json"), "utf8")) as Record<string, unknown>;
    const now = new Date().toISOString();
    return Object.fromEntries(Object.entries(seed).map(([p, d]) => [p, { path: p, data: d as Record<string, unknown>, updated_at: now }]));
  }
}
async function writeLocal(all: Record<string, Doc>) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(all, null, 2));
}
function guard() {
  if (!useSupabase() && process.env.VERCEL) throw new Error("Supabase no configurado (faltan SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
}

export async function getDoc(p: string): Promise<Doc | null> {
  guard();
  if (useSupabase()) {
    const { data, error } = await client().from("docs").select("*").eq("path", p).maybeSingle();
    if (error) throw new Error(error.message);
    return data as Doc | null;
  }
  return (await readLocal())[p] ?? null;
}
export async function listDocs(collection: string): Promise<Doc[]> {
  guard();
  if (useSupabase()) {
    const { data, error } = await client().from("docs").select("*").like("path", `${collection}/%`).order("path").limit(5000);
    if (error) throw new Error(error.message);
    return data as Doc[];
  }
  return Object.values(await readLocal()).filter(d => d.path.startsWith(collection + "/"));
}
export async function setDoc(p: string, data: Record<string, unknown>) {
  guard();
  const row = { path: p, data, updated_at: new Date().toISOString() };
  if (useSupabase()) {
    const { error } = await client().from("docs").upsert(row);
    if (error) throw new Error(error.message);
    return;
  }
  const all = await readLocal(); all[p] = row; await writeLocal(all);
}
export async function deleteDoc(p: string) {
  guard();
  if (useSupabase()) {
    const { error } = await client().from("docs").delete().eq("path", p);
    if (error) throw new Error(error.message);
    return;
  }
  const all = await readLocal(); delete all[p]; await writeLocal(all);
}
export const isSupabase = useSupabase;
