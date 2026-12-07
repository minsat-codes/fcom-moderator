// ModBot backend – Node.js + SQLite, no npm packages needed.
const http = require("http");
const { PORT } = require("./lib/env");
const { Router } = require("./lib/router");
const { db, now, seedShop, DEFAULT_SETTINGS } = require("./db");
const { hashPassword } = require("./lib/auth");
const automation = require("./services/automation");

// First run: create the demo shop + login
if (!db.prepare("SELECT COUNT(*) n FROM shops").get().n) {
  const shopId = Number(db.prepare("INSERT INTO shops (name, settings, created_at) VALUES (?, ?, ?)")
    .run("Deshi Fashion House", JSON.stringify(DEFAULT_SETTINGS), now()).lastInsertRowid);
  db.prepare("INSERT INTO users (shop_id, name, email, password_hash, created_at) VALUES (?,?,?,?,?)")
    .run(shopId, "Demo Seller", "demo@modbot.com", hashPassword("1234"), now());
  seedShop(shopId);
  console.log("Created demo shop → login: demo@modbot.com / 1234");
}

const router = new Router();
router.get("/", (req, res) => res.text(200, "ModBot API is running. Open the frontend at http://localhost:5173"));
router.get("/api/health", () => ({ ok: true, time: new Date().toISOString() }));
require("./routes/auth")(router);
require("./routes/shop")(router);
require("./routes/catalog")(router);
require("./routes/inbox")(router);
require("./routes/posts")(router);
require("./routes/orders")(router);
require("./routes/webhook")(router);

http.createServer((req, res) => router.handle(req, res)).listen(PORT, () => {
  console.log(`ModBot server running on http://localhost:${PORT}`);
  automation.start();
});
