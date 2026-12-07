const { db, now, seedShop, getShop, DEFAULT_SETTINGS } = require("../db");
const { HttpError } = require("../lib/router");
const { hashPassword, checkPassword, createSession, auth } = require("../lib/auth");

module.exports = (r) => {
  r.post("/api/auth/signup", (req) => {
    const { shopName, name, email, password, sampleData = true } = req.body;
    if (!shopName || !name || !email || !password) throw new HttpError(400, "All fields are required");
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, "Enter a valid email");
    if (password.length < 4) throw new HttpError(400, "Password must be at least 4 characters");
    if (db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase())) throw new HttpError(409, "This email already has an account");
    const shopId = Number(db.prepare("INSERT INTO shops (name, settings, created_at) VALUES (?, ?, ?)").run(shopName, JSON.stringify(DEFAULT_SETTINGS), now()).lastInsertRowid);
    const userId = Number(db.prepare("INSERT INTO users (shop_id, name, email, password_hash, created_at) VALUES (?,?,?,?,?)")
      .run(shopId, name, email.toLowerCase(), hashPassword(password), now()).lastInsertRowid);
    if (sampleData) seedShop(shopId);
    return { token: createSession(userId), user: { name, email }, shop: { id: shopId, name: shopName } };
  });

  r.post("/api/auth/login", (req) => {
    const { email = "", password = "" } = req.body;
    const u = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase());
    if (!u || !checkPassword(password, u.password_hash)) throw new HttpError(401, "Wrong email or password");
    const shop = getShop(u.shop_id);
    return { token: createSession(u.id), user: { name: u.name, email: u.email }, shop: { id: shop.id, name: shop.name } };
  });

  r.get("/api/auth/me", auth, (req) => ({ user: req.user, shop: { id: req.shop.id, name: req.shop.name } }));

  r.post("/api/auth/logout", auth, (req) => {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(req.token);
    return { ok: true };
  });
};
