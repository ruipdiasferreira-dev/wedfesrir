/* Capa de datos de la web en Vercel: implementa la misma interfaz que usaba la
   versión de prueba (window.claude.use("db" | "user" | "downloads")) sobre /api/*. */
(() => {
  const subs = new Set();
  const j = async (url, opt) => {
    const r = await fetch(url, { credentials: "same-origin", cache: "no-store", ...opt, headers: { "Content-Type": "application/json", ...(opt && opt.headers) } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  };
  const refreshAll = () => subs.forEach(s => s.run());
  const snapDoc = (p, r) => ({ id: p.split("/").pop(), exists: !!r.exists, data: () => r.data, metadata: {} });
  const write = async (method, body) => { await j("/api/db", { method, body: JSON.stringify(body) }); refreshAll(); };
  const sub = (load, every) => (next, error) => {
    const s = { run: () => load().then(next, e => error && error(e)) };
    subs.add(s); s.run();
    const t = every ? setInterval(() => { if (!document.hidden) s.run(); }, every) : 0;
    return () => { subs.delete(s); clearInterval(t); };
  };
  const doc = p => ({
    get: async () => p.startsWith("invites/")
      ? snapDoc(p, await j("/api/code", { method: "POST", body: JSON.stringify({ code: p.split("/")[1] }) }))
      : snapDoc(p, await j("/api/db?path=" + encodeURIComponent(p))),
    set: d => write("PUT", { path: p, data: d }),
    update: d => write("PATCH", { path: p, data: d }),
    delete: async () => { await j("/api/db?path=" + encodeURIComponent(p), { method: "DELETE" }); refreshAll(); },
    onSnapshot: sub(async () => snapDoc(p, await j("/api/db?path=" + encodeURIComponent(p))), 60000),
  });
  const collection = c => ({
    onSnapshot: sub(async () => { const r = await j("/api/db?col=" + encodeURIComponent(c)); return { docs: r.docs.map(d => ({ id: d.id, data: () => d.data })) }; }, 20000),
  });
  let me = null;
  const getMe = () => (me ??= j("/api/me"));
  const downloads = {
    save: async ({ filename, data }) => {
      const url = URL.createObjectURL(data), a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    },
  };
  window.claude = {
    use: async n => n === "db" ? { doc, collection }
      : n === "user" ? { canEdit: async () => (await getMe()).admin, id: async () => (await getMe()).id }
      : n === "downloads" ? downloads : null,
  };
})();
