import { useEffect, useRef, useState } from "react";
import { api, usePoll, timeAgo, taka, tagClass } from "../api.js";
import { toast } from "../components/Toast.jsx";

const ALL_TAGS = ["New", "Lead", "Customer", "Repeat", "VIP", "Risky", "Needs human"];
const FILTERS = [["all", "All"], ["human", "Needs human"], ["Lead", "Leads"], ["Risky", "Risky"], ["VIP", "VIP"]];

export default function Inbox() {
  const [filter, setFilter] = useState("all");
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [chat, setChat] = useState(null);
  const [reply, setReply] = useState("");
  const [quick, setQuick] = useState([]);
  const end = useRef(null);

  usePoll(() => api.chats(filter).then(setChats).catch(() => {}), 2000, [filter]);
  usePoll(() => { if (activeId) api.chat(activeId).then(setChat).catch(() => {}); }, 1500, [activeId]);
  useEffect(() => { api.quickReplies().then(setQuick).catch(() => {}); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [chat?.messages.length]);

  const refresh = () => api.chat(activeId).then(setChat);
  async function sendReply(e) {
    e?.preventDefault();
    if (!reply.trim()) return;
    try { await api.ownerReply(activeId, reply); setReply(""); refresh(); } catch (err) { toast(err.message, "error"); }
  }
  async function toggleTag(tag) {
    const tags = chat.tags.includes(tag) ? chat.tags.filter((t) => t !== tag) : [...chat.tags, tag];
    await api.setTags(activeId, tags); refresh();
  }
  async function toggleBot() { await api.toggleBot(activeId); refresh(); }

  return (
    <div>
      <div className="page-head"><h1>Inbox</h1><span className="muted">Messenger + Instagram DMs handled by ModBot</span></div>
      <div className="inbox">
        <div className="chat-list">
          <div className="tabs list-tabs">
            {FILTERS.map(([k, l]) => <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{l}</button>)}
          </div>
          {chats.length === 0 && <p className="muted pad">No chats here. Use the customer phone →</p>}
          {chats.map((c) => (
            <div key={c.id} className={`chat-item ${c.id === activeId ? "active" : ""}`} onClick={() => setActiveId(c.id)}>
              <div className="avatar">{c.name[0]}</div>
              <div className="grow">
                <div className="row-between"><b className="ellipsis">{c.name}</b><small>{timeAgo(c.last?.created_at)}</small></div>
                <small className="ellipsis">{c.last?.sender === "bot" ? "🤖 " : c.last?.sender === "owner" ? "👤 " : ""}{c.last?.text}</small>
                <div className="tags">
                  {!c.simulated && <span className="tag t-Live">Facebook</span>}
                  {c.botPaused && <span className="tag human">Human mode</span>}
                  {c.tags.map((t) => <span key={t} className={`tag ${tagClass(t)}`}>{t}</span>)}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="conversation">
          {!chat ? <p className="muted pad">Select a chat to see the conversation</p> : (
            <>
              <div className="conv-head">
                <div className="grow">
                  <b>{chat.name}</b> {chat.phone && <small style={{ display: "inline" }}>· {chat.phone}</small>}
                  <div className="tags">
                    {ALL_TAGS.map((t) => (
                      <span key={t} onClick={() => toggleTag(t)} className={`tag selectable ${chat.tags.includes(t) ? tagClass(t) : "off"}`}>{t}</span>
                    ))}
                  </div>
                </div>
                <button className={chat.bot_paused ? "primary" : ""} onClick={toggleBot}>{chat.bot_paused ? "▶ Resume bot" : "⏸ Take over"}</button>
              </div>
              {chat.orders.length > 0 && (
                <div className="mini-orders">
                  {chat.orders.map((o) => (
                    <span key={o.id} className={`mini-order risk-${o.fraud_level}`}>{o.code} · {o.product} · {taka(o.total)} · {o.status}</span>
                  ))}
                </div>
              )}
              <div className="messages">
                {chat.messages.map((m) => (
                  <div key={m.id} className={`bubble ${m.sender}`}>
                    {m.sender === "bot" && <small className="who">🤖 ModBot</small>}
                    {m.sender === "owner" && <small className="who">👤 You</small>}
                    {m.image && <div className="msg-image">{m.image.startsWith("http") ? <img src={m.image} alt="" /> : m.image}</div>}
                    {m.text}
                  </div>
                ))}
                <div ref={end} />
              </div>
              {!chat.windowOpen && !String(chat.psid).startsWith("sim-") && (
                <div className="window-note">⏱️ Meta's 24-hour window is closed – you can reply after the customer writes again.</div>
              )}
              <div className="quick-row">
                {quick.map((q) => <button key={q.id} className="chip" onClick={() => setReply(q.text)} title={q.text}>⚡ {q.title}</button>)}
              </div>
              <form className="composer" onSubmit={sendReply}>
                <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder={chat.bot_paused ? "Reply as the owner…" : "Bot is replying. You can still type…"} />
                <button className="primary">Send</button>
              </form>
            </>
          )}
        </div>

        <CustomerPhone onSent={setActiveId} />
      </div>
    </div>
  );
}

function CustomerPhone({ onSent }) {
  const [name, setName] = useState("Rahim");
  const [key, setKey] = useState(() => "c" + Date.now());
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [products, setProducts] = useState([]);
  const [showPhotos, setShowPhotos] = useState(false);
  const end = useRef(null);

  useEffect(() => { api.products().then(setProducts).catch(() => {}); }, []);
  usePoll(() => api.simulatedThread(key).then(setMsgs).catch(() => {}), 2000, [key]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length]);

  async function send(e, image = null) {
    e?.preventDefault();
    if (!text.trim() && !image) return;
    const t = text;
    setText(""); setShowPhotos(false);
    setMsgs((m) => [...m, { sender: "customer", text: t || "📷", image, created_at: Date.now() }]);
    try {
      const r = await api.simulate(key, name, t, image);
      onSent(r.customerId);
      setMsgs(await api.simulatedThread(key));
    } catch (err) { toast(err.message, "error"); }
  }
  function newCustomer() {
    const n = window.prompt("Customer name?", "Karim");
    if (!n) return;
    setName(n); setKey("c" + Date.now()); setMsgs([]);
  }

  return (
    <div className="phone">
      <div className="phone-head">
        <small>Customer simulator</small>
        <b>📱 {name}</b>
        <button className="ghost small" onClick={newCustomer}>New customer</button>
      </div>
      <div className="phone-body">
        {msgs.length === 0 && <p className="muted center">Message the page like a real customer 👋<br /><small>Try: "panjabi lagbe L size"</small></p>}
        {msgs.map((m, i) => (
          <div key={i} className={`bubble ${m.sender === "customer" ? "me" : "them"}`}>
            {m.image && <div className="msg-image">{m.image}</div>}
            {m.sender !== "customer" || !m.image ? m.text : null}
          </div>
        ))}
        <div ref={end} />
      </div>
      {showPhotos && (
        <div className="photo-pick">
          <small>Send a product photo/screenshot:</small>
          <div>{products.map((p) => <button key={p.id} type="button" onClick={() => send(null, p.image)} title={p.name}>{p.image}</button>)}</div>
        </div>
      )}
      <form className="composer" onSubmit={send}>
        <button type="button" className="ghost icon" onClick={() => setShowPhotos(!showPhotos)} title="Send photo">📷</button>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" />
        <button className="primary icon">➤</button>
      </form>
    </div>
  );
}
