// Dashboard stats, insights, activity, settings, integrations test, automation, reset
const { db, now, DAY, saveSettings, publicSettings, SECRET_KEYS, resetShop, logActivity } = require("../db");
const { HttpError } = require("../lib/router");
const { auth } = require("../lib/auth");
const llm = require("../services/llm");
const meta = require("../services/meta");
const automation = require("../services/automation");
const { STATUSES } = require("../services/orders");

function stats(shop, days) {
  const id = shop.id, s = shop.settings;
  const one = (sql, ...a) => db.prepare(sql).get(id, ...a);
  const since = now() - days * DAY;
  const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
  const botMsgs = one("SELECT COUNT(*) n FROM messages WHERE shop_id = ? AND sender = 'bot'").n;
  const repliedComments = one("SELECT COUNT(*) n FROM comments WHERE shop_id = ? AND action != 'ignored'").n;
  const minutes = (botMsgs + repliedComments) * s.minutesPerReply;
  const valid = "status NOT IN ('Returned','Cancelled')";

  const chart = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const from = d.getTime(), to = from + DAY;
    const row = db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN ${valid} THEN total ELSE 0 END),0) rev
      FROM orders WHERE shop_id = ? AND created_at >= ? AND created_at < ?`).get(id, from, to);
    chart.push({ date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), orders: row.n, revenue: row.rev });
  }

  return {
    orders: one("SELECT COUNT(*) n FROM orders WHERE shop_id = ?").n,
    todayOrders: one("SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND created_at >= ?", startToday.getTime()).n,
    revenue: one(`SELECT COALESCE(SUM(total),0) n FROM orders WHERE shop_id = ? AND ${valid} AND created_at >= ?`, since).n,
    returned: one("SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND status = 'Returned'").n,
    returnRate: (() => { const t = one("SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND status IN ('Delivered','Returned')").n; return t ? Math.round(100 * one("SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND status = 'Returned'").n / t) : 0; })(),
    risky: one("SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND fraud_level = 'high'").n,
    chats: one("SELECT COUNT(*) n FROM customers WHERE shop_id = ?").n,
    handovers: one("SELECT COUNT(*) n FROM customers WHERE shop_id = ? AND bot_paused = 1").n,
    needsHuman: one(`SELECT COUNT(*) n FROM customers WHERE shop_id = ? AND tags LIKE '%Needs human%'`).n,
    leads: one("SELECT COUNT(*) n FROM comments WHERE shop_id = ? AND action = 'replied'").n,
    hiddenComments: one("SELECT COUNT(*) n FROM comments WHERE shop_id = ? AND action = 'hidden'").n,
    adComments: one("SELECT COUNT(*) n FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.shop_id = ? AND p.sponsored = 1").n,
    botMessages: botMsgs + repliedComments,
    minutesSaved: Math.round(minutes),
    moneySaved: Math.round((minutes / 60) * (s.moderatorSalary / 208)),
    avgRating: one("SELECT ROUND(AVG(rating),1) n FROM orders WHERE shop_id = ? AND rating IS NOT NULL").n,
    followups: one("SELECT COUNT(*) n FROM activity WHERE shop_id = ? AND type = 'followup'").n,
    lowStock: db.prepare("SELECT name, stock FROM products WHERE shop_id = ? AND stock <= 5 ORDER BY stock").all(id),
    pendingAdvance: one("SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND fraud_level='high' AND advance_paid=0 AND status IN ('Pending','Confirmed','Packed')").n,
    byStatus: STATUSES.map((st) => ({ status: st, count: db.prepare("SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND status = ?").get(id, st).n })),
    topProducts: db.prepare(`SELECT product, SUM(qty) qty, SUM(total) revenue FROM orders WHERE shop_id = ? AND ${valid} GROUP BY product ORDER BY qty DESC LIMIT 5`).all(id),
    chart,
    mode: { ai: llm.enabled(s) ? s.llmProvider : null, facebook: meta.connected(s), courier: s.courierProvider === "steadfast" && !!s.steadfastApiKey },
  };
}

module.exports = (r) => {
  r.get("/api/stats", auth, (req) => stats(req.shop, Math.min(90, Number(req.query.days) || 7)));

  r.get("/api/activity", auth, (req) =>
    db.prepare("SELECT * FROM activity WHERE shop_id = ? ORDER BY id DESC LIMIT ?").all(req.shop.id, Number(req.query.limit) || 30));

  r.get("/api/settings", auth, (req) => ({ shopName: req.shop.name, settings: publicSettings(req.shop.settings) }));

  r.put("/api/settings", auth, (req) => {
    const { shopName, settings = {} } = req.body;
    const next = { ...req.shop.settings };
    for (const [k, v] of Object.entries(settings)) {
      if (!(k in next)) continue;
      if (SECRET_KEYS.includes(k) && typeof v === "string" && v.startsWith("••••")) continue; // unchanged secret
      next[k] = typeof next[k] === "number" ? Number(v) : typeof next[k] === "boolean" ? !!v : String(v).trim();
    }
    saveSettings(req.shop.id, next);
    if (shopName) db.prepare("UPDATE shops SET name = ? WHERE id = ?").run(shopName, req.shop.id);
    db.prepare("UPDATE shops SET page_id = ? WHERE id = ?").run(next.metaPageId || null, req.shop.id);
    logActivity(req.shop.id, "settings", "Settings updated");
    return { shopName: shopName || req.shop.name, settings: publicSettings(next) };
  });

  r.post("/api/settings/test/:what", auth, async (req) => {
    const s = req.shop.settings;
    try {
      if (req.params.what === "ai") {
        if (!llm.enabled(s)) throw new Error("Choose a provider and add an API key first");
        await llm.test(s);
        return { ok: true, message: `${s.llmProvider} AI is working ✅` };
      }
      if (req.params.what === "facebook") {
        if (!meta.connected(s)) throw new Error("Add Page ID and Page Access Token first");
        const page = await meta.testConnection(s);
        return { ok: true, message: `Connected to Facebook Page "${page.name}" ✅` };
      }
    } catch (e) {
      throw new HttpError(400, e.message);
    }
    throw new HttpError(400, "Unknown test");
  });

  r.post("/api/automation/run", auth, async (req) => automation.runForShop(req.shop.id, true));

  r.post("/api/reset", auth, (req) => { resetShop(req.shop.id); return { ok: true }; });
};
