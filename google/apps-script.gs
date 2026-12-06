/**
 * Inés & Rui · RSVP → Google Sheets
 * 1. En la hoja de Google: Extensiones → Apps Script → borra lo que haya y pega este archivo.
 * 2. Cambia SECRET por una frase larga (la misma que pondrás en Vercel como SHEETS_WEBHOOK_SECRET).
 * 3. Implementar → Nueva implementación → Tipo: Aplicación web
 *      Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario
 *    Copia la URL (…/exec) → en Vercel: SHEETS_WEBHOOK_URL.
 */
const SECRET = "CAMBIA-ESTO-POR-UNA-FRASE-LARGA";
const SHEET = "RSVP";
// ID de la hoja (está en su URL: /spreadsheets/d/ESTE-ID/edit)
const SPREADSHEET_ID = "1Ai4yweJaW-2hsAdfZrDKWOULdI1MylW2sBMZ22j_rF4";

function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  if (body.secret !== SECRET) return ContentService.createTextOutput("forbidden");
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.getSheets()[0]; sh.setName(SHEET); }
  sh.clearContents();
  const values = [body.header].concat(body.rows);
  sh.getRange(1, 1, values.length, body.header.length).setValues(values);
  sh.getRange(1, 1, 1, body.header.length).setFontWeight("bold").setBackground("#F1EEE7");
  sh.setFrozenRows(1);
  const yes = body.rows.filter(r => r[0] === "Asiste").length;
  const groups = new Set(body.rows.map(r => r[2] + "|" + r[10])).size;
  sh.getRange(1, body.header.length + 2, 3, 2).setValues([
    ["Asistentes confirmados", yes],
    ["Respuestas", groups],
    ["Última actualización", new Date()],
  ]);
  sh.autoResizeColumns(1, body.header.length);
  return ContentService.createTextOutput("ok");
}
