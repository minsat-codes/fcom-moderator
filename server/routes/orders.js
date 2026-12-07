// Orders, courier, invoices, shared fraud blacklist
const { db, now, orderRow, logActivity } = require("../db");
const { HttpError } = require("../lib/router");
const { auth } = require("../lib/auth");
const orders = require("../services/orders");
const fraud = require("../services/fraud");
const invoice = require("../services/invoice");
const { PHONE_RE } = require("../services/nlu");

module.exports = (r) => {
  r.get("/api/orders", auth, (req) => {
    const q = (req.query.q || "").trim();
    let rows = db.prepare("SELECT * FROM orders WHERE shop_id = ? ORDER BY id DESC").all(req.shop.id).map(orderRow);
    if (q) rows = rows.filter((o) => [o.code, o.name, o.phone, o.product, o.tracking].join(" ").toLowerCase().includes(q.toLowerCase()));
    return rows;
  });

  r.get("/api/orders/:id", auth, (req) => orders.get(req.shop.id, req.params.id));
  r.post("/api/orders/:id/status", auth, (req) => orders.setStatus(req.shop, req.params.id, req.body.status, req.user.name));
  r.post("/api/orders/:id/book", auth, (req) => orders.book(req.shop, req.params.id));
  r.post("/api/orders/:id/advance", auth, (req) => orders.markAdvance(req.shop, req.params.id));

  // Printable invoice + label (token in the URL so it can open in a new tab)
  r.get("/api/orders/:id/invoice", auth, (req, res) => res.html(200, invoice.render(req.shop, orders.get(req.shop.id, req.params.id))));

  // ----- Shared fraud network -----
  r.get("/api/blacklist", auth, (req) => {
    const rows = db.prepare("SELECT * FROM blacklist ORDER BY created_at DESC").all();
    const byPhone = {};
    for (const b of rows) {
      const e = (byPhone[b.phone] ||= { phone: b.phone, reports: 0, reasons: [], mine: [], last: b.created_at, shops: new Set() });
      e.reports++; e.shops.add(b.shop_id ?? "network");
      if (e.reasons.length < 3 && !e.reasons.includes(b.reason)) e.reasons.push(b.reason);
      if (b.shop_id === req.shop.id) e.mine.push(b.id);
    }
    return Object.values(byPhone).map(({ shops, ...e }) => ({ ...e, shops: shops.size })).sort((a, b) => b.reports - a.reports);
  });

  r.get("/api/blacklist/check/:phone", auth, (req) => ({ phone: req.params.phone, reports: fraud.phoneReports(req.params.phone) }));

  r.post("/api/blacklist", auth, (req) => {
    const m = String(req.body.phone || "").match(PHONE_RE);
    if (!m) throw new HttpError(400, "Enter a valid Bangladeshi number (01XXXXXXXXX)");
    const reason = String(req.body.reason || "Reported by seller").slice(0, 120);
    db.prepare("INSERT INTO blacklist (shop_id, phone, reason, created_at) VALUES (?,?,?,?)").run(req.shop.id, m[1], reason, now());
    logActivity(req.shop.id, "fraud", `Reported ${m[1]} to the fraud network: ${reason}`);
    return { ok: true };
  });

  r.delete("/api/blacklist/:phone", auth, (req) => {
    db.prepare("DELETE FROM blacklist WHERE phone = ? AND shop_id = ?").run(req.params.phone, req.shop.id);
    return { ok: true };
  });
};
