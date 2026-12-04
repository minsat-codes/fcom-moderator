import { useEffect, useRef, useState } from "react";

const API = "http://localhost:5000/api";

function Chat({ onOrder }) {
  const [customerId, setCustomerId] = useState("cust-" + Date.now());
  const [msgs, setMsgs] = useState([{ from: "bot", text: "Hi! Message the page like a customer would 👋" }]);
  const [text, setText] = useState("");
  const end = useRef(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [msgs]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const t = text;
    setMsgs((m) => [...m, { from: "customer", text: t }]);
    setText("");
    const r = await fetch(`${API}/chat`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId, text: t }),
    }).then((r) => r.json());
    setMsgs((m) => [...m, { from: "bot", text: r.reply }]);
    if (r.order) onOrder();
  }

  function newCustomer() {
    setCustomerId("cust-" + Date.now());
    setMsgs([{ from: "bot", text: "New customer chat started 👋" }]);
  }

  return (
    <div className="chat">
      <div className="chat-head">
        <span>💬 Messenger (customer view)</span>
        <button onClick={newCustomer}>New customer</button>
      </div>
      <div className="chat-body">
        {msgs.map((m, i) => (
          <div key={i} className={`bubble ${m.from}`}>{m.text}</div>
        ))}
        <div ref={end} />
      </div>
      <form className="chat-input" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. panjabi lagbe L size" />
        <button>Send</button>
      </form>
    </div>
  );
}

function Dashboard({ refresh }) {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({});
  async function load() {
    setOrders(await fetch(`${API}/orders`).then((r) => r.json()));
    setStats(await fetch(`${API}/stats`).then((r) => r.json()));
  }
  useEffect(() => { load(); }, [refresh]);

  async function book(id) {
    await fetch(`${API}/orders/${id}/book`, { method: "POST" });
    load();
  }

  return (
    <div className="dash">
      <h2>📊 Seller Dashboard</h2>
      <div className="cards">
        <div className="card"><b>{stats.orders ?? 0}</b><span>Orders</span></div>
        <div className="card"><b>৳{stats.revenue ?? 0}</b><span>Revenue</span></div>
        <div className="card"><b>{stats.chats ?? 0}</b><span>Chats handled by AI</span></div>
        <div className="card red"><b>{stats.risky ?? 0}</b><span>Risky orders</span></div>
      </div>
      <table>
        <thead>
          <tr><th>ID</th><th>Customer</th><th>Item</th><th>Total</th><th>Fraud risk</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {orders.length === 0 && <tr><td colSpan="7" className="empty">No orders yet – place one from the chat</td></tr>}
          {orders.map((o) => (
            <tr key={o.id}>
              <td>{o.id}</td>
              <td>{o.name}<br /><small>{o.phone}</small></td>
              <td>{o.qty} x {o.product} ({o.size})</td>
              <td>৳{o.total}</td>
              <td><span className={`risk ${o.fraud.level}`} title={o.fraud.reasons.join(", ")}>{o.fraud.level} ({o.fraud.score})</span></td>
              <td>{o.status === "booked" ? <>Booked<br /><small>{o.tracking}</small></> : "Pending"}</td>
              <td>{o.status !== "booked" && <button onClick={() => book(o.id)}>Book courier</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function App() {
  const [refresh, setRefresh] = useState(0);
  return (
    <>
      <header><h1>🤖 ModBot</h1><p>AI moderator for F-commerce pages</p></header>
      <main>
        <Chat onOrder={() => setRefresh((r) => r + 1)} />
        <Dashboard refresh={refresh} />
      </main>
    </>
  );
}
