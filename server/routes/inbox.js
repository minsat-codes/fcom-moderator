// Inbox: chats, owner replies, takeover, tags, customer simulator
const { db, customerRow, orderRow, logActivity } = require("../db");
const { HttpError } = require("../lib/router");
const { auth } = require("../lib/auth");
const conv = require("../services/conversation");

const WINDOW = 24 * 3600 * 1000;

function getCustomer(shopId, id) {
  const c = customerRow(db.prepare("SELECT * FROM customers WHERE id = ? AND shop_id = ?").get(id, shopId));
  if (!c) throw new HttpError(404, "Chat not found");
  return c;
}

module.exports = (r) => {
  r.get("/api/chats", auth, (req) => {
    const rows = db.prepare("SELECT * FROM customers WHERE shop_id = ? ORDER BY updated_at DESC").all(req.shop.id).map(customerRow);
    const last = db.prepare("SELECT sender, text, created_at FROM messages WHERE customer_id = ? ORDER BY id DESC LIMIT 1");
    const f = req.query.filter;
    return rows
      .filter((c) => !f || f === "all" || (f === "human" ? c.bot_paused || c.tags.includes("Needs human") : c.tags.includes(f)))
      .map((c) => ({ id: c.id, name: c.name, channel: c.channel, tags: c.tags, botPaused: c.bot_paused, simulated: c.psid.startsWith("sim-"), last: last.get(c.id) }));
  });

  r.get("/api/chats/:id", auth, (req) => {
    const c = getCustomer(req.shop.id, req.params.id);
    const messages = db.prepare("SELECT * FROM messages WHERE customer_id = ? ORDER BY id").all(c.id);
    const orders = db.prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC").all(c.id).map(orderRow);
    const windowOpen = !!c.last_customer_msg_at && Date.now() - c.last_customer_msg_at < WINDOW;
    return { ...c, messages, orders, windowOpen };
  });

  r.post("/api/chats/:id/reply", auth, async (req) => {
    const c = getCustomer(req.shop.id, req.params.id);
    const text = String(req.body.text || "").trim();
    if (!text) throw new HttpError(400, "Message is empty");
    if (!c.psid.startsWith("sim-") && (!c.last_customer_msg_at || Date.now() - c.last_customer_msg_at > WINDOW))
      throw new HttpError(400, "Meta's 24-hour window has closed. You can reply after the customer messages again.");
    await conv.sendToCustomer(req.shop, c, "owner", text);
    return { ok: true };
  });

  r.post("/api/chats/:id/toggle-bot", auth, (req) => {
    const c = getCustomer(req.shop.id, req.params.id);
    c.bot_paused = !c.bot_paused;
    if (!c.bot_paused) c.tags = c.tags.filter((t) => t !== "Needs human");
    conv.saveCustomer(c);
    logActivity(req.shop.id, "handover", `${c.name}: bot ${c.bot_paused ? "paused (human mode)" : "resumed"}`);
    return { botPaused: c.bot_paused, tags: c.tags };
  });

  r.post("/api/chats/:id/tags", auth, (req) => {
    const c = getCustomer(req.shop.id, req.params.id);
    c.tags = Array.isArray(req.body.tags) ? req.body.tags : [];
    conv.saveCustomer(c);
    return { tags: c.tags };
  });

  // Customer simulator (demo without a real Facebook page)
  r.post("/api/simulate/message", auth, async (req) => {
    const { customerKey, name = "Customer", text = "", image = null } = req.body;
    if (!customerKey) throw new HttpError(400, "customerKey is required");
    if (!text.trim() && !image) throw new HttpError(400, "Empty message");
    return conv.handleCustomerMessage(req.shop, { psid: "sim-" + customerKey, name, channel: "messenger", text: text.trim(), image });
  });

  // Messages the simulated customer sees (bot + owner replies)
  r.get("/api/simulate/:key", auth, (req) => {
    const c = db.prepare("SELECT id FROM customers WHERE shop_id = ? AND psid = ?").get(req.shop.id, "sim-" + req.params.key);
    if (!c) return [];
    return db.prepare("SELECT sender, text, image, created_at FROM messages WHERE customer_id = ? AND sender != 'system' ORDER BY id").all(c.id);
  });
};
