import { LoginForm } from "./LoginForm";

export const metadata = { title: "Admin · Inés & Rui" };

export default function Login() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <p style={{ fontSize: 12, letterSpacing: ".2em", textTransform: "uppercase", color: "#747B61", margin: 0 }}>Admin</p>
        <h1 style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontWeight: 400, fontSize: 52, margin: "8px 0 0", letterSpacing: "-.02em" }}>Inés &amp; Rui</h1>
        <LoginForm />
        <p style={{ marginTop: 24, fontSize: 13 }}><a href="/" style={{ color: "#747B61" }}>← Volver a la web</a></p>
      </div>
    </main>
  );
}
