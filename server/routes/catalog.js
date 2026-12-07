// Products + quick replies
const { db, now, products, productRow } = require("../db");
const { HttpError } = require("../lib/router");
const { auth } = require("../lib/auth");

const list = (v) => (Array.isArray(v) ? v : String(v || "").split(",")).map((x) => String(x).trim()).filter(Boolean);

module.exports = (r) => {
  r.get("/api/products", auth, (req) => products(req.shop.id));

  r.post("/api/products", auth, (req) => {
    const b = req.body;
    if (!b.name || !(Number(b.price) > 0)) throw new HttpError(400, "Name and a price above 0 are required");
    const info = db.prepare("INSERT INTO products (shop_id, name, price, stock, sizes, keywords, image, description, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(req.shop.id, b.name.trim(), Number(b.price), Number(b.stock || 0), JSON.stringify(list(b.sizes).map((x) => x.toUpperCase())),
        JSON.stringify([b.name.toLowerCase().trim(), ...list(b.keywords).map((x) => x.toLowerCase())]), b.image || "🛍️", b.description || "", now());
    return productRow(db.prepare("SELECT * FROM products WHERE id = ?").get(info.lastInsertRowid));
  });

  r.put("/api/products/:id", auth, (req) => {
    const p = db.prepare("SELECT * FROM products WHERE id = ? AND shop_id = ?").get(req.params.id, req.shop.id);
    if (!p) throw new HttpError(404, "Product not found");
    const b = req.body;
    const next = {
      name: b.name ?? p.name, price: b.price !== undefined ? Number(b.price) : p.price,
      stock: b.stock !== undefined ? Math.max(0, Number(b.stock)) : p.stock,
      sizes: b.sizes !== undefined ? JSON.stringify(list(b.sizes).map((x) => x.toUpperCase())) : p.sizes,
      keywords: b.keywords !== undefined ? JSON.stringify(list(b.keywords).map((x) => x.toLowerCase())) : p.keywords,
      image: b.image ?? p.image, description: b.description ?? p.description,
    };
    db.prepare("UPDATE products SET name=?, price=?, stock=?, sizes=?, keywords=?, image=?, description=? WHERE id=?")
      .run(next.name, next.price, next.stock, next.sizes, next.keywords, next.image, next.description, p.id);
    return productRow(db.prepare("SELECT * FROM products WHERE id = ?").get(p.id));
  });

  r.delete("/api/products/:id", auth, (req) => {
    db.prepare("DELETE FROM products WHERE id = ? AND shop_id = ?").run(req.params.id, req.shop.id);
    return { ok: true };
  });

  r.get("/api/quick-replies", auth, (req) => db.prepare("SELECT * FROM quick_replies WHERE shop_id = ? ORDER BY id").all(req.shop.id));
  r.post("/api/quick-replies", auth, (req) => {
    const { title, text } = req.body;
    if (!title || !text) throw new HttpError(400, "Title and text are required");
    const info = db.prepare("INSERT INTO quick_replies (shop_id, title, text) VALUES (?,?,?)").run(req.shop.id, title, text);
    return db.prepare("SELECT * FROM quick_replies WHERE id = ?").get(info.lastInsertRowid);
  });
  r.delete("/api/quick-replies/:id", auth, (req) => {
    db.prepare("DELETE FROM quick_replies WHERE id = ? AND shop_id = ?").run(req.params.id, req.shop.id);
    return { ok: true };
  });
};
