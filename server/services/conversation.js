// The AI moderator conversation: understands the customer, collects order details, creates orders.
const { db, now, J, products: listProducts, customerRow, orderRow, logActivity } = require("../db");
const nlu = require("./nlu");
const llm = require("./llm");
const fraud = require("./fraud");
const meta = require("./meta");

// ---------- customers & messages ----------
function getOrCreateCustomer(shopId, { psid, name, channel = "messenger", sourcePostId = null }) {
  let c = db.prepare("SELECT * FROM customers WHERE shop_id = ? AND psid = ?").get(shopId, psid);
  if (!c) {
    const t = now();
    db.prepare(`INSERT INTO customers (shop_id, psid, channel, name, source_post_id, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?)`).run(shopId, psid, channel, name || "Customer", sourcePostId, t, t);
    c = db.prepare("SELECT * FROM customers WHERE shop_id = ? AND psid = ?").get(shopId, psid);
    logActivity(shopId, "customer", `New customer: ${c.name}`);
  }
  return customerRow(c);
}

function saveCustomer(c) {
  db.prepare(`UPDATE customers SET name=?, phone=?, tags=?, bot_paused=?, state=?, source_post_id=?,
    last_customer_msg_at=?, followup_sent=?, updated_at=? WHERE id=?`).run(
    c.name, c.phone || null, JSON.stringify([...new Set(c.tags)]), c.bot_paused ? 1 : 0, JSON.stringify(c.state || {}),
    c.source_post_id || null, c.last_customer_msg_at || null, c.followup_sent ? 1 : 0, now(), c.id);
}

function addMessage(shopId, customerId, sender, text, image = null) {
  db.prepare("INSERT INTO messages (shop_id, customer_id, sender, text, image, created_at) VALUES (?,?,?,?,?,?)")
    .run(shopId, customerId, sender, text, image, now());
  db.prepare("UPDATE customers SET updated_at = ? WHERE id = ?").run(now(), customerId);
}

const isReal = (c) => !String(c.psid).startsWith("sim-") && (c.channel === "messenger" || c.channel === "instagram");

// Save + (if the page is connected) really send to Messenger
async function sendToCustomer(shop, customer, sender, text, tag) {
  addMessage(shop.id, customer.id, sender, text);
  if (meta.connected(shop.settings) && isReal(customer)) {
    try { await meta.sendMessage(shop.settings, customer.psid, text, tag); }
    catch (e) { logActivity(shop.id, "error", `Messenger send failed: ${e.message}`); }
  }
}

function priceList(products) {
  return products.map((p) => `• ${p.name} – ৳${p.price}${p.stock < 1 ? " (stock out)" : ""}`).join("\n");
}

// ---------- orders ----------
function createOrder(shop, customer) {
  const s = customer.state;
  const count = db.prepare("SELECT COUNT(*) c FROM orders WHERE shop_id = ?").get(shop.id).c;
  const t = now();
  const order = {
    code: "ORD-" + (1001 + count), name: s.name, phone: s.phone, address: s.address,
    product_id: s.productId, product: s.product, size: s.size || "-", qty: s.qty,
    unit_price: s.price, delivery: s.delivery, total: s.total,
  };
  const f = fraud.check(order, shop.settings, customer);
  const info = db.prepare(`INSERT INTO orders (shop_id, code, customer_id, name, phone, address, product_id, product, size, qty,
    unit_price, delivery, total, status, fraud_score, fraud_level, fraud_reasons, source_post_id, history, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    shop.id, order.code, customer.id, order.name, order.phone, order.address, order.product_id, order.product, order.size, order.qty,
    order.unit_price, order.delivery, order.total, "Pending", f.score, f.level, JSON.stringify(f.reasons),
    customer.source_post_id || null, JSON.stringify([{ status: "Pending", at: t, by: "ModBot" }]), t, t);
  db.prepare("UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?").run(order.qty, order.product_id);

  const prev = db.prepare("SELECT COUNT(*) c FROM orders WHERE shop_id = ? AND phone = ?").get(shop.id, order.phone).c;
  customer.tags = customer.tags.filter((x) => x !== "New");
  customer.tags.push(prev > 1 ? "Repeat" : "Customer");
  if (prev >= 3) customer.tags.push("VIP");
  if (f.level === "high") customer.tags.push("Risky");
  customer.phone = order.phone;
  logActivity(shop.id, "order", `${order.code} created by ModBot – ${order.qty} x ${order.product}, ৳${order.total} (${f.level} risk)`);
  return orderRow(db.prepare("SELECT * FROM orders WHERE id = ?").get(info.lastInsertRowid));
}

// ---------- main entry: a customer sent a message ----------
async function handleCustomerMessage(shop, { psid, name, channel, text = "", image = null, sourcePostId = null }) {
  const settings = shop.settings;
  const customer = getOrCreateCustomer(shop.id, { psid, name, channel, sourcePostId });
  if (name && customer.name === "Customer") customer.name = name;
  addMessage(shop.id, customer.id, "customer", text || (image ? "📷 [photo]" : ""), image);
  customer.last_customer_msg_at = now();
  customer.followup_sent = 0;
  const state = customer.state || {};
  const products = listProducts(shop.id);

  const finish = async (reply, extra = {}) => {
    customer.state = state;
    saveCustomer(customer);
    if (reply) await sendToCustomer(shop, customer, "bot", reply);
    return { reply, customerId: customer.id, ...extra };
  };

  // Rating after delivery (works even when the bot is paused)
  if (state.awaitRatingOrderId && /^[1-5]\b/.test(text.trim())) {
    const rating = parseInt(text.trim()[0]);
    db.prepare("UPDATE orders SET rating = ? WHERE id = ?").run(rating, state.awaitRatingOrderId);
    delete state.awaitRatingOrderId;
    logActivity(shop.id, "review", `${customer.name} rated their order ${rating}/5`);
    return finish(rating >= 4 ? "Onek dhonnobad! ❤️ Abar order korben 😊" : "Dhonnobad feedback er jonno 🙏 Amra aro bhalo korar chesta korbo.");
  }

  if (!settings.botEnabled || customer.bot_paused) return finish(null, { paused: true });

  // Customer says they paid the advance
  if (/(trx|txn|trxid|paid|pathiyechi|pathaisi|send korsi|দিয়েছি)/i.test(text)) {
    const o = db.prepare("SELECT * FROM orders WHERE customer_id = ? AND advance_paid = 0 AND fraud_level = 'high' ORDER BY id DESC").get(customer.id);
    if (o) {
      logActivity(shop.id, "payment", `${customer.name} says advance is paid for ${o.code}: "${text}" – please verify`);
      if (!customer.tags.includes("Needs human")) customer.tags.push("Needs human");
      return finish("Dhonnobad! 🙏 Owner payment verify kore apnar order confirm korbe.");
    }
  }

  // Photo → which product is it?
  let photoProduct = null;
  if (image) {
    photoProduct = products.find((p) => p.image && image === p.image) || nlu.findProduct(image, products);
    if (!photoProduct && llm.enabled(settings) && /^https?:/.test(image)) {
      try {
        const r = await llm.identifyProductFromImage(settings, image, products);
        photoProduct = nlu.findProduct(r.product || "", products);
      } catch (e) { logActivity(shop.id, "error", `AI photo check failed: ${e.message}`); }
    }
    if (!photoProduct) return finish("Chobi ta peyechi 👍 Kon product ta jante chan, nam ta likhben please?");
  }

  // Understand the message (AI if connected, else rules)
  let u;
  if (text && llm.enabled(settings)) {
    try {
      const history = db.prepare("SELECT sender, text FROM messages WHERE customer_id = ? ORDER BY id DESC LIMIT 8").all(customer.id).reverse();
      u = await llm.understand(settings, { text, state, products, history, shopName: shop.name });
    } catch (e) {
      logActivity(shop.id, "error", `AI failed, used rule brain: ${e.message}`);
    }
  }
  if (!u) u = nlu.understand(text, products);
  if (photoProduct) { u.product = photoProduct.name; if (u.intent === "other") u.intent = "order"; }

  // Merge new details into the order state
  const p = u.product ? nlu.findProduct(u.product, products) : null;
  let justPicked = null;
  if (p) {
    if (state.productId !== p.id) justPicked = p;
    if (p.stock < 1) return finish(`Sorry, ${p.name} ekhon stock e nai 😔 Onno kichu dekhben?\n${priceList(products.filter((x) => x.stock > 0))}`);
    if (state.productId !== p.id) { delete state.size; state.ready = false; }
    Object.assign(state, { productId: p.id, product: p.name, price: p.price, needsSize: p.sizes.length > 0, sizes: p.sizes });
  }
  for (const k of ["size", "qty", "name", "phone", "address"]) if (u[k]) { state[k] = u[k]; state.ready = false; }
  if (state.size && state.sizes?.length && !state.sizes.includes(state.size)) {
    const bad = state.size; delete state.size;
    return finish(`${state.product} e ${bad} size nai 😔 Available: ${state.sizes.join("/")}`);
  }

  switch (u.intent) {
    case "handover":
      customer.bot_paused = true;
      if (!customer.tags.includes("Needs human")) customer.tags.push("Needs human");
      logActivity(shop.id, "handover", `${customer.name} needs a human`);
      return finish("Apnar message owner er kache pathano holo, kichukkhon er moddhe reply paben 🙏", { handover: true });
    case "cancel":
      for (const k of Object.keys(state)) delete state[k];
      return finish("Thik ache 🙂 Order cancel kora holo. Onno kichu lagle janaben!");
    case "greet":
      if (!state.product) return finish(`${settings.greeting}\n${priceList(products)}`);
      break;
    case "price":
      return finish(`Price list:\n${priceList(products)}\nDelivery: Dhaka ৳${settings.deliveryInside}, outside ৳${settings.deliveryOutside}`);
    case "question": {
      const ans = u.answer || nlu.faq(text, settings);
      if (ans) return finish(ans);
      break;
    }
    case "confirm":
      if (state.ready) {
        const order = createOrder(shop, customer);
        for (const k of Object.keys(state)) delete state[k];
        const msg = order.fraud_level === "high" && settings.advanceForRisk
          ? `Order ${order.code} received 🧾 Delivery charge ৳${order.delivery} advance bKash (${settings.bkashNumber}) korle order confirm hobe 🙏 Payment er por TrxID pathan.`
          : `Dhonnobad! Order ${order.code} confirmed ✅ Total ৳${order.total} (COD). Shiggiri delivery hobe 🚚`;
        return finish(msg, { order });
      }
      break;
  }

  // Collect missing details step by step
  if (!state.product) return finish(u.intent === "other" ? "Bujhte parini 🙂 Product er nam bolun ba 'price' likhun." : `${settings.greeting}\n${priceList(products)}`);
  if (state.needsSize && !state.size) return finish(`${state.product} ৳${state.price} 👍 Kon size lagbe? (${state.sizes.join("/")})`);
  const pre = justPicked ? `${justPicked.name} ৳${justPicked.price} 👍 ` : "";
  if (!state.name) return finish(pre + "Order korte apnar nam din (e.g. 'name: Rahim')");
  if (!state.phone) return finish("Apnar phone number din 📱");
  if (!state.address) return finish("Full address din (e.g. 'address: House 12, Road 5, Agrabad, Chattogram')");

  state.qty = state.qty || 1;
  const stockNow = products.find((x) => x.id === state.productId)?.stock ?? 0;
  if (state.qty > stockNow) {
    state.qty = undefined;
    return finish(`Sorry, ${state.product} ache matro ${stockNow} ta 😔 Koto ta niben? (e.g. '1 ta')`);
  }
  const inside = settings.insideKeywords.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean)
    .some((k) => state.address.toLowerCase().includes(k));
  state.delivery = inside ? settings.deliveryInside : settings.deliveryOutside;
  state.total = state.price * state.qty + state.delivery;
  state.ready = true;
  return finish(`Order summary 🧾\n${state.qty} x ${state.product}${state.size ? " (" + state.size + ")" : ""} = ৳${state.price * state.qty}\nDelivery: ৳${state.delivery}\nTotal (COD): ৳${state.total}\nName: ${state.name}\nPhone: ${state.phone}\nAddress: ${state.address}\n\n'confirm' likhle order place hobe ✅`);
}

module.exports = { handleCustomerMessage, getOrCreateCustomer, saveCustomer, addMessage, sendToCustomer, priceList, createOrder };
