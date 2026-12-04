// Demo backend: plain Node (no packages needed). Will move to Express + MongoDB next.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { PRODUCTS, reply, fraudCheck } = require("./bot");

const PORT = 5000;
const DB_FILE = path.join(__dirname, "db.json");
let db = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE)) : { chats: {}, orders: [] };
const save = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));

function send(res, code, data) {
  res.writeHead(code, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(data));
}
const body = (req) => new Promise((ok) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => ok(d ? JSON.parse(d) : {})); });

http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const url = req.url.split("?")[0];

  if (req.method === "GET" && url === "/api/products") return send(res, 200, PRODUCTS);
  if (req.method === "GET" && url === "/api/orders") return send(res, 200, db.orders.slice().reverse());
  if (req.method === "GET" && url === "/api/stats") {
    const o = db.orders;
    return send(res, 200, {
      orders: o.length,
      revenue: o.reduce((a, x) => a + x.total, 0),
      risky: o.filter((x) => x.fraud.level === "high").length,
      chats: Object.keys(db.chats).length,
      handovers: Object.values(db.chats).filter((c) => c.state.handover).length,
    });
  }

  // Customer sends a message (simulates Messenger webhook)
  if (req.method === "POST" && url === "/api/chat") {
    const { customerId = "demo", text = "" } = await body(req);
    const chat = (db.chats[customerId] ||= { state: {}, messages: [] });
    chat.messages.push({ from: "customer", text, at: Date.now() });
    const r = reply(text, chat.state);
    chat.state = r.s;
    let order = null, msg = r.msg;
    if (r.confirm) {
      const s = chat.state;
      order = {
        id: "ORD-" + (1000 + db.orders.length + 1),
        customerId, name: s.name, phone: s.phone, address: s.address,
        product: s.product, size: s.size || "-", qty: s.qty, total: s.total,
        status: "pending", createdAt: new Date().toISOString(),
      };
      order.fraud = fraudCheck(order);
      db.orders.push(order);
      msg = order.fraud.level === "high"
        ? `Order ${order.id} received. Delivery charge ৳${s.delivery} advance bKash korle order confirm hobe 🙏`
        : `Dhonnobad! Order ${order.id} confirmed ✅ 2-3 diner moddhe delivery.`;
      chat.state = {};
    }
    chat.messages.push({ from: "bot", text: msg, at: Date.now() });
    save();
    return send(res, 200, { reply: msg, order });
  }

  // Owner books courier (mock Steadfast)
  const m = url.match(/^\/api\/orders\/(ORD-\d+)\/book$/);
  if (req.method === "POST" && m) {
    const o = db.orders.find((x) => x.id === m[1]);
    if (!o) return send(res, 404, { error: "not found" });
    o.status = "booked";
    o.tracking = "SF" + Math.floor(10000000 + Math.random() * 89999999);
    save();
    return send(res, 200, o);
  }

  if (req.method === "POST" && url === "/api/reset") { db = { chats: {}, orders: [] }; save(); return send(res, 200, { ok: true }); }
  send(res, 404, { error: "route not found" });
}).listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
