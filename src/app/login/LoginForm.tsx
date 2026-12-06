"use client";
import { useState } from "react";

const field: React.CSSProperties = { width: "100%", boxSizing: "border-box", minHeight: 48, padding: "0 14px", borderRadius: 14, border: "1px solid #D8CBB8", background: "#fff", fontSize: 16, marginTop: 6 };

export function LoginForm() {
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const fd = new FormData(e.currentTarget);
    const r = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }) });
    if (r.ok) { location.href = "/#admin"; return; }
    setBusy(false);
    setErr(r.status === 429 ? "Demasiados intentos. Espera 15 minutos." : "Email o contraseña incorrectos.");
  }
  return (
    <form onSubmit={submit} style={{ marginTop: 32, background: "#F1EEE7", borderRadius: 26, padding: 24 }}>
      <label style={{ display: "block", fontSize: 13 }}>Email<input name="email" type="email" required autoComplete="username" style={field} /></label>
      <label style={{ display: "block", fontSize: 13, marginTop: 14 }}>Contraseña<input name="password" type="password" required autoComplete="current-password" style={field} /></label>
      {err && <p role="alert" style={{ color: "#9a4b3c", fontSize: 14 }}>{err}</p>}
      <button disabled={busy} style={{ marginTop: 18, width: "100%", minHeight: 50, borderRadius: 999, border: 0, background: "#20211F", color: "#FAF9F6", fontSize: 15, fontWeight: 600, cursor: "pointer", opacity: busy ? .6 : 1 }}>{busy ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
