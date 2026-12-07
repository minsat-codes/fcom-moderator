import { useEffect, useState } from "react";
import { api } from "../api.js";
import { toast } from "../components/Toast.jsx";

export default function Settings({ onShopRename }) {
  const [s, setS] = useState(null);
  const [shopName, setShopName] = useState("");
  const [quick, setQuick] = useState([]);
  const [qr, setQr] = useState({ title: "", text: "" });
  const [testing, setTesting] = useState("");

  const loadQuick = () => api.quickReplies().then(setQuick);
  useEffect(() => {
    api.settings().then((d) => { setS(d.settings); setShopName(d.shopName); });
    loadQuick();
  }, []);
  if (!s) return <div className="muted">Loading…</div>;

  const set = (k) => (e) => setS({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  async function save() {
    try {
      const d = await api.saveSettings({ shopName, settings: s });
      setS(d.settings); onShopRename(d.shopName); toast("Settings saved ✅");
    } catch (e) { toast(e.message, "error"); }
  }
  async function test(what) {
    setTesting(what);
    try { await save(); const r = await api.testIntegration(what); toast(r.message); } catch (e) { toast(e.message, "error"); }
    setTesting("");
  }
  async function addQuick(e) {
    e.preventDefault();
    try { await api.addQuickReply(qr); setQr({ title: "", text: "" }); loadQuick(); } catch (err) { toast(err.message, "error"); }
  }
  async function reset() {
    if (!window.confirm("Delete all chats, orders, posts and products of this shop and load fresh demo data?")) return;
    await api.reset(); toast("Demo data reset ✅");
  }

  const F = ({ label, k, type = "text", hint, ...rest }) => (
    <label className="field">{label}
      <input type={type} value={s[k]} onChange={set(k)} {...rest} />
      {hint && <small>{hint}</small>}
    </label>
  );
  const T = ({ label, k, hint }) => (
    <label className="toggle"><input type="checkbox" checked={!!s[k]} onChange={set(k)} /><span className="sw" /><div><b>{label}</b>{hint && <small>{hint}</small>}</div></label>
  );

  return (
    <div>
      <div className="page-head"><h1>Settings</h1><button className="primary" onClick={save}>Save settings</button></div>
      <div className="grid-2">
        <div className="panel">
          <h3>🤖 Bot</h3>
          <label className="field">Shop / Page name<input value={shopName} onChange={(e) => setShopName(e.target.value)} /></label>
          <T label="Bot is ON" k="botEnabled" hint="Turn off to answer every chat yourself" />
          {F({ label: "Greeting message", k: "greeting" })}
          {F({ label: "Comment public reply", k: "commentReply" })}
          <T label="Hide spam comments" k="hideSpam" hint="Links, scams, ads from other pages" />
          <T label="Hide negative comments" k="hideNegative" hint='"fake page", abuse – you still see them here' />
        </div>
        <div className="panel">
          <h3>🚚 Delivery & payment</h3>
          <div className="two">
            {F({ label: "Inside area charge (৳)", k: "deliveryInside", type: "number" })}
            {F({ label: "Outside charge (৳)", k: "deliveryOutside", type: "number" })}
          </div>
          {F({ label: "Inside area keywords", k: "insideKeywords", hint: "Comma separated, e.g. dhaka, ঢাকা" })}
          {F({ label: "bKash number for advance", k: "bkashNumber" })}
          <h3 style={{ marginTop: 18 }}>🛡️ Fraud protection</h3>
          <T label="Ask advance for high-risk orders" k="advanceForRisk" hint="Delivery charge via bKash before shipping" />
          {F({ label: "High-risk score (0-100)", k: "highRiskScore", type: "number" })}
        </div>
        <div className="panel">
          <h3>⚡ Automations</h3>
          <T label="Abandoned order follow-up" k="followupEnabled" hint="Messages people who asked but didn't order (inside Meta's 24h window only)" />
          {F({ label: "Follow up after (minutes)", k: "followupAfterMinutes", type: "number" })}
          <T label="Thank-you + rating after delivery" k="reviewRequestEnabled" />
          <h3 style={{ marginTop: 18 }}>💰 Salary-saved counter</h3>
          <div className="two">
            {F({ label: "Moderator salary (৳/month)", k: "moderatorSalary", type: "number" })}
            {F({ label: "Minutes per reply", k: "minutesPerReply", type: "number", step: "0.5" })}
          </div>
        </div>
        <div className="panel">
          <h3>⚡ Quick replies</h3>
          {quick.map((q) => (
            <div key={q.id} className="qr-item">
              <div className="grow"><b>{q.title}</b><small>{q.text}</small></div>
              <button className="small ghost" onClick={async () => { await api.deleteQuickReply(q.id); loadQuick(); }}>✕</button>
            </div>
          ))}
          <form className="form-row" onSubmit={addQuick}>
            <input placeholder="Title" value={qr.title} onChange={(e) => setQr({ ...qr, title: e.target.value })} style={{ maxWidth: 130 }} />
            <input placeholder="Reply text" value={qr.text} onChange={(e) => setQr({ ...qr, text: e.target.value })} />
            <button>Add</button>
          </form>
        </div>
      </div>

      <h2 className="section-title">Integrations <small>Leave empty to use demo mode</small></h2>
      <div className="grid-3">
        <div className="panel integ">
          <h3>🧠 AI brain</h3>
          <label className="field">Provider
            <select value={s.llmProvider} onChange={set("llmProvider")}>
              <option value="none">Rule brain (no key needed)</option>
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
            </select>
          </label>
          {F({ label: "API key", k: "llmApiKey", type: "password", hint: "Gemini key from aistudio.google.com" })}
          {F({ label: "Model (optional)", k: "llmModel", placeholder: "default: gemini-2.5-flash / gpt-4o-mini" })}
          <button onClick={() => test("ai")} disabled={testing === "ai"}>{testing === "ai" ? "Testing…" : "Test AI"}</button>
        </div>
        <div className="panel integ">
          <h3>📘 Facebook Page</h3>
          {F({ label: "Page ID", k: "metaPageId" })}
          {F({ label: "Page Access Token", k: "metaPageToken", type: "password" })}
          <small className="muted">Webhook URL: <code>https://YOUR-TUNNEL/webhook</code><br />Verify token: <code>modbot-verify-123</code> (see SETUP.md)</small>
          <button onClick={() => test("facebook")} disabled={testing === "facebook"}>{testing === "facebook" ? "Testing…" : "Test connection"}</button>
        </div>
        <div className="panel integ">
          <h3>🚚 Courier</h3>
          <label className="field">Provider
            <select value={s.courierProvider} onChange={set("courierProvider")}>
              <option value="mock">Demo courier</option>
              <option value="steadfast">Steadfast</option>
            </select>
          </label>
          {F({ label: "Steadfast API key", k: "steadfastApiKey", type: "password" })}
          {F({ label: "Steadfast secret key", k: "steadfastSecretKey", type: "password" })}
        </div>
      </div>

      <div className="panel danger-zone">
        <div className="row-between">
          <div><h3>Reset demo data</h3><small className="muted">Deletes this shop's chats, orders, posts and products, then loads fresh sample data.</small></div>
          <button className="danger" onClick={reset}>Reset</button>
        </div>
      </div>
    </div>
  );
}
