import { useState } from "react";
import { api, usePoll, taka, timeAgo } from "../api.js";
import { toast } from "../components/Toast.jsx";

const COLUMNS = ["Pending", "Confirmed", "Packed", "Shipped", "Delivered", "Returned"];
const NEXT = { Pending: "Confirmed", Confirmed: "Packed", Shipped: "Delivered" };

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const load = () => api.orders(q).then(setOrders).catch(() => {});
  usePoll(load, 3000, [q]);

  async function act(fn, msg) {
    try { await fn(); toast(msg); load(); } catch (e) { toast(e.message, "error"); }
  }
  const cancelled = orders.filter((o) => o.status === "Cancelled");

  return (
    <div>
      <div className="page-head">
        <h1>Orders</h1>
        <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Search code, name, phone, product, tracking…" />
      </div>
      <div className="board">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col);
          return (
            <div key={col} className="column">
              <div className="col-head">{col} <span>{list.length}</span></div>
              {list.map((o) => (
                <div key={o.id} className={`order-card risk-${o.fraud_level}`}>
                  <div className="row-between" onClick={() => setOpen(open === o.id ? null : o.id)} style={{ cursor: "pointer" }}>
                    <b>{o.code}</b>
                    <span className={`risk ${o.fraud_level}`} title={o.fraud_reasons.join("\n") || "No issues"}>{o.fraud_level}</span>
                  </div>
                  <div>{o.qty} × {o.product} {o.size !== "-" && `(${o.size})`}</div>
                  <small>{o.name} · {o.phone}</small>
                  <small className="ellipsis" title={o.address}>{o.address}</small>
                  <div className="row-between">
                    <b>{taka(o.total)}</b>
                    {o.rating && <small>{"⭐".repeat(o.rating)}</small>}
                  </div>
                  {o.tracking && <small>🚚 {o.courier} · {o.tracking}</small>}
                  {o.fraud_reasons.length > 0 && <small className="reasons">⚠️ {o.fraud_reasons[0]}</small>}
                  {o.fraud_level === "high" && <small className={o.advance_paid ? "ok-note" : "reasons"}>{o.advance_paid ? "✅ Advance received" : "💳 Waiting for advance"}</small>}
                  {open === o.id && (
                    <div className="history">
                      {o.history.map((h, i) => <small key={i}>• {h.status} – {timeAgo(h.at)}{h.by ? ` (${h.by})` : ""}</small>)}
                      {o.fraud_reasons.slice(1).map((r) => <small key={r} className="reasons">⚠️ {r}</small>)}
                    </div>
                  )}
                  <div className="card-actions">
                    {NEXT[o.status] && <button className="small" onClick={() => act(() => api.setStatus(o.id, NEXT[o.status]), `${o.code} → ${NEXT[o.status]}`)}>→ {NEXT[o.status]}</button>}
                    {o.fraud_level === "high" && !o.advance_paid && ["Pending", "Confirmed", "Packed"].includes(o.status) && (
                      <button className="small" onClick={() => act(() => api.advance(o.id), "Advance marked as received")}>💳 Advance paid</button>
                    )}
                    {["Confirmed", "Packed"].includes(o.status) && <button className="small primary" onClick={() => act(() => api.book(o.id), `${o.code} booked with courier 🚚`)}>Book courier</button>}
                    {o.status === "Shipped" && <button className="small danger" onClick={() => act(() => api.setStatus(o.id, "Returned"), "Marked returned – number reported to fraud network")}>Returned</button>}
                    {["Pending", "Confirmed", "Packed"].includes(o.status) && <button className="small ghost" onClick={() => window.confirm("Cancel this order?") && act(() => api.setStatus(o.id, "Cancelled"), "Order cancelled")}>Cancel</button>}
                    <button className="small ghost" onClick={() => window.open(api.invoiceUrl(o.id), "_blank")}>🧾 Invoice</button>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {cancelled.length > 0 && <p className="muted">Cancelled: {cancelled.map((o) => o.code).join(", ")}</p>}
      <p className="muted">Tip: click an order code to see its history. Marking "Returned" reports the number to the shared fraud network.</p>
    </div>
  );
}
