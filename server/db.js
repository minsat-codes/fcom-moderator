// Database: SQLite built into Node (node:sqlite) – real SQL, no install needed.
// Every table has shop_id so many sellers can use one ModBot server.
process.removeAllListeners("warning"); // hide "SQLite is experimental" warning on older Node
const { DatabaseSync } = require("node:sqlite");
const { DB_FILE } = require("./lib/env");

const db = new DatabaseSync(DB_FILE);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS shops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  page_id TEXT,
  settings TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  sizes TEXT NOT NULL DEFAULT '[]',
  keywords TEXT NOT NULL DEFAULT '[]',
  image TEXT,
  description TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  psid TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'messenger',
  name TEXT NOT NULL,
  phone TEXT,
  tags TEXT NOT NULL DEFAULT '["New"]',
  bot_paused INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT '{}',
  source_post_id INTEGER,
  last_customer_msg_at INTEGER,
  followup_sent INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (shop_id, psid)
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  sender TEXT NOT NULL,          -- customer | bot | owner | system
  text TEXT NOT NULL,
  image TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  name TEXT, phone TEXT, address TEXT,
  product_id INTEGER, product TEXT, size TEXT, qty INTEGER,
  unit_price INTEGER, delivery INTEGER, total INTEGER,
  status TEXT NOT NULL DEFAULT 'Pending',
  fraud_score INTEGER NOT NULL DEFAULT 0,
  fraud_level TEXT NOT NULL DEFAULT 'low',
  fraud_reasons TEXT NOT NULL DEFAULT '[]',
  advance_paid INTEGER NOT NULL DEFAULT 0,
  courier TEXT, tracking TEXT, consignment_id TEXT,
  source_post_id INTEGER,
  rating INTEGER,
  review_requested INTEGER NOT NULL DEFAULT 0,
  history TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  image TEXT,
  sponsored INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',   -- published | scheduled | failed
  scheduled_at INTEGER,
  published_at INTEGER,
  fb_post_id TEXT,
  error TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  post_id INTEGER REFERENCES posts(id) ON DELETE CASCADE,
  fb_comment_id TEXT,
  author TEXT NOT NULL,
  author_psid TEXT,
  text TEXT NOT NULL,
  action TEXT NOT NULL,          -- replied | hidden | ignored
  reason TEXT,
  public_reply TEXT,
  customer_id INTEGER,
  created_at INTEGER NOT NULL
);
-- Shared fraud network: every shop's reports protect every other shop
CREATE TABLE IF NOT EXISTS blacklist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER,               -- which shop reported it (NULL = network seed)
  phone TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS quick_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_msg_customer ON messages(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_shop ON orders(shop_id, created_at);
CREATE INDEX IF NOT EXISTS idx_blacklist_phone ON blacklist(phone);
`);

const DEFAULT_SETTINGS = {
  botEnabled: true,
  greeting: "Assalamu alaikum! 😊 Ki product dekhte chan?",
  deliveryInside: 70,
  deliveryOutside: 130,
  insideKeywords: "dhaka,ঢাকা",
  bkashNumber: "01XXXXXXXXX",
  advanceForRisk: true,
  highRiskScore: 50,
  moderatorSalary: 12000,
  minutesPerReply: 1.5,
  followupEnabled: true,
  followupAfterMinutes: 60,
  reviewRequestEnabled: true,
  hideSpam: true,
  hideNegative: true,
  commentReply: "Inbox e details dewa holo ✅ Please check your messages 😊",
  // Integrations (empty = demo mode)
  llmProvider: "none",            // none | gemini | openai
  llmApiKey: "",
  llmModel: "",
  metaPageId: "",
  metaPageToken: "",
  courierProvider: "mock",        // mock | steadfast
  steadfastApiKey: "",
  steadfastSecretKey: "",
};
const SECRET_KEYS = ["llmApiKey", "metaPageToken", "steadfastApiKey", "steadfastSecretKey"];

// ---------- helpers ----------
const now = () => Date.now();
const J = (s, fallback) => { try { return JSON.parse(s); } catch { return fallback; } };

function getShop(id) {
  const s = db.prepare("SELECT * FROM shops WHERE id = ?").get(id);
  if (!s) return null;
  return { ...s, settings: { ...DEFAULT_SETTINGS, ...J(s.settings, {}) } };
}
function saveSettings(shopId, settings) {
  db.prepare("UPDATE shops SET settings = ? WHERE id = ?").run(JSON.stringify(settings), shopId);
}
function publicSettings(settings) {
  const out = { ...settings };
  for (const k of SECRET_KEYS) out[k] = settings[k] ? "••••" + String(settings[k]).slice(-4) : "";
  return out;
}

function productRow(p) {
  return p && { ...p, sizes: J(p.sizes, []), keywords: J(p.keywords, []) };
}
function products(shopId) {
  return db.prepare("SELECT * FROM products WHERE shop_id = ? ORDER BY id").all(shopId).map(productRow);
}
function customerRow(c) {
  return c && { ...c, tags: J(c.tags, []), state: J(c.state, {}), bot_paused: !!c.bot_paused };
}
function orderRow(o) {
  return o && { ...o, fraud_reasons: J(o.fraud_reasons, []), history: J(o.history, []), advance_paid: !!o.advance_paid };
}
function logActivity(shopId, type, text) {
  db.prepare("INSERT INTO activity (shop_id, type, text, created_at) VALUES (?, ?, ?, ?)").run(shopId, type, text, now());
}

// ---------- demo seed for a shop ----------
const DAY = 86400000;
function seedShop(shopId) {
  const t = now();
  const P = db.prepare("INSERT INTO products (shop_id, name, price, stock, sizes, keywords, image, description, created_at) VALUES (?,?,?,?,?,?,?,?,?)");
  P.run(shopId, "Panjabi", 1200, 15, '["S","M","L","XL"]', '["panjabi","punjabi","পাঞ্জাবি"]', "👔", "Premium cotton Eid panjabi", t);
  P.run(shopId, "T-Shirt", 450, 40, '["S","M","L","XL","XXL"]', '["tshirt","t-shirt","t shirt","গেঞ্জি"]', "👕", "Soft cotton round-neck tee", t);
  P.run(shopId, "Hoodie", 950, 3, "[]", '["hoodie","hudi"]', "🧥", "Winter fleece hoodie, free size", t);
  P.run(shopId, "Saree", 2500, 6, "[]", '["saree","sari","shari","শাড়ি"]', "🥻", "Handloom cotton saree", t);

  const POST = db.prepare("INSERT INTO posts (shop_id, text, image, sponsored, status, scheduled_at, published_at, created_at) VALUES (?,?,?,?,?,?,?,?)");
  POST.run(shopId, "🔥 New Eid Panjabi collection! Premium cotton, all sizes available. Price jante comment korun 👇", "👔", 1, "published", null, t - DAY, t - DAY);
  POST.run(shopId, "Winter Hoodie restock! Limited stock 🧥", "🧥", 0, "published", null, t - 2 * DAY, t - 2 * DAY);
  POST.run(shopId, "Handloom saree collection coming this Friday 🥻", "🥻", 0, "scheduled", t + 3 * DAY, null, t);

  const Q = db.prepare("INSERT INTO quick_replies (shop_id, title, text) VALUES (?,?,?)");
  Q.run(shopId, "Delivery time", "Dhaka er moddhe 1-2 din, Dhaka er baire 2-3 din lage 🚚");
  Q.run(shopId, "Payment", "Cash on delivery available. Advance korte chaile bKash o kora jabe ✅");
  Q.run(shopId, "Exchange", "Size na mille 3 diner moddhe exchange kora jabe 🙂");

  // Network blacklist seed (reported by "other shops")
  const has = db.prepare("SELECT COUNT(*) c FROM blacklist WHERE shop_id IS NULL").get().c;
  if (!has) {
    const B = db.prepare("INSERT INTO blacklist (shop_id, phone, reason, created_at) VALUES (NULL, ?, ?, ?)");
    for (let i = 0; i < 3; i++) B.run("01711111111", "Refused COD parcel", t - (i + 5) * DAY);
    for (let i = 0; i < 2; i++) B.run("01822222222", "Fake address", t - (i + 3) * DAY);
  }

  // Past orders so the sales chart is not empty
  const past = [
    [6, "Nusrat Jahan", "01911000001", "Dhanmondi 27, Dhaka", 1, "Panjabi", "M", 1, 1200, 70, "Delivered", 5],
    [5, "Tanvir Hasan", "01911000002", "Halishahar, Chattogram", 2, "T-Shirt", "L", 3, 450, 130, "Delivered", 4],
    [4, "Mim Akter", "01911000003", "Mirpur 2, Dhaka", 4, "Saree", "-", 1, 2500, 70, "Delivered", 5],
    [3, "Sabbir Rahman", "01911000004", "Sylhet Sadar", 1, "Panjabi", "XL", 2, 1200, 130, "Returned", null],
    [2, "Farhana Islam", "01911000005", "Uttara 7, Dhaka", 3, "Hoodie", "-", 1, 950, 70, "Delivered", 4],
    [1, "Arif Chowdhury", "01911000006", "Khulshi, Chattogram", 2, "T-Shirt", "M", 2, 450, 130, "Shipped", null],
  ];
  const O = db.prepare(`INSERT INTO orders (shop_id, code, name, phone, address, product_id, product, size, qty, unit_price, delivery, total,
    status, fraud_score, fraud_level, fraud_reasons, courier, tracking, rating, review_requested, history, source_post_id, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const firstProduct = db.prepare("SELECT id FROM products WHERE shop_id = ? ORDER BY id LIMIT 1").get(shopId).id;
  const firstPost = db.prepare("SELECT id FROM posts WHERE shop_id = ? ORDER BY id LIMIT 1").get(shopId).id;
  past.forEach(([d, name, phone, addr, pIdx, prod, size, qty, price, del, status, rating], i) => {
    const at = t - d * DAY;
    O.run(shopId, "ORD-" + (1001 + i), name, phone, addr, firstProduct + pIdx - 1, prod, size, qty, price, del, price * qty + del,
      status, 0, "low", "[]", "Steadfast", "SF" + (40000000 + i * 1371), rating, rating ? 1 : 0,
      JSON.stringify([{ status: "Pending", at }, { status, at: at + DAY / 2 }]), prod === "Panjabi" ? firstPost : null, at, at + DAY / 2);
  });
  logActivity(shopId, "system", "Demo data loaded");
}

function resetShop(shopId) {
  for (const t of ["messages", "comments", "orders", "customers", "posts", "products", "quick_replies", "activity"])
    db.prepare(`DELETE FROM ${t} WHERE shop_id = ?`).run(shopId);
  db.prepare("DELETE FROM blacklist WHERE shop_id = ?").run(shopId);
  seedShop(shopId);
}

module.exports = {
  db, now, J, DAY, DEFAULT_SETTINGS, SECRET_KEYS,
  getShop, saveSettings, publicSettings, products, productRow, customerRow, orderRow,
  logActivity, seedShop, resetShop,
};
