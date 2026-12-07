import { useState } from "react";
import { api } from "../api.js";

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ email: "demo@modbot.com", password: "1234", name: "", shopName: "", sampleData: true });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      onLogin(mode === "login" ? await api.login(f.email, f.password) : await api.signup(f));
    } catch (err) { setError(err.message); }
    setBusy(false);
  }
  function switchMode() {
    setError("");
    if (mode === "login") { setMode("signup"); setF({ ...f, email: "", password: "" }); }
    else { setMode("login"); setF({ ...f, email: "demo@modbot.com", password: "1234" }); }
  }

  return (
    <div className="login-page">
      <div className="aurora" />
      <section className="login-hero">
        <div className="brand"><div className="logo-orb" /> <span>ModBot</span></div>
        <h1 className="hero-title">Your Facebook shop,<br /><span className="grad">moderated by AI.</span></h1>
        <p className="muted">Replies in Banglish, takes orders inside Messenger, answers comments and blocks fake COD buyers — 24/7, for less than a moderator's lunch money.</p>
        <div className="orb-stage">
          <div className="orb big" />
          <div className="orb-ring" />
          <div className="float-chip c1">💬 "price koto?" → replied in 2s</div>
          <div className="float-chip c2">🛡️ Fake order blocked</div>
          <div className="float-chip c3">📦 ORD-1042 booked · Steadfast</div>
        </div>
      </section>
      <form className="login-card glass" onSubmit={submit}>
        <h2>{mode === "login" ? "Welcome back" : "Create your shop"}</h2>
        <p className="muted">{mode === "login" ? "Log in to your seller dashboard" : "Start your AI moderator in 1 minute"}</p>
        {mode === "signup" && (
          <>
            <label>Shop / Page name<input value={f.shopName} onChange={set("shopName")} placeholder="e.g. Deshi Fashion House" /></label>
            <label>Your name<input value={f.name} onChange={set("name")} placeholder="e.g. Niaz" /></label>
          </>
        )}
        <label>Email<input type="email" value={f.email} onChange={set("email")} /></label>
        <label>Password<input type="password" value={f.password} onChange={set("password")} /></label>
        {mode === "signup" && (
          <label className="check"><input type="checkbox" checked={f.sampleData} onChange={set("sampleData")} /> Load sample products, posts and orders</label>
        )}
        {error && <div className="error">{error}</div>}
        <button className="primary wide" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in →" : "Create account →"}</button>
        <button type="button" className="ghost wide" onClick={switchMode}>
          {mode === "login" ? "New seller? Create an account" : "Already have an account? Log in"}
        </button>
        {mode === "login" && <small className="muted center">Demo: demo@modbot.com / 1234</small>}
      </form>
    </div>
  );
}
