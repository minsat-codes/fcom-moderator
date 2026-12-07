import { useState } from "react";
import { api, usePoll, taka, timeAgo } from "../api.js";
import Chart from "../components/Chart.jsx";
import { toast } from "../components/Toast.jsx";

const ICONS = { order: "📦", lead: "🎯", comment: "💬", handover: "🙋", courier: "🚚", followup: "🔁", review: "⭐", payment: "💳", fraud: "🛡️", post: "📣", error: "⚠️", customer: "👤", settings: "⚙️", system: "🤖" };

export default function Dashboard({ go }) {
  const [s, setS] = useState(null);
  const [days, setDays] = useState(7);
  const [activity, setActivity] = useState([]);
  usePoll(() => {
    api.stats(days).then(setS).catch(() => {});
    api.activity(12).then(setActivity).catch(() => {});
  }, 3000, [days]);

  async function runAutomation() {
    try {
      const r = await api.runAutomation();
      toast(`Automation ran: ${r.followups} follow-ups, ${r.reviews} review requests, ${r.posts} posts published`);
    } catch (e) { toast(e.message, "error"); }
  }

  if (!s) return <div className="muted">Loading dashboard…</div>;
  const maxStatus = Math.max(1, ...s.byStatus.map((x) => x.count));

  return (
    <div>
      <div className="page-head">
        <h1>Dashboard</h1>
        <div className="row-gap">
          <span className={`mode ${s.mode.ai ? "on" : ""}`}>🧠 AI: {s.mode.ai || "rule brain"}</span>
          <span className={`mode ${s.mode.facebook ? "on" : ""}`}>📘 Facebook: {s.mode.facebook ? "live" : "demo"}</span>
          <span className={`mode ${s.mode.courier ? "on" : ""}`}>🚚 Courier: {s.mode.courier ? "live" : "demo"}</span>
        </div>
      </div>

      <div className="hero-card">
        <div>
          <small>Moderator salary saved by ModBot</small>
          <div className="hero-num">{taka(s.moneySaved)}</div>
          <small>{s.botMessages} replies by AI · {s.minutesSaved} minutes of human work saved · {s.followups} follow-ups sent</small>
          <div className="live-pill"><span className="dot" /> AI moderator is live</div>
        </div>
        <div className="orb-wrap"><div className="orb" /><div className="orb-ring" /></div>
      </div>

      <div className="cards">
        <Stat label="Orders" value={s.orders} sub={`${s.todayOrders} today`} onClick={() => go("orders")} />
        <Stat label={`Revenue (${days}d)`} value={taka(s.revenue)} sub={`${s.returnRate}% return rate`} />
        <Stat label="Chats handled" value={s.chats} sub={`${s.needsHuman} need a human`} onClick={() => go("inbox")} />
        <Stat label="Comment leads" value={s.leads} sub={`${s.hiddenComments} spam hidden · ${s.adComments} on ads`} onClick={() => go("posts")} />
        <Stat label="Risky orders" value={s.risky} sub={`${s.pendingAdvance} waiting for advance`} danger onClick={() => go("fraud")} />
      </div>

      <div className="grid-2-1">
        <div className="panel">
          <div className="row-between">
            <h3>Sales – revenue bars, orders line</h3>
            <div className="tabs small">
              {[7, 30].map((d) => <button key={d} className={days === d ? "on" : ""} onClick={() => setDays(d)}>{d} days</button>)}
            </div>
          </div>
          <Chart data={s.chart} />
        </div>
        <div className="panel">
          <h3>Top products</h3>
          {s.topProducts.length === 0 && <p className="muted">No sales yet</p>}
          {s.topProducts.map((p, i) => (
            <div key={p.product} className="top-row">
              <span className="rank">{i + 1}</span><b className="grow">{p.product}</b>
              <span className="muted">{p.qty} sold</span><b>{taka(p.revenue)}</b>
            </div>
          ))}
          <div className="rating-box">⭐ Avg customer rating: <b>{s.avgRating ?? "–"}</b> / 5</div>
        </div>
      </div>

      <div className="grid-3">
        <div className="panel">
          <h3>Orders by status</h3>
          {s.byStatus.map((x) => (
            <div key={x.status} className="bar-row">
              <span>{x.status}</span>
              <div className="bar"><div style={{ width: `${(x.count / maxStatus) * 100}%` }} /></div>
              <b>{x.count}</b>
            </div>
          ))}
        </div>
        <div className="panel">
          <div className="row-between"><h3>Alerts</h3><button className="small" onClick={runAutomation}>⚡ Run automations</button></div>
          {s.lowStock.length === 0 && s.needsHuman === 0 && s.pendingAdvance === 0 && <p className="muted">All good ✅</p>}
          {s.needsHuman > 0 && <div className="alert warn" onClick={() => go("inbox")}>🙋 {s.needsHuman} chat(s) need a human</div>}
          {s.pendingAdvance > 0 && <div className="alert danger" onClick={() => go("orders")}>💳 {s.pendingAdvance} risky order(s) waiting for advance payment</div>}
          {s.lowStock.map((p) => (
            <div key={p.name} className="alert" onClick={() => go("products")}>⚠️ {p.stock === 0 ? "Out of stock" : "Low stock"}: <b>{p.name}</b> ({p.stock} left)</div>
          ))}
        </div>
        <div className="panel">
          <h3>Live activity</h3>
          <div className="activity">
            {activity.map((a) => (
              <div key={a.id} className={`act ${a.type}`}>
                <span>{ICONS[a.type] || "•"}</span>
                <div className="grow"><div>{a.text}</div><small>{timeAgo(a.created_at)}</small></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, danger, onClick }) {
  return (
    <div className={`card ${danger ? "danger" : ""} ${onClick ? "clickable" : ""}`} onClick={onClick}>
      <span>{label}</span><b>{value}</b><small>{sub}</small>
    </div>
  );
}
