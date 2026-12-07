// Order status changes, courier booking, customer notifications.
const { db, now, orderRow, customerRow, logActivity } = require("../db");
const { HttpError } = require("../lib/router");
const courier = require("./courier");
const conv = require("./conversation");

const STATUSES = ["Pending", "Confirmed", "Packed", "Shipped", "Delivered", "Returned", "Cancelled"];

function get(shopId, id) {
  const o = orderRow(db.prepare("SELECT * FROM orders WHERE shop_id = ? AND id = ?").get(shopId, id));
  if (!o) throw new HttpError(404, "Order not found");
  return o;
}

function customerOf(order) {
  return order.customer_id ? customerRow(db.prepare("SELECT * FROM customers WHERE id = ?").get(order.customer_id)) : null;
}

async function setStatus(shop, id, status, by = "Owner") {
  if (!STATUSES.includes(status)) throw new HttpError(400, "Unknown status");
  const o = get(shop.id, id);
  if (o.status === status) return o;
  if (["Delivered", "Returned", "Cancelled"].includes(o.status)) throw new HttpError(400, `Order is already ${o.status}`);
  const history = [...o.history, { status, at: now(), by }];
  db.prepare("UPDATE orders SET status = ?, history = ?, updated_at = ? WHERE id = ?").run(status, JSON.stringify(history), now(), id);

  const c = customerOf(o);
  if (status === "Returned") {
    // Report to the shared fraud network
    db.prepare("INSERT INTO blacklist (shop_id, phone, reason, created_at) VALUES (?,?,?,?)").run(shop.id, o.phone, `Returned COD parcel (${o.code})`, now());
    if (c && !c.tags.includes("Risky")) { c.tags.push("Risky"); conv.saveCustomer(c); }
  }
  if (status === "Cancelled" || status === "Returned") {
    db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?").run(o.qty, o.product_id); // stock back
  }
  if (c && status === "Confirmed") await conv.sendToCustomer(shop, c, "bot", `Apnar order ${o.code} confirm kora holo ✅ Packing cholche 📦`, "POST_PURCHASE_UPDATE");
  if (c && status === "Cancelled") await conv.sendToCustomer(shop, c, "bot", `Apnar order ${o.code} cancel kora hoyeche.`, "POST_PURCHASE_UPDATE");
  logActivity(shop.id, "order", `${o.code} → ${status} (by ${by})`);
  return get(shop.id, id);
}

async function book(shop, id) {
  const o = get(shop.id, id);
  if (!["Confirmed", "Packed"].includes(o.status)) throw new HttpError(400, "Only Confirmed or Packed orders can be booked");
  if (o.fraud_level === "high" && shop.settings.advanceForRisk && !o.advance_paid)
    throw new HttpError(400, "High-risk order: mark the advance as received first");
  const r = await courier.book(shop.settings, o);
  const history = [...o.history, { status: "Shipped", at: now(), by: r.courier }];
  db.prepare("UPDATE orders SET status='Shipped', courier=?, tracking=?, consignment_id=?, history=?, updated_at=? WHERE id=?")
    .run(r.courier, r.tracking, r.consignment_id, JSON.stringify(history), now(), id);
  const c = customerOf(o);
  if (c) await conv.sendToCustomer(shop, c, "bot", `Apnar order ${o.code} courier e deya hoyeche 🚚\nCourier: ${r.courier}\nTracking: ${r.tracking}`, "POST_PURCHASE_UPDATE");
  logActivity(shop.id, "courier", `${o.code} booked with ${r.courier} – ${r.tracking}`);
  return get(shop.id, id);
}

function markAdvance(shop, id) {
  const o = get(shop.id, id);
  db.prepare("UPDATE orders SET advance_paid = 1, updated_at = ? WHERE id = ?").run(now(), id);
  const c = customerOf(o);
  if (c) { c.tags = c.tags.filter((t) => t !== "Needs human"); conv.saveCustomer(c); }
  logActivity(shop.id, "payment", `Advance received for ${o.code}`);
  return get(shop.id, id);
}

module.exports = { STATUSES, get, setStatus, book, markAdvance };
