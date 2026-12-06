import "server-only";
import { listDocs } from "./store";

/**
 * Sincronización con Google Sheets: tras cada respuesta, envía la tabla completa
 * a una Aplicación web de Apps Script (google/apps-script.gs), que reescribe la hoja.
 * Reescribir todo cada vez es simple y siempre exacto (también con ediciones y borrados).
 */
const DIET: Record<string, string> = { omnivore: "Omnívoro", vegetarian: "Vegetariano", vegan: "Vegano", pescatarian: "Pescetariano", other: "Otro" };
type Att = { name?: string; diet?: string; dietOther?: string; allergies?: string; intolerances?: string };
type R = { code?: string; household?: string; contact?: string; lang?: string; attending?: boolean; busOut?: boolean; busRet?: boolean; comments?: string; attendees?: Att[]; updatedAt?: string };

export async function buildRows() {
  const header = ["Respuesta", "Invitado/a", "Grupo (quién respondió)", "Menú", "Alergias", "Intolerancias", "Bus ida 18:30", "Bus vuelta", "Comentarios", "Idioma", "Código", "Actualizado"];
  const rows: (string | number)[][] = [];
  const docs = (await listDocs("rsvps")).map(d => d.data as R).sort((a, b) => String(a.household ?? a.contact).localeCompare(String(b.household ?? b.contact), "es"));
  for (const r of docs) {
    const common = [r.comments ?? "", (r.lang ?? "").toUpperCase(), r.code ?? "", r.updatedAt ? new Date(r.updatedAt).toLocaleString("es-ES", { timeZone: "Europe/Madrid" }) : ""];
    const who = r.household || r.contact || "";
    if (!r.attending) { rows.push(["No asiste", r.contact ?? "", who, "", "", "", "", "", ...common]); continue; }
    for (const a of r.attendees ?? []) {
      rows.push(["Asiste", a.name ?? "", who, a.diet === "other" ? `Otro: ${a.dietOther ?? ""}` : DIET[a.diet ?? ""] ?? "", a.allergies ?? "", a.intolerances ?? "", r.busOut ? "Sí" : "No", r.busRet ? "Sí" : "No", ...common]);
    }
  }
  // Evita fórmulas inyectadas en la hoja
  const safe = rows.map(row => row.map(v => (typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v)));
  return { header, rows: safe };
}

export async function syncSheet() {
  const url = process.env.SHEETS_WEBHOOK_URL, secret = process.env.SHEETS_WEBHOOK_SECRET;
  if (!url || !secret) return;
  try {
    const { header, rows } = await buildRows();
    await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ secret, header, rows }), redirect: "follow", signal: AbortSignal.timeout(8000) });
  } catch (e) {
    console.error("[sheets] sync failed", e);
  }
}
